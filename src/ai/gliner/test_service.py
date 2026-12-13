import json
from http.server import HTTPServer
from pathlib import Path
import sys
from threading import Thread
from types import ModuleType, SimpleNamespace
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from pipeline import CONFIG_HASH, EXTRACTION_CONFIG, GLINER2_VERSION, MODEL_ID, MODEL_REVISION, SCHEMA_HASH
from service import GLiNERRuntime, MAX_REQUEST_BYTES, MAX_RESPONSE_BYTES, _checkpoint_source, _loaded_device, load_runtime, make_handler


def prediction(note: str):
    excerpt = "Gửi xe bên trái"
    start = note.index(excerpt)
    return {"entities": {"parking": [{
        "text": excerpt,
        "start": start,
        "end": start + len(excerpt),
        "confidence": 0.89,
        "evidence_state": {"label": "stated", "confidence": 0.88},
    }]}}


class FakeRuntime:
    checkpoint = MODEL_ID
    revision = MODEL_REVISION
    schema_hash = SCHEMA_HASH
    config_hash = CONFIG_HASH
    device = "cpu"
    gliner2_version = GLINER2_VERSION

    def __init__(self, *, fail: bool = False, result=None):
        self.fail = fail
        self.result = result
        self.notes = []

    def predict(self, note: str):
        self.notes.append(note)
        if self.fail:
            raise RuntimeError("private test exception")
        return self.result if self.result is not None else prediction(note)


class ServiceHandlerTests(unittest.TestCase):
    def setUp(self):
        self.runtime = FakeRuntime()
        self.server = HTTPServer(("127.0.0.1", 0), make_handler(self.runtime))
        self.thread = Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.endpoint = f"http://127.0.0.1:{self.server.server_port}"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)

    def _request(self, path: str, data: bytes | None = None, method: str | None = None):
        request = Request(self.endpoint + path, data=data, method=method)
        with urlopen(request, timeout=3) as response:
            return response.status, json.loads(response.read().decode("utf-8"))

    def test_health_reports_loaded_checkpoint_revision_schema_and_device(self):
        status, payload = self._request("/health")
        self.assertEqual(status, 200)
        self.assertEqual(payload, {
            "status": "ok",
            "model": MODEL_ID,
            "revision": MODEL_REVISION,
            "schemaHash": SCHEMA_HASH,
            "configHash": CONFIG_HASH,
            "device": "cpu",
            "gliner2Version": GLINER2_VERSION,
        })

    def test_exact_request_round_trips_unicode_and_only_text_reaches_runtime(self):
        note = "Gửi xe bên trái, gần cây phượng."
        status, payload = self._request(
            "/normalize",
            json.dumps({"noteText": note}, ensure_ascii=False).encode("utf-8"),
            "POST",
        )
        self.assertEqual(status, 200)
        self.assertEqual(self.runtime.notes, [note])
        self.assertEqual(payload["draft"]["facts"], [{"field": "parking", "sourceExcerpt": "Gửi xe bên trái"}])
        self.assertIn("configHash", payload["diagnostics"])
        self.assertEqual(payload["diagnostics"]["model"], MODEL_ID)
        self.assertEqual(payload["diagnostics"]["revision"], MODEL_REVISION)
        self.assertEqual(payload["diagnostics"]["schemaHash"], SCHEMA_HASH)
        self.assertEqual(payload["diagnostics"]["configHash"], CONFIG_HASH)
        self.assertEqual(payload["diagnostics"]["device"], "cpu")
        self.assertEqual(payload["diagnostics"]["gliner2Version"], GLINER2_VERSION)
        self.assertIn("rawPredictions", payload["diagnostics"])
        self.assertGreaterEqual(payload["diagnostics"]["serviceElapsedMs"], 0)
        self.assertNotIn("sourceId", payload["diagnostics"])

    def test_controlled_mapping_rejection_uses_http_200(self):
        self.runtime.result = {"entities": {"parking": [{"text": "wrong", "start": 0, "end": 5,
            "confidence": 0.9, "evidence_state": {"label": "stated", "confidence": 0.8}}]}}
        status, payload = self._request("/normalize", json.dumps({"noteText": "Gửi xe bên trái"}, ensure_ascii=False).encode("utf-8"), "POST")
        self.assertEqual(status, 200)
        self.assertIsNone(payload["draft"])
        self.assertEqual(payload["diagnostics"]["rejectReason"], "invalid_source_span")

    def test_full_raw_prediction_capture_falls_back_if_response_would_exceed_bound(self):
        note = "ắ" * 500
        record = {
            "text": note,
            "start": 0,
            "end": len(note),
            "confidence": 0.9,
            "evidence_state": {"label": "stated", "confidence": 0.9},
        }
        self.runtime.result = {"entities": {"parking": [dict(record) for _ in range(48)]}}
        status, payload = self._request(
            "/normalize",
            json.dumps({"noteText": note}, ensure_ascii=False).encode("utf-8"),
            "POST",
        )
        self.assertEqual(status, 200)
        self.assertIsNone(payload["draft"])
        self.assertEqual(payload["diagnostics"]["rejectReason"], "response_too_large")
        self.assertEqual(payload["diagnostics"]["model"], MODEL_ID)
        self.assertEqual(payload["diagnostics"]["gliner2Version"], GLINER2_VERSION)
        self.assertLessEqual(len(json.dumps(payload, ensure_ascii=False).encode("utf-8")), MAX_RESPONSE_BYTES)

    def test_unexpected_request_fields_and_duplicate_json_keys_are_rejected(self):
        for data in (b'{"noteText":"note","sourceId":"private"}', b'{"noteText":"one","noteText":"two"}'):
            with self.assertRaises(HTTPError) as error:
                self._request("/normalize", data, "POST")
            self.assertEqual(error.exception.code, 400)
        self.assertEqual(self.runtime.notes, [])

    def test_body_bound_and_unknown_path_are_non_success(self):
        with self.assertRaises(HTTPError) as error:
            self._request("/normalize", b" " * (MAX_REQUEST_BYTES + 1), "POST")
        self.assertEqual(error.exception.code, 413)
        with self.assertRaises(HTTPError) as error:
            self._request("/unknown")
        self.assertEqual(error.exception.code, 404)
        self.assertEqual(self.runtime.notes, [])

    def test_inference_failure_is_non2xx_and_does_not_leak_exception(self):
        self.runtime.fail = True
        with self.assertRaises(HTTPError) as error:
            self._request("/normalize", json.dumps({"noteText": "Gửi xe bên trái"}, ensure_ascii=False).encode("utf-8"), "POST")
        self.assertEqual(error.exception.code, 503)
        self.assertNotIn("private test exception", error.exception.read().decode("utf-8"))

    def test_bad_json_and_wrong_shape_are_rejected_before_inference(self):
        for data in (b"not-json", b'{"noteText":3}', b'[]'):
            with self.assertRaises(HTTPError) as error:
                self._request("/normalize", data, "POST")
            self.assertEqual(error.exception.code, 400)
        self.assertEqual(self.runtime.notes, [])


class RuntimeConfigurationTests(unittest.TestCase):
    def test_schema_uses_fixed_entity_and_span_attribute_configuration(self):
        class Schema:
            def __init__(self):
                self.entity_config = None
                self.attribute_config = None

            def entities(self, config):
                self.entity_config = config
                return self

            def entity_attributes(self, config):
                self.attribute_config = config
                return self

        class FakeModel:
            def __init__(self):
                self.schema = Schema()

            def create_schema(self):
                return self.schema

        class FakeAttributeGroup:
            def __init__(self, labels, **kwargs):
                self.labels = labels
                self.options = kwargs

        fake_module = ModuleType("gliner2")
        fake_module.AttributeGroup = FakeAttributeGroup
        model = FakeModel()
        with patch.dict(sys.modules, {"gliner2": fake_module}):
            from pipeline import build_schema
            schema = build_schema(model)
        self.assertIs(schema, model.schema)
        self.assertEqual(set(schema.entity_config), {"entrance", "parking", "access", "other", "instruction", "outside_delivery"})
        group = schema.attribute_config["evidence_state"]
        self.assertEqual(group.labels, ["stated", "qualified", "unresolved"])
        self.assertEqual(group.options["applies_to"], ["entrance", "parking", "access", "other"])
        self.assertEqual(group.options["threshold"], 0.5)

    def test_runtime_calls_supported_spans_and_allow_overlap_options(self):
        class FakeModel:
            def extract(self, *args, **kwargs):
                self.call = (args, kwargs)
                return {"entities": {}}

        model = FakeModel()
        runtime = GLiNERRuntime(model, "schema", "cpu")
        runtime.predict("gửi xe")
        self.assertEqual(model.call[0], ("gửi xe", "schema"))
        self.assertEqual(model.call[1], {
            "threshold": EXTRACTION_CONFIG["spanThreshold"],
            "format_results": EXTRACTION_CONFIG["formatResults"],
            "include_spans": True,
            "include_confidence": True,
            "max_len": None,
            "overlap_policy": "allow",
        })

    def test_runtime_loads_exactly_the_checked_library_version(self):
        class Schema:
            def entities(self, _config):
                return self

            def entity_attributes(self, _config):
                return self

        class FakeModel:
            architecture = "boundary"
            device = "cpu"

            def create_schema(self):
                return Schema()

        class FakeAttributeGroup:
            def __init__(self, _labels, **_kwargs):
                pass

        class FakeAutoExtractor:
            arguments = None

            @classmethod
            def from_pretrained(cls, *args, **kwargs):
                cls.arguments = (args, kwargs)
                return FakeModel()

        fake_module = ModuleType("gliner2")
        fake_module.AutoExtractor = FakeAutoExtractor
        fake_module.AttributeGroup = FakeAttributeGroup
        with patch.dict(sys.modules, {"gliner2": fake_module}), \
                patch("service.importlib.metadata.version", return_value=GLINER2_VERSION):
            runtime = load_runtime(MODEL_ID, "cpu")
        self.assertEqual(runtime.gliner2_version, GLINER2_VERSION)
        self.assertEqual(FakeAutoExtractor.arguments[0], (MODEL_ID,))
        self.assertEqual(FakeAutoExtractor.arguments[1], {
            "map_location": "cpu",
            "local_files_only": True,
            "revision": MODEL_REVISION,
        })

    def test_only_approved_cached_revision_layout_is_accepted(self):
        import tempfile

        with tempfile.TemporaryDirectory() as temporary:
            valid = Path(temporary) / "models--fastino--gliner2.5-multi-v1" / "snapshots" / MODEL_REVISION
            valid.mkdir(parents=True)
            self.assertEqual(_checkpoint_source(str(valid)), (str(valid.resolve()), {}))
            wrong = valid.parent / "other-revision"
            wrong.mkdir()
            with self.assertRaises(ValueError):
                _checkpoint_source(str(wrong))

    def test_health_device_must_match_loaded_parameter_device(self):
        self.assertEqual(_loaded_device(SimpleNamespace(device="cpu"), "cpu"), "cpu")
        with self.assertRaises(RuntimeError):
            _loaded_device(SimpleNamespace(device="cpu"), "cuda")


if __name__ == "__main__":
    unittest.main()

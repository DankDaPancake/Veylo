"""Loopback JSON service for the frozen, local GLiNER2.5 pipeline."""

from __future__ import annotations

import argparse
from http.server import BaseHTTPRequestHandler, HTTPServer
import importlib.metadata
import json
from pathlib import Path
import sys
from time import perf_counter
from typing import Any

if __package__:
    from .pipeline import CONFIG_HASH, EXTRACTION_CONFIG, GLINER2_VERSION, MODEL_ID, MODEL_REVISION, SCHEMA_HASH, build_schema, map_predictions
else:  # Running this file directly from the src directory.
    from pipeline import CONFIG_HASH, EXTRACTION_CONFIG, GLINER2_VERSION, MODEL_ID, MODEL_REVISION, SCHEMA_HASH, build_schema, map_predictions


DEFAULT_PORT = 18060
MAX_REQUEST_BYTES = 16 * 1024
MAX_RESPONSE_BYTES = 64 * 1024


def _unique_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON key")
        result[key] = value
    return result


def _checkpoint_source(model_path: str) -> tuple[str, dict[str, Any]]:
    """Accept only the approved model ID or its exact cached snapshot revision."""
    if model_path == MODEL_ID:
        return MODEL_ID, {"revision": MODEL_REVISION}
    path = Path(model_path).expanduser().resolve(strict=True)
    expected_cache = "models--fastino--gliner2.5-multi-v1"
    if (not path.is_dir() or path.name != MODEL_REVISION or path.parent.name != "snapshots" or
            path.parent.parent.name != expected_cache):
        raise ValueError(
            "--model-path must be the approved model ID or its exact Hugging Face cached snapshot "
            f"at revision {MODEL_REVISION}"
        )
    return str(path), {}


def _loaded_device(model: Any, requested: str) -> str:
    """Read the actual parameter device and fail if it differs from the CLI choice."""
    candidates = [model, getattr(model, "model", None), getattr(model, "extractor", None)]
    observed: str | None = None
    for candidate in candidates:
        if candidate is None:
            continue
        device = getattr(candidate, "device", None)
        if device is not None:
            observed = str(device)
            break
        parameters = getattr(candidate, "parameters", None)
        if callable(parameters):
            try:
                parameter = next(iter(parameters()), None)
                if parameter is not None and getattr(parameter, "device", None) is not None:
                    observed = str(parameter.device)
                    break
            except (StopIteration, TypeError):
                pass
    if observed is None:
        raise RuntimeError("could not verify the loaded model device")
    expected_prefix = "cuda" if requested == "cuda" else "cpu"
    if not observed.lower().startswith(expected_prefix):
        raise RuntimeError(f"loaded model device does not match --device {requested}")
    return "cuda" if expected_prefix == "cuda" else "cpu"


class GLiNERRuntime:
    def __init__(self, model: Any, schema: Any, device: str, gliner2_version: str = GLINER2_VERSION) -> None:
        self.model = model
        self.schema = schema
        self.device = device
        self.checkpoint = MODEL_ID
        self.revision = MODEL_REVISION
        self.schema_hash = SCHEMA_HASH
        self.config_hash = CONFIG_HASH
        self.gliner2_version = gliner2_version

    def predict(self, note_text: str) -> Any:
        return self.model.extract(
            note_text,
            self.schema,
            threshold=EXTRACTION_CONFIG["spanThreshold"],
            format_results=EXTRACTION_CONFIG["formatResults"],
            include_spans=EXTRACTION_CONFIG["includeSpans"],
            include_confidence=EXTRACTION_CONFIG["includeConfidence"],
            max_len=EXTRACTION_CONFIG["maxLen"],
            overlap_policy=EXTRACTION_CONFIG["overlapPolicy"],
        )


def load_runtime(model_path: str, device: str) -> GLiNERRuntime:
    if device not in {"cuda", "cpu"}:
        raise ValueError("--device must be cuda or cpu")
    actual_gliner2_version = importlib.metadata.version("gliner2")
    if actual_gliner2_version != GLINER2_VERSION:
        raise RuntimeError("the service requires gliner2 2.2.0")
    source, source_options = _checkpoint_source(model_path)
    try:
        from gliner2 import AutoExtractor  # type: ignore[import-not-found]
    except ImportError as error:
        raise RuntimeError("install the pinned gliner2[local] requirements") from error

    model = AutoExtractor.from_pretrained(
        source,
        map_location=device,
        local_files_only=True,
        **source_options,
    )
    if getattr(model, "architecture", None) != "boundary":
        raise RuntimeError("the pinned checkpoint did not load as GLiNER2.5 boundary architecture")
    actual_device = _loaded_device(model, device)
    schema = build_schema(model)
    return GLiNERRuntime(model, schema, actual_device, actual_gliner2_version)


def _encode_json(value: Any) -> bytes:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")


def make_handler(runtime: Any) -> type[BaseHTTPRequestHandler]:
    """Create an HTTP handler bound to a runtime (also used with fake test runtimes)."""

    def runtime_identity() -> dict[str, str]:
        return {
            "model": runtime.checkpoint,
            "revision": runtime.revision,
            "schemaHash": runtime.schema_hash,
            "configHash": runtime.config_hash,
            "device": runtime.device,
            "gliner2Version": runtime.gliner2_version,
        }

    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        server_version = "VeyloGLiNER/1"

        def log_message(self, _format: str, *_args: Any) -> None:
            # Note content and model paths are never written to stdout/stderr.
            return

        def _send(self, status: int, value: Any) -> None:
            try:
                body = _encode_json(value)
            except (TypeError, ValueError):
                status = 500
                body = b'{"error":"response_encoding_failed"}'
            if len(body) > MAX_RESPONSE_BYTES:
                status = 200
                body = _encode_json({
                    "draft": None,
                    "diagnostics": {**runtime_identity(), "rejectReason": "response_too_large"},
                })
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.write(body)
            self.close_connection = True

        def do_GET(self) -> None:
            if self.path != "/health":
                self._send(404, {"error": "not_found"})
                return
            self._send(200, {
                "status": "ok",
                **runtime_identity(),
            })

        def do_POST(self) -> None:
            if self.path != "/normalize":
                self._send(404, {"error": "not_found"})
                return
            length_header = self.headers.get("Content-Length")
            try:
                length = int(length_header) if length_header is not None else -1
            except ValueError:
                length = -1
            if length <= 0:
                self._send(400, {"error": "invalid_content_length"})
                return
            if length > MAX_REQUEST_BYTES:
                self._send(413, {"error": "request_too_large"})
                return
            try:
                raw_body = self.rfile.read(length)
                if len(raw_body) != length:
                    self._send(400, {"error": "incomplete_request"})
                    return
                payload = json.loads(raw_body.decode("utf-8"), object_pairs_hook=_unique_object)
            except (UnicodeDecodeError, json.JSONDecodeError, ValueError):
                self._send(400, {"error": "invalid_json"})
                return
            if not isinstance(payload, dict) or set(payload) != {"noteText"} or not isinstance(payload["noteText"], str):
                self._send(400, {"error": "invalid_request_shape"})
                return

            started = perf_counter()
            try:
                predictions = runtime.predict(payload["noteText"])
                mapped = map_predictions(payload["noteText"], predictions)
            except Exception:
                # Do not disclose traceback, local paths, or the submitted note.
                self._send(503, {"error": "inference_failed"})
                return
            elapsed_ms = max(0.0, (perf_counter() - started) * 1000.0)
            diagnostics = {
                **mapped.diagnostics,
                **runtime_identity(),
                "serviceElapsedMs": round(elapsed_ms, 3),
            }
            if mapped.draft is None:
                self._send(200, {"draft": None, "diagnostics": diagnostics})
                return
            self._send(200, {"draft": mapped.draft, "diagnostics": diagnostics})

    return Handler


def serve(runtime: GLiNERRuntime, port: int) -> None:
    if not 1 <= port <= 65535:
        raise ValueError("--port must be between 1 and 65535")
    server = HTTPServer(("127.0.0.1", port), make_handler(runtime))
    print(f"GLiNER service ready at http://127.0.0.1:{port}; model={runtime.checkpoint}@{runtime.revision}; device={runtime.device}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Local frozen GLiNER2.5 note normalization service")
    parser.add_argument("--model-path", required=True, help="approved model ID or exact cached revision directory")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--device", choices=("cuda", "cpu"), default="cuda")
    args = parser.parse_args(argv)
    try:
        runtime = load_runtime(args.model_path, args.device)
    except Exception as error:
        print(f"GLiNER startup failed: {error}", file=sys.stderr)
        return 2
    serve(runtime, args.port)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

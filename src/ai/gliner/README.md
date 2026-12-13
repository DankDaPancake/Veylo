# Frozen GLiNER2.5 note normalizer

This is an isolated local inference service for Python 3.10 or newer. It loads only `fastino/gliner2.5-multi-v1` at revision `7b005274e82da37dcf1f5fd9d6a2ef413c6a004c` with `gliner2[local]==2.2.0`. The checkpoint weights are frozen: this package contains no training or fine-tuning path. The API was checked against the [v2.2.0 loader](https://github.com/fastino-ai/GLiNER2/blob/v2.2.0/gliner2/auto.py), [v2.2.0 schema](https://github.com/fastino-ai/GLiNER2/blob/v2.2.0/gliner2/inference/schema.py), and the [span-attribute tutorial](https://github.com/fastino-ai/GLiNER2/blob/v2.2.0/tutorial/13-span_attributes.md); the model-card configuration was checked at the pinned Hugging Face revision. No checkpoint was downloaded and no inference was run in this implementation task.

From `src/`, after the orchestrator has prepared the pinned Python environment and cached model snapshot:

```sh
python -m pip install -r ai/gliner/requirements.txt
python ai/gliner/service.py --model-path /path/to/huggingface/hub/models--fastino--gliner2.5-multi-v1/snapshots/7b005274e82da37dcf1f5fd9d6a2ef413c6a004c --port 18060 --device cuda
```

The loader rejects any local path outside that exact model-cache/revision layout and runs with `local_files_only=True`. For a pre-cached Hub entry, `--model-path fastino/gliner2.5-multi-v1` selects the fixed revision above. The service binds only to `127.0.0.1`; it exposes `GET /health` and `POST /normalize`. Health reports the runtime identity fields `model`, `revision`, `schemaHash`, `configHash`, `device`, and `gliner2Version`. The POST body is exactly `{"noteText":"..."}`. It has a 16 KiB UTF-8 request-body bound. Malformed requests and inference failures are non-2xx; a structurally valid inference that cannot be mapped safely returns HTTP 200 with `draft: null` and bounded diagnostics. Every `/normalize` response diagnostic includes the same runtime identity; inferred responses also include `serviceElapsedMs`, while a bounded `response_too_large` rejection preserves the runtime identity.

The service accepts only the sanitized note string. It does not accept source IDs, call another model, produce prose, or write data. GLiNER2.5 proposes source spans and span-conditioned `stated` / `qualified` / `unresolved` labels. Python checks every offset against the original string and maps only exact source slices. Qualified observations become a fact plus an ambiguity flag; unresolved questions become ambiguity only. It never infers missing fields from absent detections. Questions, unknown cues and negation stay within their comma-delimited clause; attribution-only prefixes may govern the next clause, and a detached cue-only hedge may qualify the preceding clause when no question or unknown cue is present. Adjacent same-field contrast is retained when its local context can be scoped. Unscopable or unsafe selected evidence is rejected. A detected instruction span is omitted only when independent delivery evidence is separate; an instruction span overlapping a selected fact rejects the mapping. Ordinary spans are not expanded by default.

`diagnostics.rawPredictions` retains each selected source span in full so captured exchanges support replay; if the complete response would exceed 64 KiB, the service returns a controlled `response_too_large` rejection instead of truncating the spans. `confidence` values there are raw model scores, not calibrated probabilities or confidence claims. Empty predictions do not establish completeness. The model may miss or misclassify facts; the service cannot establish factual truth, distinguish every instruction from an observation, or replace dispatcher review. Evaluation references and expected labels are never imported.

The tests use only the Python standard library and fake extractor outputs; they do not load a model:

```sh
python -m unittest discover -s ai/gliner -p 'test_*.py' -v
```

Actual package/model compatibility, loaded device, end-to-end inference, model quality, latency, hardware requirements and adapter integration remain for the orchestrator's prepared runtime and evaluation.

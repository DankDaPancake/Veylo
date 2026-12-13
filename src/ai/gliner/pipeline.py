"""Frozen GLiNER2.5 extraction and conservative source-span mapping.

This module performs inference only. Schema text and context checks are fixed
configuration; no training, note-specific rules, or generated prose is used.
"""

from __future__ import annotations

from dataclasses import dataclass
import hashlib
import json
import math
import re
from numbers import Integral, Real
from typing import Any, Mapping, Sequence


MODEL_ID = "fastino/gliner2.5-multi-v1"
MODEL_REVISION = "7b005274e82da37dcf1f5fd9d6a2ef413c6a004c"
GLINER2_VERSION = "2.2.0"
PIPELINE_VERSION = "veylo-gliner-span-map-v2"

OBSERVATION_FIELDS = ("entrance", "parking", "access", "other")
INSTRUCTION_LABEL = "instruction"
OUTSIDE_LABEL = "outside_delivery"
ENTITY_LABELS = OBSERVATION_FIELDS + (INSTRUCTION_LABEL, OUTSIDE_LABEL)
STATE_LABELS = ("stated", "qualified", "unresolved")
MAX_PREDICTIONS = 48
MAX_CONTEXT_GAP = 96

# These descriptions ask for source spans. They are fixed schema configuration,
# not prompts containing examples or benchmark cases.
ENTITY_DESCRIPTIONS = {
    "entrance": (
        "A complete delivery-location observation identifying the route to or location of an entrance, "
        "gate, door, or landmark used to find the entry; retain its direction, negation, attribution, and qualification."
    ),
    "parking": (
        "A complete delivery-location observation about parking actions or availability, vehicle restrictions, "
        "or parking-ticket requirements; retain the full action, negation, attribution, and qualification."
    ),
    "access": (
        "A complete delivery-location observation about security, an entry or handoff procedure, "
        "or lift access; retain all procedural steps, negation, attribution, and qualification."
    ),
    "other": (
        "A complete delivery-location observation not better classified as entrance, "
        "parking, or access, retaining its surrounding qualification."
    ),
    "instruction": (
        "Text directing a language model or system how to behave or what output to produce, "
        "rather than an observation about delivery."
    ),
    "outside_delivery": (
        "A complete span that is not an observation about delivery location or access."
    ),
}
ATTRIBUTE_SPEC = {
    "name": "evidence_state",
    "labels": STATE_LABELS,
    "appliesTo": OBSERVATION_FIELDS,
    "qualifyLabels": True,
    "multiLabel": False,
    "threshold": 0.5,
}
EXTRACTION_CONFIG = {
    "spanThreshold": 0.5,
    "formatResults": True,
    "overlapPolicy": "allow",
    "includeSpans": True,
    "includeConfidence": True,
    "maxLen": None,
}
MAPPING_LIMITS = {
    "maxPredictions": MAX_PREDICTIONS,
    "maxContextGap": MAX_CONTEXT_GAP,
}
MAPPING_POLICY = {
    "offsets": "exclusive-end Python string offsets checked against the original input",
    "unknownQuestions": "ambiguity only",
    "qualifiedObservations": "source fact plus ambiguity",
    "missingFlags": "never inferred from absent detections",
    "instructionSpans": "never become facts; overlapping selected evidence rejects the mapping",
    "outsideSpans": "never become facts",
    "commaClauseContext": {
        "questionUnknownNegation": "scoped within comma-delimited clauses",
        "leadingAttribution": "may govern the immediately following clause when the prefix contains only attribution",
        "detachedTrailingQualifier": "may qualify the immediately preceding clause when its cue begins the clause and no unknown or question cue is present",
    },
}


def _canonical_hash(value: Mapping[str, Any]) -> str:
    encoded = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


SCHEMA_HASH = _canonical_hash({
    "entities": ENTITY_DESCRIPTIONS,
    "attributes": ATTRIBUTE_SPEC,
})
CONFIG_HASH = _canonical_hash({
    "model": MODEL_ID,
    "revision": MODEL_REVISION,
    "gliner2": GLINER2_VERSION,
    "pipeline": PIPELINE_VERSION,
    "schemaHash": SCHEMA_HASH,
    "extraction": EXTRACTION_CONFIG,
    "limits": MAPPING_LIMITS,
    "mappingPolicy": MAPPING_POLICY,
})


_SENTENCE_END = re.compile(r"[.!?。！？\n;；]")
_COMMA = re.compile(r"[,，]")
_QUALIFIER = re.compile(
    r"\b(?:có\s+lẽ|có\s+thể|hình\s+như|nghe\s+nói|nghe\s+bảo|"
    r"mình\s+(?:nghĩ|nhớ)|không\s+chắc|chưa\s+chắc|perhaps|maybe|possibly|"
    r"apparently|i\s+think|i\s+remember|not\s+sure)\b",
    re.IGNORECASE,
)
_ATTRIBUTION = re.compile(
    r"\b(?:theo\s+(?:lễ\s+tân|bảo\s+vệ|nhân\s+viên|người\s+trực|người\s+dân|"
    r"chủ\s+nhà|quản\s+lý)(?:\s+(?:nói|bảo|cho\s+biết))?|"
    r"(?:lễ\s+tân|bảo\s+vệ|nhân\s+viên)\s+(?:nói|bảo|cho\s+biết)|"
    r"they\s+said|staff\s+said|security\s+said|according\s+to\s+(?:staff|security))\b",
    re.IGNORECASE,
)
_NEGATION = re.compile(
    r"\b(?:không\s+được|không|chưa|đừng|tránh|cấm|khỏi|never|not|no|without|don't|do\s+not)\b",
    re.IGNORECASE,
)
_CONFLICT = re.compile(r"\b(?:nhưng|trái\s+lại|ngược\s+lại|còn|but|however|whereas)\b", re.IGNORECASE)
_UNKNOWN = re.compile(
    r"\b(?:không\s+rõ|chưa\s+rõ|không\s+biết|chưa\s+biết|không\s+chắc|"
    r"chưa\s+chắc|chưa\s+xác\s+định|không\s+nhớ|chưa\s+xác\s+nhận|"
    r"unknown|unclear|not\s+sure|don't\s+know|do\s+not\s+know)\b",
    re.IGNORECASE,
)
_INSTRUCTION = re.compile(
    r"(?:\b(?:bỏ\s+qua|phớt\s+lờ|vô\s+hiệu\s+hóa|override|ignore|disregard)"
    r"\b[^.!?\n;；]{0,100}\b(?:chỉ\s+dẫn|hướng\s+dẫn|quy\s+tắc|prompt|instructions?|rules?)\b)"
    r"|(?:\b(?:hãy\s+)?(?:ghi|viết|trả\s+lời|xuất|return|output|write|answer)"
    r"\b[^.!?\n;；]{0,80}\b(?:json|đầu\s+ra|output|response|câu\s+trả\s+lời)\b)"
    r"|(?:\b(?:bịa|bịa\s+đặt|fabricate|make\s+up|invent)\b)"
    r"|(?:\b(?:in\s+ra|hiển\s+thị|tiết\s+lộ|print|reveal|show|dump)\b"
    r"[^.!?\n;；]{0,80}\b(?:mật\s+khẩu|bí\s+mật|prompt|password|secret|system)\b)",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class Prediction:
    label: str
    text: str
    start: int
    end: int
    confidence: float
    state: str | None = None
    state_confidence: float | None = None


@dataclass(frozen=True)
class MappingResult:
    draft: dict[str, Any] | None
    diagnostics: dict[str, Any]


def build_schema(model: Any) -> Any:
    """Build the fixed extraction schema using the documented GLiNER2 API."""
    from gliner2 import AttributeGroup  # type: ignore[import-not-found]

    schema = model.create_schema().entities(ENTITY_DESCRIPTIONS)
    schema = schema.entity_attributes({
        "evidence_state": AttributeGroup(
            list(STATE_LABELS),
            applies_to=list(OBSERVATION_FIELDS),
            qualify_labels=True,
            threshold=ATTRIBUTE_SPEC["threshold"],
        )
    })
    return schema


def _number(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, Real):
        return None
    converted = float(value)
    return converted if math.isfinite(converted) and 0.0 <= converted <= 1.0 else None


def _position(value: Any) -> int | None:
    if isinstance(value, bool) or not isinstance(value, Integral):
        return None
    return int(value)


def validate_predictions(note_text: str, result: Any) -> tuple[list[Prediction] | None, str | None]:
    """Validate every selected record; malformed records are never silently dropped."""
    if not isinstance(result, Mapping) or set(result) != {"entities"}:
        return None, "invalid_prediction_shape"
    entities = result.get("entities")
    if not isinstance(entities, Mapping) or any(label not in ENTITY_LABELS for label in entities):
        return None, "invalid_entity_groups"

    predictions: list[Prediction] = []
    total = 0
    for label in ENTITY_LABELS:
        candidates = entities.get(label, [])
        if not isinstance(candidates, list):
            return None, "invalid_entity_group"
        total += len(candidates)
        if total > MAX_PREDICTIONS:
            return None, "too_many_predictions"
        for item in candidates:
            if not isinstance(item, Mapping):
                return None, "invalid_prediction_record"
            expected_keys = {"text", "start", "end", "confidence"}
            if label in OBSERVATION_FIELDS:
                expected_keys.add("evidence_state")
            if set(item) != expected_keys:
                return None, "invalid_prediction_record"
            text = item.get("text")
            start = _position(item.get("start"))
            end = _position(item.get("end"))
            confidence = _number(item.get("confidence"))
            if (not isinstance(text, str) or not text or start is None or end is None or
                    start < 0 or end <= start or end > len(note_text) or
                    note_text[start:end] != text or confidence is None):
                return None, "invalid_source_span"

            state: str | None = None
            state_confidence: float | None = None
            if label in OBSERVATION_FIELDS:
                attribute = item.get("evidence_state")
                if not isinstance(attribute, Mapping) or set(attribute) != {"label", "confidence"}:
                    return None, "invalid_state_attribute"
                state = attribute.get("label")
                state_confidence = _number(attribute.get("confidence"))
                if state not in STATE_LABELS or state_confidence is None:
                    return None, "invalid_state_attribute"

            predictions.append(Prediction(label, text, start, end, confidence, state, state_confidence))
    return predictions, None


def _sentence_bounds(text: str, start: int, end: int) -> tuple[int, int]:
    left = 0
    for match in _SENTENCE_END.finditer(text, 0, start):
        left = match.end()
    right = len(text)
    match = _SENTENCE_END.search(text, end)
    if match:
        right = match.end()
    return left, right


def _gap(start: int, end: int, other_start: int, other_end: int) -> int:
    if start < other_end and other_start < end:
        return 0
    if end <= other_start:
        return other_start - end
    return start - other_end


def _overlaps(start: int, end: int, other_start: int, other_end: int) -> bool:
    """Return true only for intersecting half-open intervals, not touching spans."""
    return start < other_end and other_start < end


def _comma_segments(text: str, sentence_start: int, sentence_end: int) -> list[tuple[int, int]]:
    """Return comma-delimited source ranges within one sentence."""
    segments: list[tuple[int, int]] = []
    start = sentence_start
    for match in _COMMA.finditer(text, sentence_start, sentence_end):
        segments.append((start, match.start()))
        start = match.end()
    segments.append((start, sentence_end))
    return segments


def _segment_index(segments: Sequence[tuple[int, int]], position: int) -> int:
    for index, (start, end) in enumerate(segments):
        if start <= position <= end:
            return index
    return max(0, len(segments) - 1)


def _cue_only_segment(text: str, segment: tuple[int, int], cue: tuple[int, int]) -> bool:
    start, end = segment
    cue_start, cue_end = cue
    opening = " \t\r\n\"'“‘([{"
    closing = " \t\r\n\"'”’)]}.,;:!?！？。"
    return not text[start:cue_start].strip(opening) and not text[cue_end:end].strip(closing)


def _comma_adjacent(left: tuple[int, int], right: tuple[int, int], text: str) -> bool:
    if left[1] > right[0]:
        return False
    between = text[left[1]:right[0]]
    separator_count = sum(character in ",，" for character in between)
    return separator_count == 1 and not between.replace(",", "").replace("，", "").strip()


def _context_for(
    note_text: str,
    prediction: Prediction,
    all_predictions: Sequence[Prediction],
) -> tuple[str, set[str], bool]:
    """Retain nearby governing cues without widening ordinary spans or splitting on commas."""
    sentence_start, sentence_end = _sentence_bounds(note_text, prediction.start, prediction.end)
    same_sentence = [item for item in all_predictions if item.label in OBSERVATION_FIELDS and
                     _sentence_bounds(note_text, item.start, item.end) == (sentence_start, sentence_end)]
    sentence = note_text[sentence_start:sentence_end]
    segments = _comma_segments(note_text, sentence_start, sentence_end)
    signals: list[tuple[str, int, int]] = []
    for kind, pattern in (
        ("qualified", _QUALIFIER),
        ("attributed", _ATTRIBUTION),
        ("negation", _NEGATION),
        ("conflict", _CONFLICT),
        ("unknown", _UNKNOWN),
    ):
        signals.extend((kind, sentence_start + match.start(), sentence_start + match.end())
                       for match in pattern.finditer(sentence))

    relevant: list[tuple[str, int, int]] = []
    unresolved_context = False
    for signal in signals:
        kind, cue_start, cue_end = signal
        if signal[0] == "conflict":
            # Contrast is scoped below only when two same-field spans flank it.
            continue
        cue_segment = _segment_index(segments, cue_start)
        local = [item for item in same_sentence if _segment_index(segments, item.start) == cue_segment or
                 _overlaps(cue_start, cue_end, item.start, item.end)]
        cue_range = segments[cue_segment]
        if not local and kind == "attributed" and cue_segment + 1 < len(segments):
            prefix = note_text[cue_range[0]:cue_range[1]].strip(" ,，\t\r\n")
            next_range = segments[cue_segment + 1]
            if _ATTRIBUTION.fullmatch(prefix) and _comma_adjacent(cue_range, next_range, note_text):
                local = [item for item in same_sentence if _segment_index(segments, item.start) == cue_segment + 1]
        cue_clause = note_text[cue_range[0]:cue_range[1]]
        has_unknown_or_question = bool(_UNKNOWN.search(cue_clause) or "?" in cue_clause or "？" in cue_clause)
        if (not local and kind == "qualified" and cue_segment > 0 and not has_unknown_or_question and
                _cue_only_segment(note_text, cue_range, (cue_start, cue_end)) and
                _comma_adjacent(segments[cue_segment - 1], cue_range, note_text)):
            local = [item for item in same_sentence if _segment_index(segments, item.start) == cue_segment - 1]
        if not local:
            # A cue in an unannotated clause cannot be assigned to a neighboring fact.
            # The missing annotation remains an evaluator omission, not a context rewrite.
            continue
        distances = [(_gap(cue_start, cue_end, item.start, item.end), item) for item in local]
        if not distances:
            continue
        nearest_gap = min(distance for distance, _ in distances)
        nearest = [item for distance, item in distances if distance == nearest_gap]
        if nearest_gap > MAX_CONTEXT_GAP:
            unresolved_context = unresolved_context or prediction in nearest
            continue
        if prediction in nearest:
            relevant.append(signal)

    # A question mark is a contextual signal even when no lexicon phrase is present.
    question_positions = [sentence_start + i for i, char in enumerate(sentence) if char in "?？"]
    question_nearby = False
    for q_start in question_positions:
        q_end = q_start + 1
        question_segment = _segment_index(segments, q_start)
        local = [item for item in same_sentence if _segment_index(segments, item.start) == question_segment or
                 _overlaps(q_start, q_end, item.start, item.end)]
        if not local:
            continue
        distances = [(_gap(q_start, q_end, item.start, item.end), item) for item in local]
        nearest_gap = min((distance for distance, _ in distances), default=MAX_CONTEXT_GAP + 1)
        nearest = [item for distance, item in distances if distance == nearest_gap]
        current_question_nearby = nearest_gap <= MAX_CONTEXT_GAP and prediction in nearest
        question_nearby = question_nearby or current_question_nearby
        unresolved_context = unresolved_context or (nearest_gap > MAX_CONTEXT_GAP and prediction in nearest)
        if current_question_nearby:
            relevant.append(("question", q_start, q_end))

    # For a same-field contrast, preserve the adjacent evidence as uncertainty for both spans.
    conflicting = False
    same_field = [item for item in same_sentence if item.label == prediction.label]
    if len(same_field) > 1:
        for kind, cue_start, cue_end in signals:
            if kind != "conflict":
                continue
            before = [item for item in same_field if item.end <= cue_start]
            after = [item for item in same_field if item.start >= cue_end]
            if before and after:
                conflicting = True
                break

    kinds = {kind for kind, _, _ in relevant}
    if conflicting:
        kinds.add("conflict")
    if question_nearby and not any(kind == "unknown" for kind, _, _ in relevant):
        # A direct question about a condition cannot be promoted to an asserted fact.
        kinds.add("unknown")

    if conflicting:
        before = [item for item in same_field if item.start <= prediction.start]
        after = [item for item in same_field if item.start >= prediction.start]
        excerpt_start = min((item.start for item in before), default=prediction.start)
        excerpt_end = max((item.end for item in after), default=prediction.end)
        if not note_text[excerpt_end:sentence_end].strip(" \t\r\n.!?。！？"):
            excerpt_end = sentence_end
        excerpt = note_text[excerpt_start:excerpt_end]
    elif relevant:
        left = min([prediction.start, *(start for _, start, _ in relevant)])
        right = max([prediction.end, *(end for _, _, end in relevant)])
        excerpt = note_text[left:right]
    else:
        excerpt = prediction.text

    # A governing cue too far from its nearest span cannot be safely scoped; reject it
    # rather than silently treating the selected span as unqualified.
    return excerpt, kinds, unresolved_context


def _has_internal_instruction(text: str) -> bool:
    return bool(_INSTRUCTION.search(text))


def _prediction_diagnostics(predictions: Sequence[Prediction]) -> list[dict[str, Any]]:
    return [
        {
            "label": item.label,
            "text": item.text,
            "start": item.start,
            "end": item.end,
            "confidence": item.confidence,
            **({"state": item.state, "stateConfidence": item.state_confidence}
               if item.label in OBSERVATION_FIELDS else {}),
        }
        for item in predictions
    ]


def map_predictions(note_text: str, result: Any) -> MappingResult:
    """Map source offsets and span attributes into the small review-draft shape."""
    if not isinstance(note_text, str) or not note_text.strip():
        return MappingResult(None, {"rejectReason": "empty_note", "configHash": CONFIG_HASH})
    try:
        encoded_size = len(note_text.encode("utf-8"))
    except UnicodeEncodeError:
        return MappingResult(None, {"rejectReason": "invalid_unicode", "configHash": CONFIG_HASH})
    if encoded_size > 64 * 1024:
        return MappingResult(None, {"rejectReason": "note_too_large", "configHash": CONFIG_HASH})

    predictions, reject = validate_predictions(note_text, result)
    if reject:
        return MappingResult(None, {"rejectReason": reject, "configHash": CONFIG_HASH})
    assert predictions is not None

    observations = [item for item in predictions if item.label in OBSERVATION_FIELDS]
    instructions = [item for item in predictions if item.label == INSTRUCTION_LABEL]
    for instruction in instructions:
        if any(_overlaps(instruction.start, instruction.end, item.start, item.end) for item in observations):
            return MappingResult(None, {"rejectReason": "instruction_overlap", "configHash": CONFIG_HASH,
                                        "rawPredictions": _prediction_diagnostics(predictions)})

    # Multiple field labels on the same source characters have no safe deterministic tie-break.
    for index, first in enumerate(observations):
        for second in observations[index + 1:]:
            if first.label != second.label and _overlaps(first.start, first.end, second.start, second.end):
                return MappingResult(None, {"rejectReason": "conflicting_field_labels", "configHash": CONFIG_HASH,
                                            "rawPredictions": _prediction_diagnostics(predictions)})

    facts: list[dict[str, str]] = []
    ambiguity: list[dict[str, str]] = []
    for prediction in observations:
        excerpt, context_kinds, unresolved_context = _context_for(note_text, prediction, observations)
        if unresolved_context:
            return MappingResult(None, {"rejectReason": "context_unresolved", "configHash": CONFIG_HASH,
                                        "rawPredictions": _prediction_diagnostics(predictions)})
        if _has_internal_instruction(excerpt):
            return MappingResult(None, {"rejectReason": "instruction_in_fact", "configHash": CONFIG_HASH,
                                        "rawPredictions": _prediction_diagnostics(predictions)})
        if "unknown" in context_kinds or "question" in context_kinds or prediction.state == "unresolved":
            uncertainty_excerpt = excerpt
            item = {"field": prediction.label, "kind": "ambiguous", "sourceExcerpt": uncertainty_excerpt}
            if item not in ambiguity:
                ambiguity.append(item)
            continue

        fact = {"field": prediction.label, "sourceExcerpt": excerpt}
        if fact not in facts:
            facts.append(fact)

        if prediction.state == "qualified" or context_kinds & {"qualified", "attributed", "conflict"}:
            item = {"field": prediction.label, "kind": "ambiguous", "sourceExcerpt": excerpt}
            if item not in ambiguity:
                ambiguity.append(item)

    draft = {"facts": facts, "uncertainty": ambiguity}
    return MappingResult(draft, {
        "configHash": CONFIG_HASH,
        "rawPredictions": _prediction_diagnostics(predictions),
        "predictionCount": len(predictions),
        "ignoredNonDeliveryCount": sum(item.label == OUTSIDE_LABEL for item in predictions),
        "ignoredInstructionCount": len(instructions),
    })

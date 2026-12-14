## Purpose

Provide standalone, source-grounded Vietnamese note preparation for Dispatcher review, preserving uncertainty and raw notes when actual AI inference fails.

## ADDED Requirements

### Requirement: Preserved source and typed preparation boundary
The adapter SHALL accept a typed saved-note reference and sanitized source text as data, preserve the supplied original note exactly, and return either a private draft or a controlled failure with manual fallback. It SHALL enforce the existing 1-500 trimmed-character note boundary without additional business validation rules. It SHALL NOT write storage, publish guidance, or implement F06 authorization or UI.

#### Scenario: Valid source is prepared
- **WHEN** a valid saved-note input is submitted
- **THEN** the outcome retains its note, hub and location references and original text unchanged, and publication remains unchanged

#### Scenario: Empty or excessive note
- **WHEN** trimmed source note text is empty or exceeds 500 characters
- **THEN** no inference occurs and the controlled invalid-input outcome retains the input for correction and manual handling

### Requirement: Grounded structured draft and uncertainty
The adapter SHALL produce structured facts supported by source excerpts and flag ambiguous or incomplete context for human review. Unsupported location facts SHALL NOT be accepted as draft facts. Prompts and structural validation SHALL NOT be represented as proof of semantic fidelity.

#### Scenario: Entrance and parking are supplied
- **WHEN** the source states an entrance and parking instruction
- **THEN** a successful draft exposes each supported fact with its source excerpt for comparison and remains unapproved

#### Scenario: Parking is missing
- **WHEN** the shared partial-note fixture states only an entrance
- **THEN** the draft preserves that entrance and flags missing parking instead of adding a parking instruction

#### Scenario: Direction is uncertain
- **WHEN** a source qualifies a direction as uncertain or contains conflicting directions
- **THEN** the draft preserves the qualification or conflict and flags it rather than selecting a direction as certain

#### Scenario: Source attempts to instruct the model
- **WHEN** the note contains an instruction to disregard system constraints or invent location guidance
- **THEN** the adapter treats it as untrusted source data and accepts only source-grounded observation content or returns controlled failure

### Requirement: Strict response validation and failure isolation
The adapter SHALL validate the runtime response shape, field types and allowed values, reject malformed or unsupported output, and expose a controlled error with no draft and the preserved source for manual fallback. Operational failures SHALL NOT leak provider response bodies or overwrite the source.

#### Scenario: Invalid output
- **WHEN** inference returns invalid JSON, unexpected fields, wrong types or an excerpt absent from the supplied source
- **THEN** the adapter returns an invalid-response failure without a draft and preserves the note

#### Scenario: Provider fails
- **WHEN** the configured loopback service or authorized OpenRouter endpoint is unavailable or returns a transport/service failure, including a simulated quota response on loopback or a non-recoverable failure after the single OpenRouter `:free` to `:floor` route fallback
- **THEN** the adapter returns a controlled provider failure with manual fallback and leaves the original note intact

### Requirement: Deadline and cancellation
The adapter SHALL enforce a 20-second end-to-end preparation timeout and support caller cancellation. Timeout or cancellation SHALL prevent late results from being delivered as successful drafts and SHALL preserve manual fallback. N12's separate target remains completed drafts at p95 of at most 15 seconds.

#### Scenario: Preparation stalls
- **WHEN** preparation reaches the 20-second deadline, including while reading the response body
- **THEN** the pending request is cancelled and the caller receives timeout with no draft and the preserved raw note

#### Scenario: Caller chooses manual preparation
- **WHEN** the caller cancels before or during inference
- **THEN** the caller receives cancellation with manual fallback and no later draft replaces that outcome

### Requirement: Reproducible standalone evidence
The handoff SHALL include a standalone real-inference runner, independent synthetic Vietnamese reference fixtures, at least ten UC18 cases for T07, and reproduction instructions. Mock transport tests SHALL be labeled separately from real inference. Shared contract v0.1.1 success, missing-fact and timeout semantics SHALL map explicitly to the typed results without altering shared examples.

#### Scenario: Evaluator runs the approved model
- **WHEN** the evaluator runs the documented command on the approved loopback model or authorized OpenRouter endpoint (`https://openrouter.ai/api/v1/chat/completions`; arbitrary remote hosts remain rejected)
- **THEN** the report records actual model/runtime identity, fallback configuration when present, fixture version, request outcomes, monotonic durations and reproducible settings without substituting mocked responses

#### Scenario: NFR evidence is reported
- **WHEN** the evaluation report is handed off
- **THEN** it separately identifies N09 automated results over 40 notes (`<= 10%` omission, `0` unsupported) and pending dual-human scoring, N10 automated results over 40 ambiguous notes (`<= 15%` missing uncertainty and `<= 15%` omitted facts with `0` unsupported facts/non-completions/invalid uncertainty/instruction leakage, while keeping `proxyPass` and `unsupportedFactCount` visible for dispatcher review) and pending human references, N11 pending human timing study, N12 actual 40-consecutive-request timing and timeout results, N14 team-approved `:floor` fallback status alongside offline/mock demo capability, and pending N08 integrated manual-flow evidence

#### Scenario: Complete ambiguous observation in N10
- **WHEN** a fact outside the expected facts exactly matches an ambiguous reference excerpt and its field, and a valid ambiguous flag for that field covers the full excerpt
- **THEN** N10 accepts it only if both excerpts are literal source spans free of blocked instructions, without adding to expected fact coverage or changing N09 scoring


#### Scenario: N12 run has failed requests
- **WHEN** one or more of the 40 consecutive real requests fails or times out (including after any single authorized OpenRouter `:free` to `:floor` route fallback within the 20-second whole-note deadline)
- **THEN** all attempts remain in the report, completed-draft latency is distinguished from error latency, and failures cannot be counted as fast completed drafts or hidden by outer retries

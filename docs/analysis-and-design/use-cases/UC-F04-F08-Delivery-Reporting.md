# Delivery Execution and Reporting
PA3 baseline: performed by Codex for Trần Lê Hải; reviewed by Nguyễn Thành Trung and Group 09 on 21 November 2026. PA4 update: performed by Codex (AI-assisted for Yelgsef); reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

Group 09 · PA4 Section A · BOOYAH-34 · Documentation revision complete · 3 December 2026

This specification preserves the PA3 flow and screen IDs while documenting current implementation behavior and gaps. `Order` is the delivery request and its overall outcome. `DeliveryAttempt` is one execution record with its own ID, rider, shift, timestamps, and result. Assignment is the order's work placement in a shift. An unsuccessful attempt can leave the order open. Re-dispatch keeps prior attempts and their attribution. November review statements below describe PA3 history; they are not PA4 review evidence.

**Implementation status and sources.** UC11–UC13 are represented by current source paths. UC19 is not implemented: its report screens and metric definitions remain design examples. The source checks are summarized in the [BOOYAH-34 verification record](../../test/booyah-34/README.md), including the distinction between the tested QA candidate and current source SHA. Vision 2.2 and the archived F02, F03/F05, and F04/F08 contracts are used as requirements references; the current application guide is not evidence that prototype images are live UI.

## UC11 — View Assigned Shift and Deliveries
PA3 baseline: performed by Codex for Trần Lê Hải; reviewed by Nguyễn Thành Trung and Group 09 on 21 November 2026. PA4 update: performed by Codex for Yelgsef; reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

**Primary actor:** Rider. **Description:** View current assigned work and choose an eligible stop. **Trigger:** The rider opens assigned work. **Preconditions:** A valid rider session and hub scope are needed to view assigned work. Any visible shift is published and assigned to this rider.

**Basic flow**

| Step | FR / source | User action and system response | Screen evidence |
| --- | --- | --- | --- |
| 1 | FR-03-3, FR-04-1 | The rider opens assigned work. The system verifies session, hub and ownership and shows their published shift. | [S11-01-assigned-work](#s11-01-assigned-work) |
| 2 | FR-04-1, EP11-A | The system shows the published sequence and automatically shows a suggestion when available. The rider can open the suggested stop or select another eligible stop. Open Why this stop? to view the UC14 explanation. | [S11-01-assigned-work](#s11-01-assigned-work), [S11-01-suggestion-only](#s11-01-suggestion-only) |
| 3 | FR-04-1, EP11-B | The system shows selected stop details and previews an available published guide when its hub and normalized address match. Full guide search and direct repository access remain planned UC15 behavior. | [S11-02-stop-details](#s11-02-stop-details) |
| 4 | FR-04-1, FR-04-2 | The rider chooses Start delivery. The system opens UC12 for this stop. UC11 itself creates no attempt. | [S11-02-stop-details](#s11-02-stop-details), [S12-01-start-attempt](#s12-01-start-attempt) |

**Alternative flows**

| Branch | FR / source | From step | Trigger and response | Continue at | Screen evidence |
| --- | --- | --- | --- | --- | --- |
| A1 | FR-04-1 | 1 | No shift is assigned. Show no published work and offer refresh. | 1 on refresh. | [S11-03-no-published-work](#s11-03-no-published-work) |
| A2 | FR-03-3, FR-04-1 | 1 | The shift remains a draft. Show the same no-published-work state and disclose no draft details. | 1 after publication and refresh. | [S11-03-no-published-work](#s11-03-no-published-work) |
| A3 | FR-04-1 | 1 or 3 | On expired session prompt sign-in. For a different rider or hub show access denied without assignment details. | End or 1 after authorized refresh. | [S11-04-sign-in](#s11-04-sign-in), [S11-04-access-denied](#s11-04-access-denied) |
| A4 | FR-04-1 | 1 | Work cannot load. Show a retryable error. | 1 on retry. | [S11-05-load-failed](#s11-05-load-failed) |
| A5 | FR-04-1 | 2 | No eligible stops remain. Show the end of assigned work. | End. | [S11-07-no-eligible-stops](#s11-07-no-eligible-stops) |
| A6 | FR-04-1, EP11-A | 2 | Suggestion unavailable. Keep the list usable; a selected stop can still have a guide. | 3 when a stop is selected. | [S11-01-no-suggestion](#s11-01-no-suggestion), [S11-02-guide-only](#s11-02-guide-only), [S11-02-neither-context](#s11-02-neither-context) |
| A7 | FR-04-1, EP11-B | 3 | No available or authorized guide. Hide guide content and retain delivery details and actions regardless of suggestion availability. | 4 or return to 2. | [S11-01-suggestion-only](#s11-01-suggestion-only), [S11-02-guide-unavailable](#s11-02-guide-unavailable), [S11-02-neither-context](#s11-02-neither-context) |
| A8 | FR-04-1, FR-04-2 | 3 or 4 | A selected stop was removed or transferred. Show it as unavailable and reload assignments. | 1 after refresh. | [S11-06-stop-unavailable](#s11-06-stop-unavailable), [S12-08-stale-assignment](#s12-08-stale-assignment) |

**Postconditions:** The rider sees only their assigned published work or why it is unavailable. Viewing or selecting a stop does not modify the Order, assignment, or attempt. The current stop page can preview a published guide only for a matching hub and address. **Special requirements:** Scope every read to the assigned rider and hub; no drafts or cross-hub data are disclosed. Embedded S11 states remain design examples.

**Prototype evidence.** State links open the interactive preview at the corresponding frame. Captures, when available, appear alongside this use case.

<a id="s11-01-assigned-work"></a>

**S11-01-assigned-work** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-01-assigned-work&standalone=1)

![S11-01-assigned-work — assigned work](prototypes/delivery-execution-reporting/UC11/S11-01-assigned-work.png)

<a id="s11-01-suggestion-only"></a>

**S11-01-suggestion-only** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-01-suggestion-only&standalone=1)

![S11-01-suggestion-only — suggestion only](prototypes/delivery-execution-reporting/UC11/S11-01-suggestion-only.png)

<a id="s11-01-no-suggestion"></a>

**S11-01-no-suggestion** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-01-no-suggestion&standalone=1)

![S11-01-no-suggestion — no suggestion](prototypes/delivery-execution-reporting/UC11/S11-01-no-suggestion.png)

<a id="s11-02-stop-details"></a>

**S11-02-stop-details** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-02-stop-details&standalone=1)

![S11-02-stop-details — stop details](prototypes/delivery-execution-reporting/UC11/S11-02-stop-details.png)

<a id="s11-02-guide-only"></a>

**S11-02-guide-only** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-02-guide-only&standalone=1)

![S11-02-guide-only — guide only](prototypes/delivery-execution-reporting/UC11/S11-02-guide-only.png)

<a id="s11-02-neither-context"></a>

**S11-02-neither-context** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-02-neither-context&standalone=1)

![S11-02-neither-context — neither context](prototypes/delivery-execution-reporting/UC11/S11-02-neither-context.png)

<a id="s11-02-guide-unavailable"></a>

**S11-02-guide-unavailable** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-02-guide-unavailable&standalone=1)

![S11-02-guide-unavailable — guide unavailable](prototypes/delivery-execution-reporting/UC11/S11-02-guide-unavailable.png)

<a id="s11-03-no-published-work"></a>

**S11-03-no-published-work** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-03-no-published-work&standalone=1)

![S11-03-no-published-work — no published work](prototypes/delivery-execution-reporting/UC11/S11-03-no-published-work.png)

<a id="s11-04-sign-in"></a>

**S11-04-sign-in** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-04-sign-in&standalone=1)

![S11-04-sign-in — sign in](prototypes/delivery-execution-reporting/UC11/S11-04-sign-in.png)

<a id="s11-04-access-denied"></a>

**S11-04-access-denied** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-04-access-denied&standalone=1)

![S11-04-access-denied — access denied](prototypes/delivery-execution-reporting/UC11/S11-04-access-denied.png)

<a id="s11-05-load-failed"></a>

**S11-05-load-failed** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-05-load-failed&standalone=1)

![S11-05-load-failed — load failed](prototypes/delivery-execution-reporting/UC11/S11-05-load-failed.png)

<a id="s11-06-stop-unavailable"></a>

**S11-06-stop-unavailable** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-06-stop-unavailable&standalone=1)

![S11-06-stop-unavailable — stop unavailable](prototypes/delivery-execution-reporting/UC11/S11-06-stop-unavailable.png)

<a id="s11-07-no-eligible-stops"></a>

**S11-07-no-eligible-stops** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S11-07-no-eligible-stops&standalone=1)

![S11-07-no-eligible-stops — no eligible stops](prototypes/delivery-execution-reporting/UC11/S11-07-no-eligible-stops.png)

## UC12 — Record Delivery Attempt
PA3 baseline: performed by Codex for Trần Lê Hải; reviewed by Nguyễn Thành Trung and Group 09 on 21 November 2026. PA4 update: performed by Codex for Yelgsef; reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

**Primary actor:** Rider. **Description:** Record one assigned delivery attempt and continue through the shift. **Trigger:** The rider selects an eligible stop from UC11. **Preconditions:** Valid rider session and current published assignment. Start must recheck eligibility. Under P01, an existing active attempt can be resumed but not duplicated.

**Basic flow**

| Step | FR / source | User action and system response | Screen evidence |
| --- | --- | --- | --- |
| 1 | FR-04-2, FR-04-5 | The rider confirms Start. Recheck the assignment and record a distinct attempt ID and Start timestamp. | [S12-01-start-attempt](#s12-01-start-attempt), [S12-02-started](#s12-02-started) |
| 2 | FR-04-2 | The rider confirms arrival. Record Arrived with its own timestamp and show the outcome choices. | [S12-03-arrived](#s12-03-arrived) |
| 3S | FR-04-3 | For success, confirm arrival, select a JPEG or PNG photo no larger than 5,000,000 bytes, and submit it. The server checks the media type against the decoded image and performs a full decode before recording success. | [S12-04-photo-proof](#s12-04-photo-proof) |
| 3F | FR-04-4 | For failure choose a structured reason. Before arrival only an incorrect/unlocatable address or unsafe-access reason is allowed and requires a comment; after arrival, Other also requires a comment. Submit the attempt outcome. | [S12-05-failure-form](#s12-05-failure-form) |
| 4 | FR-04-3/4/5, AC3 | Confirm the saved attempt outcome. A success marks the order delivered and bypasses failed-order resolution. A failure leaves it open for UC13 and preserves the attempt reason and comment. | [S12-06-success-saved](#s12-06-success-saved), [S12-06-failure-saved](#s12-06-failure-saved) |
| 5 | FR-04-1 | After saving the outcome, return to UC11. The rider can continue to another eligible assigned stop; a failed stop is not retried automatically. When no eligible stops remain, the rider sees the end-of-work state. | [S11-01-assigned-work](#s11-01-assigned-work), [S11-07-no-eligible-stops](#s11-07-no-eligible-stops) |

**Alternative flows**

| Branch | FR / source | From step | Trigger and response | Continue at | Screen evidence |
| --- | --- | --- | --- | --- | --- |
| A1 | FR-04-2, P04 | 1 | The stop was removed, transferred or cancelled before Start, or a competing change lost to an accepted Start. Reject the stale action or resume the existing attempt, respectively. | UC11 on refresh or resume at 2. | [S12-08-stale-assignment](#s12-08-stale-assignment), [S12-08-active-attempt-conflict](#s12-08-active-attempt-conflict) |
| A2 | FR-04-2/5, P01/P04 | 1 | A repeat Start or revisit finds an active attempt. Show the same ID and Start time. | 2. | [S12-02-resume-active](#s12-02-resume-active), [S12-10-duplicate-action](#s12-10-duplicate-action) |
| A3 | FR-04-2/4 | 1 or 2 | Before arrival, failure is allowed only for incorrect/unlocatable address or unsafe access and requires a comment. No Arrived event is recorded. Other pre-arrival reasons are rejected. | Submit the allowed failure or stay in the active attempt. | [S12-02-pre-arrival-failure](#s12-02-pre-arrival-failure) |
| A4 | FR-04-3 | 3S | Photo absent or upload fails. Keep the attempt open and offer replacement or retry. | 3S. | [S12-04-photo-missing](#s12-04-photo-missing), [S12-09-upload-failed](#s12-09-upload-failed) |
| A5 | FR-04-3, P03 | 3S | Photo is oversized, unsupported or unreadable. Show the specific error before accepting outcome. | 3S after replacement. | [S12-09-photo-too-large](#s12-09-photo-too-large), [S12-09-photo-unsupported](#s12-09-photo-unsupported), [S12-09-photo-unreadable](#s12-09-photo-unreadable) |
| A6 | FR-04-4, P02 | 3F | Reason missing or required comment missing. Show the associated field error; preserve other entered data. | 3F. | [S12-05-reason-required](#s12-05-reason-required), [S12-05-comment-required](#s12-05-comment-required) |
| A7 | FR-04-5 | 2, 3S or 3F | Dismissing the outcome form keeps the attempt active. To abort, explicitly confirm; the system retains an `ABORTED` attempt record. A stop with only an `ABORTED` attempt can become eligible again if it remains assigned and its Order is `NEW`. | Resume the active attempt or return to UC11. | [S12-05-form-dismissed](#s12-05-form-dismissed), [S12-07-abort-confirmation](#s12-07-abort-confirmation), [S12-07-attempt-aborted](#s12-07-attempt-aborted), [S11-01-assigned-work](#s11-01-assigned-work) |
| A8 | FR-04-1, AC3 | 4 | The result is saved but there are no remaining eligible stops. | 5 then end. | [S11-07-no-eligible-stops](#s11-07-no-eligible-stops) |
| A9 | FR-04-2/5, P04 | 1, 2 or 4 | A matching replay returns the recorded state without creating a duplicate attempt or event. Start recovery reuses the same client request ID; success must supply a valid photo matching the saved digest, and failure must match the saved reason and trimmed comment. Conflicting outcomes are rejected. | Resume the corresponding step from the returned state. | [S12-10-duplicate-action](#s12-10-duplicate-action), [S12-02-resume-active](#s12-02-resume-active), [S12-03-arrived](#s12-03-arrived) |
| A10 | FR-04-2/5, P04 | 1, 2 or 4 | Before send, report unsent and allow retry. After send without acknowledgement, report unknown and recover the saved state before trying again. | Matching step after refresh/retry. | [S12-10-action-unsent](#s12-10-action-unsent), [S12-10-result-unknown](#s12-10-result-unknown), [S12-10-result-recovered](#s12-10-result-recovered) |
| A11 | FR-04-2/5 | 1–4 | Session expired or assignment access revoked. Hide work details and require sign-in or a return to authorized assignments. | End or return to UC11. | [S12-11-sign-in](#s12-11-sign-in), [S12-11-access-denied](#s12-11-access-denied) |

**Postconditions:** One confirmed attempt retains its outcome and timestamps. Success changes the Order to `DELIVERED`; failure leaves it `NEW` for dispatcher resolution; abort records `ABORTED` without changing Order status. Validation errors and a dismissed form do not imply success. Matching replay requests return the recorded state under the action-specific checks in A9. **Special requirements:** JPEG/PNG only, at most 5,000,000 bytes, readable and matching the declared media type. Require arrival and accepted proof for success. Preserve the source note/reason and enforce the pre-arrival rules above.

**Prototype evidence.** State links open the interactive preview at the corresponding frame. Captures, when available, appear alongside this use case.

<a id="s12-01-start-attempt"></a>

**S12-01-start-attempt** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-01-start-attempt&standalone=1)

![S12-01-start-attempt — start attempt](prototypes/delivery-execution-reporting/UC12/S12-01-start-attempt.png)

<a id="s12-02-started"></a>

**S12-02-started** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-02-started&standalone=1)

![S12-02-started — started](prototypes/delivery-execution-reporting/UC12/S12-02-started.png)

<a id="s12-02-resume-active"></a>

**S12-02-resume-active** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-02-resume-active&standalone=1)

![S12-02-resume-active — resume active](prototypes/delivery-execution-reporting/UC12/S12-02-resume-active.png)

<a id="s12-02-pre-arrival-failure"></a>

**S12-02-pre-arrival-failure** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-02-pre-arrival-failure&standalone=1)

![S12-02-pre-arrival-failure — pre arrival failure](prototypes/delivery-execution-reporting/UC12/S12-02-pre-arrival-failure.png)

<a id="s12-03-arrived"></a>

**S12-03-arrived** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-03-arrived&standalone=1)

![S12-03-arrived — arrived](prototypes/delivery-execution-reporting/UC12/S12-03-arrived.png)

<a id="s12-04-photo-proof"></a>

**S12-04-photo-proof** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-04-photo-proof&standalone=1)

![S12-04-photo-proof — photo proof](prototypes/delivery-execution-reporting/UC12/S12-04-photo-proof.png)

<a id="s12-04-photo-missing"></a>

**S12-04-photo-missing** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-04-photo-missing&standalone=1)

![S12-04-photo-missing — photo missing](prototypes/delivery-execution-reporting/UC12/S12-04-photo-missing.png)

<a id="s12-05-failure-form"></a>

**S12-05-failure-form** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-05-failure-form&standalone=1)

![S12-05-failure-form — failure form](prototypes/delivery-execution-reporting/UC12/S12-05-failure-form.png)

<a id="s12-05-reason-required"></a>

**S12-05-reason-required** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-05-reason-required&standalone=1)

![S12-05-reason-required — reason required](prototypes/delivery-execution-reporting/UC12/S12-05-reason-required.png)

<a id="s12-05-comment-required"></a>

**S12-05-comment-required** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-05-comment-required&standalone=1)

![S12-05-comment-required — comment required](prototypes/delivery-execution-reporting/UC12/S12-05-comment-required.png)

<a id="s12-05-form-dismissed"></a>

**S12-05-form-dismissed** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-05-form-dismissed&standalone=1)

![S12-05-form-dismissed — form dismissed](prototypes/delivery-execution-reporting/UC12/S12-05-form-dismissed.png)

<a id="s12-06-success-saved"></a>

**S12-06-success-saved** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-06-success-saved&standalone=1)

![S12-06-success-saved — success saved](prototypes/delivery-execution-reporting/UC12/S12-06-success-saved.png)

<a id="s12-06-failure-saved"></a>

**S12-06-failure-saved** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-06-failure-saved&standalone=1)

![S12-06-failure-saved — failure saved](prototypes/delivery-execution-reporting/UC12/S12-06-failure-saved.png)

<a id="s12-07-abort-confirmation"></a>

**S12-07-abort-confirmation** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-07-abort-confirmation&standalone=1)

![S12-07-abort-confirmation — abort confirmation](prototypes/delivery-execution-reporting/UC12/S12-07-abort-confirmation.png)

<a id="s12-07-attempt-aborted"></a>

**S12-07-attempt-aborted** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-07-attempt-aborted&standalone=1)

![S12-07-attempt-aborted — attempt aborted](prototypes/delivery-execution-reporting/UC12/S12-07-attempt-aborted.png)

<a id="s12-08-stale-assignment"></a>

**S12-08-stale-assignment** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-08-stale-assignment&standalone=1)

![S12-08-stale-assignment — stale assignment](prototypes/delivery-execution-reporting/UC12/S12-08-stale-assignment.png)

<a id="s12-08-active-attempt-conflict"></a>

**S12-08-active-attempt-conflict** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-08-active-attempt-conflict&standalone=1)

![S12-08-active-attempt-conflict — active attempt conflict](prototypes/delivery-execution-reporting/UC12/S12-08-active-attempt-conflict.png)

<a id="s12-09-photo-too-large"></a>

**S12-09-photo-too-large** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-09-photo-too-large&standalone=1)

![S12-09-photo-too-large — photo too large](prototypes/delivery-execution-reporting/UC12/S12-09-photo-too-large.png)

<a id="s12-09-photo-unsupported"></a>

**S12-09-photo-unsupported** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-09-photo-unsupported&standalone=1)

![S12-09-photo-unsupported — photo unsupported](prototypes/delivery-execution-reporting/UC12/S12-09-photo-unsupported.png)

<a id="s12-09-photo-unreadable"></a>

**S12-09-photo-unreadable** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-09-photo-unreadable&standalone=1)

![S12-09-photo-unreadable — photo unreadable](prototypes/delivery-execution-reporting/UC12/S12-09-photo-unreadable.png)

<a id="s12-09-upload-failed"></a>

**S12-09-upload-failed** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-09-upload-failed&standalone=1)

![S12-09-upload-failed — upload failed](prototypes/delivery-execution-reporting/UC12/S12-09-upload-failed.png)

<a id="s12-10-duplicate-action"></a>

**S12-10-duplicate-action** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-10-duplicate-action&standalone=1)

![S12-10-duplicate-action — duplicate action](prototypes/delivery-execution-reporting/UC12/S12-10-duplicate-action.png)

<a id="s12-10-action-unsent"></a>

**S12-10-action-unsent** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-10-action-unsent&standalone=1)

![S12-10-action-unsent — action unsent](prototypes/delivery-execution-reporting/UC12/S12-10-action-unsent.png)

<a id="s12-10-result-unknown"></a>

**S12-10-result-unknown** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-10-result-unknown&standalone=1)

![S12-10-result-unknown — result unknown](prototypes/delivery-execution-reporting/UC12/S12-10-result-unknown.png)

<a id="s12-10-result-recovered"></a>

**S12-10-result-recovered** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-10-result-recovered&standalone=1)

![S12-10-result-recovered — result recovered](prototypes/delivery-execution-reporting/UC12/S12-10-result-recovered.png)

<a id="s12-11-sign-in"></a>

**S12-11-sign-in** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-11-sign-in&standalone=1)

![S12-11-sign-in — sign in](prototypes/delivery-execution-reporting/UC12/S12-11-sign-in.png)

<a id="s12-11-access-denied"></a>

**S12-11-access-denied** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S12-11-access-denied&standalone=1)

![S12-11-access-denied — access denied](prototypes/delivery-execution-reporting/UC12/S12-11-access-denied.png)

## UC13 — Monitor Attempts and Resolve Failed Orders
PA3 baseline: performed by Codex for Trần Lê Hải; reviewed by Nguyễn Thành Trung and Group 09 on 21 November 2026. PA4 update: performed by Codex for Yelgsef; reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

**Primary actor:** Hub Dispatcher. **Description:** Inspect a shift and decide what to do with an unresolved failed order. **Trigger:** Dispatcher opens delivery monitoring or an order's attempt history. **Preconditions:** Valid dispatcher session and authorized hub. A resolution requires the latest attempt for a `NEW` Order to be `FAILED`, to be the selected attempt, to remain assigned to its stop, to have no prior resolution, and to have no active attempt for that Order.

**Basic flow**

| Step | FR / source | User action and system response | Screen evidence |
| --- | --- | --- | --- |
| 1 | FR-08-1, FR-04-6 | Open permitted delivery monitoring and inspect progress, latest attempts, and the separate Order outcome. | [S13-01-monitoring](#s13-01-monitoring), [S13-01-monitoring-min](#s13-01-monitoring-min) |
| 2 | FR-04-5/6 | Open an Order with a failed attempt and inspect its chronological attempt history, including attempt state, rider, shift, event times, failure reason/comment, proof or resolution when present. | [S13-02-failed-order-history](#s13-02-failed-order-history) |
| 3 | FR-04-6, Vision Workflow 1 | Offer resolution when the Order is `NEW`, this is its latest `FAILED` attempt on an assigned stop, no decision is saved, and no attempt on the Order is active. The dispatcher may act without waiting for the rider's other assigned stops. Delivered Orders bypass this decision. | [S13-01-monitoring](#s13-01-monitoring), [S13-02-failed-order-history](#s13-02-failed-order-history) |
| 4R | FR-04-6 | Choose re-dispatch to another eligible same-hub shift, inspect the destination, and explicitly confirm. The transaction requires fewer than three `FAILED` attempts, releases the old stop, and assigns the same Order to a new stop atomically while preserving history. The rider sees the new assignment only after that shift is published. | [S13-03-redispatch-confirmation](#s13-03-redispatch-confirmation), [S13-04-redispatch-confirmed](#s13-04-redispatch-confirmed) |
| 4T | FR-04-6 | Choose terminal closure, enter the required reason, and explicitly confirm. The system sets the same Order to `CLOSED` and retains every attempt. | [S13-05-terminal-confirmation](#s13-05-terminal-confirmation), [S13-04-terminal-confirmed](#s13-04-terminal-confirmed) |

**Alternative flows**

| Branch | FR / source | From step | Trigger and response | Continue at | Screen evidence |
| --- | --- | --- | --- | --- | --- |
| A1 | FR-04-6, FR-08-1 | 1 or 2 | Empty shift or no unresolved failures. Explain which list is empty. Delivered orders do not need resolution. | 1 when selecting another shift, or end. | [S13-06-empty-shift](#s13-06-empty-shift), [S13-06-empty-failure-queue](#s13-06-empty-failure-queue) |
| A2 | FR-08-1 | 1 | Monitoring fails to load. Show retry without recording an action. | 1. | [S13-07-load-failed](#s13-07-load-failed) |
| A3 | FR-04-6 | 1–4 | Expired session or out-of-scope hub/role. Show sign-in or access denied and withhold attempt details. | End or 1 after sign-in. | [S13-08-sign-in](#s13-08-sign-in), [S13-08-access-denied](#s13-08-access-denied) |
| A4 | FR-04-5/6, P01/P05 | 2 or 4R | Already resolved, an active attempt exists, or three distinct attempts have failed. Show the saved decision or active lock. At the retry limit, keep the Order `NEW` and disable another re-dispatch; make closure available. | 1, 2 or 4T as applicable. | [S13-02-already-resolved](#s13-02-already-resolved), [S13-09-active-attempt-lock](#s13-09-active-attempt-lock), [S13-09-retry-limit](#s13-09-retry-limit) |
| A5 | FR-04-6, P05 | 4R or 4T | No eligible destination shift exists, or the closure reason is missing. Show the constraint and preserve the current decision options. | 2 or correct 4T. | [S13-09-no-eligible-destination](#s13-09-no-eligible-destination), [S13-05-terminal-reason-required](#s13-05-terminal-reason-required) |
| A6 | FR-04-6 | 4R or 4T | Dismiss confirmation. No decision, assignment or history changes. | 2. | [S13-09-confirmation-dismissed](#s13-09-confirmation-dismissed) |
| A7 | FR-04-6, P04 | 4R or 4T | Another dispatcher resolved the failure or the rider started an active attempt before save. Return the saved resolution when the decision and destination shift (re-dispatch) or trimmed reason (closure) match. A conflicting decision returns `409`; otherwise reject a stale action or active-attempt conflict and show the current state. | 1 or 2. | [S13-10-concurrent-decision](#s13-10-concurrent-decision), [S13-09-active-attempt-lock](#s13-09-active-attempt-lock) |
| A8 | FR-04-5/6, P04 | 4R or 4T | An acknowledgement was lost. Refresh the current decision and recover an already saved result without duplicating it. | Matching 4R/4T result or 2 for another review. | [S13-10-result-unknown](#s13-10-result-unknown), [S13-10-result-recovered](#s13-10-result-recovered) |

**Source-aligned resolution behavior:** `src/lib/delivery/dispatch.ts` validates Order=`NEW`, the selected attempt is the latest `FAILED` attempt, its stop is still assigned, no resolution exists, and no attempt on the Order is active. Resolution is available without waiting for the rider's other assigned stops. Re-dispatch additionally requires fewer than three failed attempts and an eligible destination in the same hub; the transaction retains the same Order and all attempt history. A matching saved decision is returned without duplication; a conflicting decision returns `409`.

**Postconditions:** Until a decision commits, the failed Order remains open with its current assignment and attempt history. A confirmed re-dispatch updates the same Order to `NEW`, releases the prior stop, creates a destination stop on another eligible same-hub shift, and retains all attempt history. Rider access follows destination publication. A confirmed closure sets the Order to `CLOSED` with a reason. At three distinct `FAILED` attempts, further re-dispatch is disabled; terminal closure still requires a reason. `ABORTED` attempts do not count toward that limit. A blocked or dismissed action does not close or reassign the Order.

**Special requirements:** Enforce dispatcher and hub authorization; return matching saved decisions without duplication and reject conflicting decisions with `409`; reject stale actions; revalidate destination version and remaining capacity; prevent a decision while an active attempt exists. Screens are design examples, including 1440×900 and 1280×720 layouts.

**Prototype evidence.** State links open the interactive preview at the corresponding frame. Captures, when available, appear alongside this use case.

<a id="s13-01-monitoring"></a>

**S13-01-monitoring** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-01-monitoring&standalone=1)

![S13-01-monitoring — monitoring](prototypes/delivery-execution-reporting/UC13/S13-01-monitoring.png)

<a id="s13-01-monitoring-min"></a>

**S13-01-monitoring-min** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-01-monitoring-min&standalone=1)

![S13-01-monitoring-min — monitoring min](prototypes/delivery-execution-reporting/UC13/S13-01-monitoring-min.png)

<a id="s13-02-failed-order-history"></a>

**S13-02-failed-order-history** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-02-failed-order-history&standalone=1)

![S13-02-failed-order-history — failed order history](prototypes/delivery-execution-reporting/UC13/S13-02-failed-order-history.png)

<a id="s13-02-already-resolved"></a>

**S13-02-already-resolved** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-02-already-resolved&standalone=1)

![S13-02-already-resolved — already resolved](prototypes/delivery-execution-reporting/UC13/S13-02-already-resolved.png)

<a id="s13-03-redispatch-confirmation"></a>

**S13-03-redispatch-confirmation** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-03-redispatch-confirmation&standalone=1)

![S13-03-redispatch-confirmation — redispatch confirmation](prototypes/delivery-execution-reporting/UC13/S13-03-redispatch-confirmation.png)

<a id="s13-04-redispatch-confirmed"></a>

**S13-04-redispatch-confirmed** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-04-redispatch-confirmed&standalone=1)

![S13-04-redispatch-confirmed — redispatch confirmed](prototypes/delivery-execution-reporting/UC13/S13-04-redispatch-confirmed.png)

<a id="s13-04-terminal-confirmed"></a>

**S13-04-terminal-confirmed** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-04-terminal-confirmed&standalone=1)

![S13-04-terminal-confirmed — terminal confirmed](prototypes/delivery-execution-reporting/UC13/S13-04-terminal-confirmed.png)

<a id="s13-05-terminal-confirmation"></a>

**S13-05-terminal-confirmation** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-05-terminal-confirmation&standalone=1)

![S13-05-terminal-confirmation — terminal confirmation](prototypes/delivery-execution-reporting/UC13/S13-05-terminal-confirmation.png)

<a id="s13-05-terminal-reason-required"></a>

**S13-05-terminal-reason-required** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-05-terminal-reason-required&standalone=1)

![S13-05-terminal-reason-required — terminal reason required](prototypes/delivery-execution-reporting/UC13/S13-05-terminal-reason-required.png)

<a id="s13-06-empty-shift"></a>

**S13-06-empty-shift** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-06-empty-shift&standalone=1)

![S13-06-empty-shift — empty shift](prototypes/delivery-execution-reporting/UC13/S13-06-empty-shift.png)

<a id="s13-06-empty-failure-queue"></a>

**S13-06-empty-failure-queue** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-06-empty-failure-queue&standalone=1)

![S13-06-empty-failure-queue — empty failure queue](prototypes/delivery-execution-reporting/UC13/S13-06-empty-failure-queue.png)

<a id="s13-07-load-failed"></a>

**S13-07-load-failed** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-07-load-failed&standalone=1)

![S13-07-load-failed — load failed](prototypes/delivery-execution-reporting/UC13/S13-07-load-failed.png)

<a id="s13-08-sign-in"></a>

**S13-08-sign-in** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-08-sign-in&standalone=1)

![S13-08-sign-in — sign in](prototypes/delivery-execution-reporting/UC13/S13-08-sign-in.png)

<a id="s13-08-access-denied"></a>

**S13-08-access-denied** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-08-access-denied&standalone=1)

![S13-08-access-denied — access denied](prototypes/delivery-execution-reporting/UC13/S13-08-access-denied.png)

<a id="s13-09-active-attempt-lock"></a>

**S13-09-active-attempt-lock** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-09-active-attempt-lock&standalone=1)

![S13-09-active-attempt-lock — active attempt lock](prototypes/delivery-execution-reporting/UC13/S13-09-active-attempt-lock.png)

<a id="s13-09-no-eligible-destination"></a>

**S13-09-no-eligible-destination** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-09-no-eligible-destination&standalone=1)

![S13-09-no-eligible-destination — no eligible destination](prototypes/delivery-execution-reporting/UC13/S13-09-no-eligible-destination.png)

<a id="s13-09-retry-limit"></a>

**S13-09-retry-limit** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-09-retry-limit&standalone=1)

![S13-09-retry-limit — retry limit](prototypes/delivery-execution-reporting/UC13/S13-09-retry-limit.png)

<a id="s13-09-confirmation-dismissed"></a>

**S13-09-confirmation-dismissed** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-09-confirmation-dismissed&standalone=1)

![S13-09-confirmation-dismissed — confirmation dismissed](prototypes/delivery-execution-reporting/UC13/S13-09-confirmation-dismissed.png)

<a id="s13-10-concurrent-decision"></a>

**S13-10-concurrent-decision** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-10-concurrent-decision&standalone=1)

![S13-10-concurrent-decision — concurrent decision](prototypes/delivery-execution-reporting/UC13/S13-10-concurrent-decision.png)

<a id="s13-10-result-unknown"></a>

**S13-10-result-unknown** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-10-result-unknown&standalone=1)

![S13-10-result-unknown — result unknown](prototypes/delivery-execution-reporting/UC13/S13-10-result-unknown.png)

<a id="s13-10-result-recovered"></a>

**S13-10-result-recovered** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S13-10-result-recovered&standalone=1)

![S13-10-result-recovered — result recovered](prototypes/delivery-execution-reporting/UC13/S13-10-result-recovered.png)

## UC19 — View Shift and Rider Reports
PA3 baseline: performed by Codex for Trần Lê Hải; reviewed by Nguyễn Thành Trung and Group 09 on 21 November 2026. PA4 update: performed by Codex for Yelgsef; reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

**Implementation status:** Planned. The current source has no F08 report query or report route. The metrics, screens, and example values below are design examples, not application output or verified measurement results.

**Primary actor:** Hub Dispatcher. **Description:** Review recorded performance and progress with separate Order and DeliveryAttempt calculations. **Trigger:** In the modeled flow, the dispatcher opens Reports or follows a link from monitoring. **Preconditions:** The proposed report requires an authorized hub and complete event data; this goal is not available in the current application.

**Basic flow**

| Step | FR / source | User action and system response | Screen evidence |
| --- | --- | --- | --- |
| 1 | FR-08-1 | Select an inclusive hub-local date range and optional permitted shift/rider. Validate the filters and display the selected scope. | [S19-01-report-filters](#s19-01-report-filters) |
| 2 | FR-04-5, FR-08-1/2 | Review shift/rider progress, order success and closure, and attempt counts and rate. Keep the order and attempt cohorts distinct. Reapply filters to refresh results. | [S19-02-report-results](#s19-02-report-results), [S19-02-report-results-min](#s19-02-report-results-min), [S19-08-cross-shift-retry](#s19-08-cross-shift-retry) |
| 3 | FR-08-3, AC4 | Review average duration, frequent failure reasons and metric definitions, including units and inclusion/exclusion. | [S19-08-metric-definitions](#s19-08-metric-definitions), [S19-02-report-results](#s19-02-report-results) |

**Alternative flows**

| Branch | FR / source | From step | Trigger and response | Continue at | Screen evidence |
| --- | --- | --- | --- | --- | --- |
| A1 | FR-08-1 | 1 | Missing date or invalid/inverted range. Show validation and preserve editable filter inputs. | 1. | [S19-03-invalid-range](#s19-03-invalid-range) |
| A2 | FR-08-1 | 1 or 2 | Session expired or scope not permitted. Show sign-in or denied with no unauthorized results. | End or 1 after recovery. | [S19-04-sign-in](#s19-04-sign-in), [S19-04-access-denied](#s19-04-access-denied) |
| A3 | FR-08-1/2 | 2 | No matching data. Show an explicit empty result and dashes for undefined rates. | 1 or end. | [S19-05-no-data](#s19-05-no-data) |
| A4 | FR-08-2, P06 | 2 | Only incomplete/Aborted attempts. Show separate counts and exclude them from attempt success rate. | 2 or 1. | [S19-06-incomplete-attempts](#s19-06-incomplete-attempts) |
| A5 | FR-08-1 | 2 | Report fails to load. Preserve scope and offer retry. | 2 on retry. | [S19-07-load-failed](#s19-07-load-failed) |
| A6 | FR-08-3, P06 | 3 | A duration is missing or reversed. Exclude it from the average. Keep a valid in-window outcome in rates and flag unattributable outcomes separately. | 3. | [S19-06-invalid-timestamps](#s19-06-invalid-timestamps) |
| A7 | FR-08-2/3, P06 | 2 or 3 | Zero denominator or no duration sample. Display a dash with an explanation. | 2 or 3. | [S19-08-zero-denominator](#s19-08-zero-denominator) |
| A8 | FR-08-3, P06 | 3 | No failures or no coded reasons. Explain the empty ranking and count missing reasons separately. | 3. | [S19-08-no-failures](#s19-08-no-failures), [S19-08-missing-reasons](#s19-08-missing-reasons) |
| A9 | FR-08-3, P06 | 3 | Known reasons tie. Keep both with the same numeric count. | 3. | [S19-08-tied-reasons](#s19-08-tied-reasons) |

**Postconditions (modeled):** Report results update for the selected scope without changing shift, assignment, Order, or attempt records. **Special requirements (design):** Display date/time zone and metric definitions without hover; distinguish missing data from measured zero. P06 and these prototype screens belong to the PA3-reviewed design baseline and do not establish implemented reporting.

**P06 metric definitions.** Range starts at local midnight on the first day and excludes midnight after the last day. Order attribution uses first valid Start and outcome at cutoff. Attempt attribution uses valid outcome time and actual executing shift/rider.

| Metric | Formula and included events | Unit and exclusions |
| --- | --- | --- |
| Shift progress | Distinct assigned stops with a Successful or Failed attempt in the shift by cutoff ÷ assigned stops by cutoff, for shifts overlapping the range. | Stops and %. Exclude stops withdrawn before Start. Count Failed as worked; a later shift does not add to earlier shift's stops. |
| Order success | Delivered by cutoff ÷ distinct orders with first valid Start in range and scoped shift/rider. | Orders and %. Include open orders. An order delivered in another shift by cutoff still counts in its first-start cohort. |
| Order closure | (Delivered + terminal failure at cutoff) ÷ the same cohort. | Orders and %. Open orders remain in the denominator. |
| Attempt success | Successful ÷ (Successful + Failed) for outcomes in the selected window and executing scope. | Attempts and %. Deduplicate by attempt ID, display Active and Aborted separately, and exclude both from the rate. |
| Average duration | Sum of nonnegative (outcome time minus Start time) ÷ valid final attempt durations. | Minutes per attempt. Exclude incomplete, missing or reversed intervals. Missing outcome time cannot be assigned to the window. |
| Failure causes | Count distinct in-scope Failed attempts by coded reason and sort by count, retaining ties. | Attempts. Report uncoded reasons separately. |

**Prototype evidence.** State links open the interactive preview at the corresponding frame. Captures, when available, appear alongside this use case.

<a id="s19-01-report-filters"></a>

**S19-01-report-filters** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-01-report-filters&standalone=1)

![S19-01-report-filters — report filters](prototypes/delivery-execution-reporting/UC19/S19-01-report-filters.png)

<a id="s19-02-report-results"></a>

**S19-02-report-results** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-02-report-results&standalone=1)

![S19-02-report-results — report results](prototypes/delivery-execution-reporting/UC19/S19-02-report-results.png)

<a id="s19-02-report-results-min"></a>

**S19-02-report-results-min** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-02-report-results-min&standalone=1)

![S19-02-report-results-min — report results min](prototypes/delivery-execution-reporting/UC19/S19-02-report-results-min.png)

<a id="s19-03-invalid-range"></a>

**S19-03-invalid-range** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-03-invalid-range&standalone=1)

![S19-03-invalid-range — invalid range](prototypes/delivery-execution-reporting/UC19/S19-03-invalid-range.png)

<a id="s19-04-sign-in"></a>

**S19-04-sign-in** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-04-sign-in&standalone=1)

![S19-04-sign-in — sign in](prototypes/delivery-execution-reporting/UC19/S19-04-sign-in.png)

<a id="s19-04-access-denied"></a>

**S19-04-access-denied** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-04-access-denied&standalone=1)

![S19-04-access-denied — access denied](prototypes/delivery-execution-reporting/UC19/S19-04-access-denied.png)

<a id="s19-05-no-data"></a>

**S19-05-no-data** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-05-no-data&standalone=1)

![S19-05-no-data — no data](prototypes/delivery-execution-reporting/UC19/S19-05-no-data.png)

<a id="s19-06-incomplete-attempts"></a>

**S19-06-incomplete-attempts** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-06-incomplete-attempts&standalone=1)

![S19-06-incomplete-attempts — incomplete attempts](prototypes/delivery-execution-reporting/UC19/S19-06-incomplete-attempts.png)

<a id="s19-06-invalid-timestamps"></a>

**S19-06-invalid-timestamps** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-06-invalid-timestamps&standalone=1)

![S19-06-invalid-timestamps — invalid timestamps](prototypes/delivery-execution-reporting/UC19/S19-06-invalid-timestamps.png)

<a id="s19-07-load-failed"></a>

**S19-07-load-failed** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-07-load-failed&standalone=1)

![S19-07-load-failed — load failed](prototypes/delivery-execution-reporting/UC19/S19-07-load-failed.png)

<a id="s19-08-metric-definitions"></a>

**S19-08-metric-definitions** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-08-metric-definitions&standalone=1)

![S19-08-metric-definitions — metric definitions](prototypes/delivery-execution-reporting/UC19/S19-08-metric-definitions.png)

<a id="s19-08-cross-shift-retry"></a>

**S19-08-cross-shift-retry** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-08-cross-shift-retry&standalone=1)

![S19-08-cross-shift-retry — cross shift retry](prototypes/delivery-execution-reporting/UC19/S19-08-cross-shift-retry.png)

<a id="s19-08-zero-denominator"></a>

**S19-08-zero-denominator** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-08-zero-denominator&standalone=1)

![S19-08-zero-denominator — zero denominator](prototypes/delivery-execution-reporting/UC19/S19-08-zero-denominator.png)

<a id="s19-08-no-failures"></a>

**S19-08-no-failures** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-08-no-failures&standalone=1)

![S19-08-no-failures — no failures](prototypes/delivery-execution-reporting/UC19/S19-08-no-failures.png)

<a id="s19-08-missing-reasons"></a>

**S19-08-missing-reasons** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-08-missing-reasons&standalone=1)

![S19-08-missing-reasons — missing reasons](prototypes/delivery-execution-reporting/UC19/S19-08-missing-reasons.png)

<a id="s19-08-tied-reasons"></a>

**S19-08-tied-reasons** · [Open prototype state](prototypes/delivery-execution-reporting/index.html?screen=S19-08-tied-reasons&standalone=1)

![S19-08-tied-reasons — tied reasons](prototypes/delivery-execution-reporting/UC19/S19-08-tied-reasons.png)

## Decision Log
PA3 baseline attribution: Performed by: Codex (AI-assisted work for Trần Lê Hải). Reviewed by: Nguyễn Thành Trung and Group 09 (21 November 2026). Edited by: Codex. PA4 revision: performed by Codex (AI-assisted for Yelgsef); reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

The entries below record PA3 design decisions reviewed by Nguyễn Thành Trung and Group 09 on 21 November 2026. This PA4 revision records how current source handles those rules. The requester confirmed Hải's approval of the documentation on 3 December 2026; this approval does not certify complete application QA or planned F08 implementation. Synthetic scenario examples are not production evidence.

| ID | Draft decision and rationale | Synthetic example | Affected flows / screens |
| --- | --- | --- | --- |
| P01 | One active attempt per order. Record Started and Arrived separately. Successful, Failed and Aborted describe attempts. Keep the order open on failure. This preserves history and prevents premature closure. | AT-201-01 is resumed rather than duplicated; a Failed attempt leaves DEMO-201 awaiting dispatcher action. | UC12 1–5, A2/A7; UC13 2, A4. S12-02, S12-06, S12-07, S13-02/09. |
| P02 | Use unreachable, refused, wrong/unlocatable address, unsafe access and Other. Require comment for Other and pre-arrival failure. Permit pre-arrival failure only for address or unsafe access. Preserve active state after form dismissal; explicit abort retains history. | Unsafe access can be saved with a comment and no Arrived event. Exit alone keeps Started/Arrived. | UC12 3F, A3/A6/A7. S12-02, S12-05/07. |
| P03 | One readable JPEG or PNG up to 5 MB. Preview, replace and retry. Require accepted photo and outcome before success confirmation. | A 1.4 MB synthetic photo is accepted; an oversized file leaves the attempt open. | UC12 3S, A4/A5. S12-04/09. |
| P04 | Recover lost acknowledgement distinctly from unsent work. Retries converge on one result; revalidate against assignment and concurrent decisions. | If Start was accepted before removal, return an active-attempt lock. If removal happened first, reject the stale Start. | UC12 A1/A2/A9/A10 and UC13 A7/A8. S12-08/10, S13-09/10. |
| P05 | At most three distinct Failed attempts, excluding Aborted, active and duplicates. A dispatcher may close earlier with reason; at the limit explicit closure is still needed. Keep order identity across re-dispatch. | Three failures disable Re-dispatch while keeping the Order open pending the terminal confirmation. | UC13 4R/4T, A4/A5. S13-03/05/09. |
| P06 | Scope order cohorts by first valid Start; scope final attempts by executing rider and outcome time. Use a half-open hub-local window and explicit data quality rules. | One delivery across two Order IDs and three final attempts yields 50% order success and 33.3% attempt success. | UC19 1–3 and A3–A9. S19-01/02/05/06/08. |

**Current source behavior:** F02 edit and cancellation require `NEW`, a matching version, and no attempt history; F03 admits re-dispatch only after the latest failed attempt is eligible, and the transaction preserves the Order ID and prior attempts. Per the requester-reported group decision on 3 December 2026, Vision Workflow 1 now permits the Dispatcher to resolve an eligible failed Order while the Rider continues other eligible stops; see UC13 and the [PA4 ledger](../../management/pa4/Changes.md). Hải's PA4 documentation review is approved, as confirmed by the requester on 3 December 2026.

## Verification and handoff
PA3 baseline attribution: Performed by: Codex (AI-assisted work for Trần Lê Hải). Reviewed by: Nguyễn Thành Trung and Group 09 (21 November 2026). Edited by: Codex. PA4 revision: performed by Codex (AI-assisted for Yelgsef); reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

[PA3 synthetic metric prototype checks](prototypes/delivery-execution-reporting/README.md#verification) · [OpenSpec task status](../../../openspec/changes/archive/2026-11-21-booyah-14-delivery-execution-reporting/tasks.md)

| Jira criterion | Available evidence and limit |
| --- | --- |
| AC1 | Each of the four PA3 UCs specified actors, description, trigger, preconditions, main and alternate branches with resume/end points, postconditions and special requirements. PA3 review: Nguyễn Thành Trung and Group 09, 21 November 2026. PA4 review: Trần Lê Hải approved (requester-confirmed on 3 December 2026). |
| AC2 | Each PA3 step/branch pointed to a named screen variant and 77/77 PNGs were embedded in the baseline. These are prototype/design artifacts, not claims that current UI renders every screen. PA4 review: Trần Lê Hải approved (requester-confirmed on 3 December 2026). |
| AC3 | UC12 steps 4–5 and UC13 alternatives keep failed attempts separate from Order closure. Successful orders bypass resolution and the rider has an explicit continuation or end. |
| AC4 | UC19 defines proposed units, formulas and event inclusion. A standalone prototype reads synthetic events; independent arithmetic checks validate those examples only. The current application has no F08 report route or query. |
| AC5 | PA3 design review/acceptance was recorded by Nguyễn Thành Trung and Group 09 on 21 November 2026. The requester confirmed on 3 December 2026 that Trần Lê Hải approved the PA4 review. |

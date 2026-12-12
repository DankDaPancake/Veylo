# PA5 Functional Test Cases · UC19

Performed by Codex for Thái Kiệt. Reviewer: pending (Lý Huỳnh Minh Đăng). Edited by Codex.

## Setup

Performed by Codex for Thái Kiệt. Reviewer: pending. Edited by Codex.

Use an isolated PA5 candidate with a synthetic Dispatcher, two Riders in the same hub, an active Dispatcher from another hub and a PA4-derived cross-shift retry. The canonical synthetic example has a 20-minute failure on 21 December and a 10-minute success on 22 December. Use the local reporting date at UTC+07:00. The automated DB test maps the same timing pattern to past dates so it can exercise the historical path. Record the commit, environment, actual result, tester, date, Pass/Fail and bug ID in the shared test execution log.

## Cases

Performed by Codex for Thái Kiệt. Reviewer: pending. Edited by Codex.

| ID | Test case name | Fixture or precondition | Steps | Expected result |
| --- | --- | --- | --- | --- |
| UC19-01 | Summarize an Order with two Attempts | Same-hub Dispatcher and the retry example | Open Delivery monitoring, follow Reports, set 21–22 December and apply. | The scope shows both local dates. One order is delivered and one of two final attempts succeeds. Order success is 100%, attempt success is 50% and average duration is 15 minutes. |
| UC19-02 | Evaluate before the successful retry | Same order across the two dates | Use 21 December only. | One order remains open at that cutoff. One attempt failed and the average is 20 minutes. |
| UC19-03 | Filter to the first shift and Rider | The retry example | Apply the first shift and its Rider over both days. | The Order is delivered in the first-start cohort. Only the failed attempt is credited to that executing scope. |
| UC19-04 | Filter to the retry shift and Rider | The retry example | Apply the retry shift and its Rider over both days. | There are zero first-start Orders. There is one successful attempt with a 10-minute average. |
| UC19-05 | Exclude terminal closure at the closing midnight | A terminal-close decision at 00:00 local time on the second day | Run the first day alone, then run both days. | The Order remains open on the first report and counts as terminal failure in the second. |
| UC19-06 | Report incomplete and aborted Attempts | Active, aborted and failed attempts with a missing finish | Select a window covering the Starts. | Active and aborted appear separately. A final attempt without a usable finish is flagged in the summary and its Rider row. It is excluded from the final outcome window. A zero final denominator is shown as a dash. |
| UC19-07 | Exclude reversed duration samples | A successful or failed outcome with reversed timestamps | Apply the day of the finish. | The outcome enters the rate. Its duration is excluded and the invalid sample count increases. A known delivery completes its existing Order cohort by cutoff. |
| UC19-08 | Show tied and missing failure causes | Tied coded failures plus one uncoded failure | Review the failure-cause section. | Both tied reasons appear with equal counts. The missing reason count appears separately. |
| UC19-09 | Mark insufficient historical workload evidence | A historical shift with an unworked stop of unknown assignment time and a pre-Start withdrawal | Apply an overlapping past window. | The verified worked count remains visible. The withdrawal is excluded. The affected assigned denominator and progress rate are unavailable. |
| UC19-10 | Show an empty result | A date range with no shifts or attempt activity | Apply valid dates with no data. | The empty state is visible. Counts show zero and unavailable rates and duration show dashes. |
| UC19-11 | Correct invalid calendar filters | Inverted dates, a missing date or an invalid calendar date | Submit through the form or open the invalid query. | The date error is visible, inputs can be corrected and results are withheld. |
| UC19-12 | Deny unauthorized reports | Rider, Administrator, an expired session or an inactive Dispatcher | Open the report directly. | A missing session redirects to sign-in. The other accounts receive an access-denied response without report data. |
| UC19-13 | Deny filters from another hub | A valid Dispatcher and another hub's synthetic shift and Rider IDs | Open the report with each foreign filter. | Access is denied and the other hub's names and activity remain private. |
| UC19-14 | Recover a stalled report with the same filters | Running isolated app with a report read that cannot complete | Hold a database lock on the reporting source and apply the filters. Release the lock and click Retry. Repeat and use Apply filters. | The form preserves the dates, shift and Rider after failure. Either action reloads the same scope after recovery. |
| UC19-15 | Reconcile counts across 1,000 Orders | 1,000 Orders including 100 retries across two shifts | Apply the dates and repeat the report. | 1,000 Orders, 600 delivered, 400 open, 600 successful attempts and 500 failed attempts. Successful and failed attempts total 1,100. |
| UC19-16 | Reconstruct workload from redispatch | A same-hub redispatch assigns one stop before cutoff. Another Order is created at the closing local midnight. | Filter the old day to the destination shift before either stop has an attempt. | Expected workload is one assigned and zero worked. The late Order is excluded and the rate is 0%. |
| UC19-17 | Count a recorded closure with no Attempt finish | An Order starts before cutoff, has a failed Attempt without a finish, and has a recorded terminal closure before cutoff. | Open the report for the Order's first Start date. | Count one terminal Order. Flag the missing finish and keep it outside the final Attempt count and duration sample. |
| UC19-18 | Omit a Rider with no counted activity | A reversed Attempt has a Start in the window and finish before it. No shift overlaps the report window. | Apply the range and check the Rider section. | The report shows the empty state and omits the Rider with no counted activity. |

## Execution record

Performed by Codex for Thái Kiệt. Reviewer: pending. Edited by Codex.

Kiệt contributes the UC19 cases to BOOYAH-52. Hải reviews and consolidates them there, then executes the cases and records the results under BOOYAH-53.

For BOOYAH-52 consolidation, copy the case ID, name, preconditions, steps and expected result into the course test-case template. Enter the observed result, tester, date and status in the execution record. Export the consolidated Markdown and PDF with the BOOYAH-56 and BOOYAH-57 deliverables.

The [standalone verification](PA5-F08-verification.md) records the separate unit, PostgreSQL, browser and timing checks available on the F08 implementation.

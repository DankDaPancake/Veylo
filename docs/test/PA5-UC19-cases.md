# PA5 Functional Test Cases · UC19

Performed by Codex for Thái Kiệt. Reviewer: pending (Lý Huỳnh Minh Đăng). Edited by Codex.

## Setup

Performed by Codex for Thái Kiệt. Reviewer: pending. Edited by Codex.

Use an isolated PA5 candidate with a synthetic Dispatcher, two Riders in the same hub, an active Dispatcher from another hub and a PA4-derived cross-shift retry. The canonical synthetic example has a 20-minute failure on 21 December and a 10-minute success on 22 December. Use the local reporting date at UTC+07:00. The automated DB test maps the same timing pattern to past dates so it can exercise the historical path. Record the commit, environment, actual result, tester, date, Pass/Fail and bug ID in the shared test execution log.

## Cases

Performed by Codex for Thái Kiệt. Reviewer: pending. Edited by Codex.

| ID | Fixture or precondition | Steps | Expected result |
| --- | --- | --- | --- |
| UC19-01 | Same-hub Dispatcher and the retry example | Open Delivery monitoring, follow Reports, set 21–22 December and apply. | The scope shows both local dates. One order is delivered and one of two final attempts succeeds. Order success is 100%, attempt success is 50% and average duration is 15 minutes. |
| UC19-02 | Same order across the two dates | Use 21 December only. | One order remains open at that cutoff. One attempt failed and the average is 20 minutes. |
| UC19-03 | The retry example | Apply the first shift and its Rider over both days. | The Order is delivered in the first-start cohort. Only the failed attempt is credited to that executing scope. |
| UC19-04 | The retry example | Apply the retry shift and its Rider over both days. | There are zero first-start Orders. There is one successful attempt with a 10-minute average. |
| UC19-05 | A terminal-close decision at 00:00 local time on the second day | Run the first day alone, then run both days. | The Order remains open on the first report and counts as terminal failure in the second. |
| UC19-06 | Active, aborted and failed attempts with a missing finish | Select a window covering the Starts. | Active and aborted appear separately. A final attempt without a usable finish is flagged and excluded from the outcome window. A zero final denominator is shown as a dash. |
| UC19-07 | A successful or failed outcome with reversed timestamps | Apply the day of the finish. | The outcome enters the rate. Its duration is excluded and the invalid sample count increases. A known delivery completes its existing Order cohort by cutoff. |
| UC19-08 | Tied coded failures plus one uncoded failure | Review the failure-cause section. | Both tied reasons appear with equal counts. The missing reason count appears separately. |
| UC19-09 | A historical shift with an unworked stop of unknown assignment time and a pre-Start withdrawal | Apply an overlapping past window. | The verified worked count remains visible. The withdrawal is excluded. The affected assigned denominator and progress rate are unavailable. |
| UC19-10 | A date range with no shifts or attempt activity | Apply valid dates with no data. | The empty state is visible. Counts show zero and unavailable rates and duration show dashes. |
| UC19-11 | Inverted dates, a missing date or an invalid calendar date | Submit through the form or open the invalid query. | The date error is visible, inputs can be corrected and results are withheld. |
| UC19-12 | Rider, Administrator, an expired session or an inactive Dispatcher | Open the report directly. | A missing session redirects to sign-in. The other accounts receive an access-denied response without report data. |
| UC19-13 | A valid Dispatcher and another hub's synthetic shift and Rider IDs | Open the report with each foreign filter. | Access is denied and the other hub's names and activity remain private. |
| UC19-14 | Running isolated app with a report read that cannot complete | Hold a database lock on the reporting source and apply the filters. Release the lock and retry. | The page shows a retryable load failure, preserves the submitted filter query and loads the same scope after recovery. |
| UC19-15 | 1,000 Orders including 100 retries across two shifts | Apply the dates and repeat the report. | 1,000 Orders, 600 delivered, 400 open, 600 successful attempts and 500 failed attempts. Successful and failed attempts total 1,100. |
| UC19-16 | A same-hub redispatch assigns one stop before cutoff. Another Order is created at the closing local midnight. | Filter the old day to the destination shift before either stop has an attempt. | Expected workload is one assigned and zero worked. The late Order is excluded and the rate is 0%. |
| UC19-17 | An Order starts before cutoff, has a failed Attempt without a finish, and has a recorded terminal closure before cutoff. | Open the report for the Order's first Start date. | Count one terminal Order. Flag the missing finish and keep it outside the final Attempt count and duration sample. |

## Execution record

Performed by Codex for Thái Kiệt. Reviewer: pending. Edited by Codex.

Hải records the integrated results under BOOYAH-53. The [standalone verification](PA5-F08-verification.md) records the separate unit, PostgreSQL, browser and timing checks available on the F08 implementation.
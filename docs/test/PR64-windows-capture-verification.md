# PR #64 Targeted Windows Verification — F07 Capture Permissions (Issue #55)
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted via GitHub Actions). Reviewed by: pending (Phạm Công Khánh). Edited by: Trần Lê Hải (AI-assisted).

## 1. Scope and QA Boundary
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted via GitHub Actions). Reviewed by: pending (Phạm Công Khánh). Edited by: Trần Lê Hải (AI-assisted).

This document records **targeted cross-platform PR verification** on native Windows NTFS for [PR #64](https://github.com/DankDaPancake/Veylo/pull/64) (`fix(BOOYAH-50): verify private F07 captures with platform-specific permissions`; unmerged at verification time, subsequently merged into `dev` at `585d9f5`) as a follow-up to [BOOYAH-52](TestPlan.md) and [GitHub Issue #55](https://github.com/DankDaPancake/Veylo/issues/55).

- **Scope Boundary:** This run verified only the targeted F07 capture test (`tests/note-normalization-capture.test.mjs`) against PR #64 commit `cfc9d5392795429ba8bba9b143183019498b19cd` using synthetic loopback responses and without secrets, API keys, live AI inference, databases, or full-suite execution.
- **Distinction from `BOOYAH-53`:** Targeted PR verification evaluates whether `@Yelgsef`'s PR #64 Windows ACL fix resolves the cross-platform `0o600` vs. `0o666` failure reported in Issue `#55`. It is **not** formal `BOOYAH-53` QA acceptance, which remains pending release-candidate verification (PR #64 was unmerged at verification time and subsequently merged into `dev` at `585d9f5`). Official `BOOYAH-53` execution fields in [TestCases.xlsx](TestCases.xlsx) and [TestCases.md](TestCases.md) remain blank.

## 2. Traceability and Environment Metadata
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted via GitHub Actions). Reviewed by: pending (Phạm Công Khánh). Edited by: Trần Lê Hải (AI-assisted).

| Metadata Field | Recorded Value |
| :--- | :--- |
| **Related Pull Request** | [PR #64](https://github.com/DankDaPancake/Veylo/pull/64) (`fix/booyah-50-windows-capture` -> `dev`, `OPEN` at verification time; subsequently merged into `dev` at `585d9f5`) |
| **Related GitHub Issue / Jira** | [Issue #55](https://github.com/DankDaPancake/Veylo/issues/55) · `BOOYAH-50` · `BOOYAH-52` |
| **Tested PR #64 Commit SHA** | `cfc9d5392795429ba8bba9b143183019498b19cd` (`cfc9d53 fix(BOOYAH-50): verify private capture permissions on POSIX and Windows`) |
| **Temporary Workflow Commit SHA** | `8332186f369b9ac3d6826b9422fea71453addd9c` on `refs/heads/test/booyah-52-pa5-functional-cases` (workflow removed afterward so no `.github/` diff enters PR diff vs. `dev`) |
| **Execution Date / Window** | `2026-12-15T15:37:12Z` to `2026-12-15T15:38:28Z` UTC (`2026-12-15 22:37–22:38 ICT`, `+07:00`) |
| **Tester & AI Attribution** | `Trần Lê Hải` (`@thepenguinguy123`), triggered and captured with Antigravity AI assistance via GitHub Actions |
| **GitHub Actions Run URL** | [`https://github.com/DankDaPancake/Veylo/actions/runs/49578270525`](https://github.com/DankDaPancake/Veylo/actions/runs/49578270525) (Job [`152662243943`](https://github.com/DankDaPancake/Veylo/actions/runs/49578270525/job/152662243943)) |
| **Runner & Operating System** | GitHub-hosted `windows-latest` (`windows-2025-vs2026`, image `20261207.335.1`) · `Microsoft Windows Server 2025 Datacenter` (`10.0.26100`, Build `26100`) |
| **Shell** | Windows PowerShell `Desktop 5.1.26100.33822` (`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.EXE`) |
| **Temp Directory & Filesystem** | `C:\Users\runneradmin\AppData\Local\Temp\` on drive `C:` (`FileSystem=NTFS`, `FileSystemType=NTFS`) |
| **Runtime & Package Versions** | `Node.js v24.20.0` (from `src/.nvmrc`), `npm 11.19.0` (`npm ci` installed `564` packages in `src`) |
| **Verification Command** | `cd src` then `node --test tests/note-normalization-capture.test.mjs` |
| **Overall Targeted Outcome** | **Pass (`3/3` passed, `0` failed, `0` skipped, `2120.3997 ms`)** |

## 3. Expected vs. Actual Results
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted via GitHub Actions). Reviewed by: pending (Phạm Công Khánh). Edited by: Trần Lê Hải (AI-assisted).

- **Expected Result:** On native Windows NTFS under Windows PowerShell, `createCaptureDirectory()` creates a protected temporary directory restricted via Windows `DirectorySecurity` DACL (`AreAccessRulesProtected = true`, single `Allow` `FullControl` `ContainerInherit, ObjectInherit` rule for the current user SID), reads back the directory ACL before writing payloads, and writes `request.json` and `response.json` inheriting only that current-user `Allow` rule. All 3 tests in `tests/note-normalization-capture.test.mjs` pass without weakening POSIX `0o700`/`0o600` assertions or requiring API keys.
- **Actual Result:** Checked out exact commit `cfc9d5392795429ba8bba9b143183019498b19cd` on `Microsoft Windows Server 2025 Datacenter` (`NTFS`, `Node.js v24.20.0`, Windows PowerShell `5.1.26100.33822`). Every step succeeded (`tests 3`, `pass 3`, `fail 0`, `cancelled 0`, `skipped 0`, `todo 0`, `duration_ms 2120.3997`). No workaround or assertion relaxation was applied.

| # | Test Name (`src/tests/note-normalization-capture.test.mjs`) | Windows Outcome | Duration | Verified Behavior |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `capture preserves the exact response consumed by the adapter with one provider call` | **Pass** | `1588.8893 ms` | Creates ACL-protected temp directory via PowerShell (`createCaptureDirectory()`), captures single synthetic request/response, reads back inherited NTFS DACL rules on both `001.request.json` and `001.response.json` verifying single inherited `Allow` rule matching current user SID. |
| 2 | `malformed and error bodies are preserved without repairing the provider output` | **Pass** | `235.6761 ms` | Preserves HTTP `429` `invalid-json` payload verbatim inside ACL-protected temp capture directory. |
| 3 | `body overflow is bounded and a failed connection retains its issued request` | **Pass** | `230.6396 ms` | Enforces `CAPTURE_BODY_LIMIT` on oversized payloads and retains issued request payload when network transport rejects. |

## 4. Sanitized GitHub Actions Execution Excerpt
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted via GitHub Actions). Reviewed by: pending (Phạm Công Khánh). Edited by: Trần Lê Hải (AI-assisted).

```text
Workflow trigger commit SHA: 8332186f369b9ac3d6826b9422fea71453addd9c
Workflow trigger ref: refs/heads/test/booyah-52-pa5-functional-cases
Checked-out PR #64 commit SHA: cfc9d5392795429ba8bba9b143183019498b19cd
cfc9d53 fix(BOOYAH-50): verify private capture permissions on POSIX and Windows
OS Caption: Microsoft Windows Server 2025 Datacenter
OS Version: 10.0.26100
OS BuildNumber: 26100
PowerShell: Desktop 5.1.26100.33822
Temp Path: C:\Users\runneradmin\AppData\Local\Temp\
Temp Volume: C: FileSystem=NTFS FileSystemType=NTFS
Node version: v24.20.0
npm version: 11.19.0

> cd src
> node --test tests/note-normalization-capture.test.mjs
✔ capture preserves the exact response consumed by the adapter with one provider call (1588.8893ms)
✔ malformed and error bodies are preserved without repairing the provider output (235.6761ms)
✔ body overflow is bounded and a failed connection retains its issued request (230.6396ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2120.3997
```

## 5. Cross-Platform Evidence Summary and Remaining Gaps
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted via GitHub Actions). Reviewed by: pending (Phạm Công Khánh). Edited by: Trần Lê Hải (AI-assisted).

- **Existing Linux Evidence (Issue #55 & PR #64):**
  - `@Cee-Ka` confirmed in [Issue #55 comment `IC_kwDOVUtYec8AAAABzRRknw`](https://github.com/DankDaPancake/Veylo/issues/55#issuecomment-7735633055) that all PR #47 (`d740ea5`–`12feaa9`) verification runs executed on `Linux 7.0.0-48-generic x86_64 GNU/Linux` (Node `v24.21.0`), with zero Windows runs.
  - `@Yelgsef` confirmed in [PR #64](https://github.com/DankDaPancake/Veylo/pull/64) and [Issue #55 comment `IC_kwDOVUtYec8AAAABzS1Ceg`](https://github.com/DankDaPancake/Veylo/issues/55#issuecomment-7737262714) that Linux verification at `cfc9d5392795429ba8bba9b143183019498b19cd` on Node `v24.22.2` passed `3/3` capture tests, `217/217` tests (including `RUN_NOTE_TIMEOUT_PROBE=1`), `npm run lint`, `npm run typecheck`, and `npm run build`.
- **Combined Cross-Platform Conclusion for PR #64:** Both halves of cross-platform capture-permission verification (`0o700`/`0o600` on POSIX and current-user protected NTFS DACL on Windows via PowerShell) are now verified on PR #64 commit `cfc9d5392795429ba8bba9b143183019498b19cd` without weakening POSIX security checks.
- **Remaining Limitations and Deferred Work:**
  1. PR #64 (`cfc9d5392795429ba8bba9b143183019498b19cd`) was `OPEN` and unmerged into `dev` at verification time (subsequently merged into `dev` at `585d9f5`); formal QA rerun on the combined `dev` release candidate belongs to `BOOYAH-53`.
  2. This Windows run verified `tests/note-normalization-capture.test.mjs` (`REG-F07-01` capture-permission scope) using synthetic loopback inputs, not live OpenRouter evaluation on Windows or the full `npm test` suite on Windows.
  3. On Windows, private capture protection assumes `powershell.exe` availability and an ACL-capable temp volume such as `NTFS` (fail-closed behavior is documented in `src/README.md`).

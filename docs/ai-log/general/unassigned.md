# General AI Usage Log — Unassigned

## 2026-11-20 — Inspect repository branches

- Request: “hiện tại trong repo đang có những nhánh nào”.
- Tool: Codex (GPT-6); requesting member handle unavailable.
- Purpose/work: read Git status and list local branches and cached remote-tracking branches; read documentation and AI-log indexes.
- Checks: `git status --short`, `git branch -a`, and repository instruction-file search completed successfully. No fetch or live remote verification was performed.
- Files affected by this task: this log and `docs/ai-log/README.md`. Existing working-tree changes were preserved.
- Limitations: remote-tracking refs may be stale; no human validation or publishing performed.

## 2026-11-20 — BOOYAH-15 log relocation

The checkout and branch-coverage entries for BOOYAH-15 were moved unchanged to [Yelgsef's PA3 log](../PA3/Yelgsef.md) at the requesting member's explicit instruction. The general branch-listing entry remains here.

## 2026-12-02 — Verify GitHub CLI and Jira MCP connectivity

- Task owner: Unassigned (requesting member's GitHub handle not explicitly stated in the prompt; local `gh auth status` reported active account `thepenguinguy123`, not assumed as contributor log identity without confirmation).
- AI tool/model (or unavailable): Antigravity (Gemini 4 Neon).
- Request/prompt reference and purpose: User asked in Vietnamese to verify whether GitHub CLI (`gh`) and Jira MCP are connected, authenticated, and usable ("Kiểm tra xem GitHub CLI (gh) và Jira MCP đã kết nối, xác thực thành công và có thể sử dụng được chưa.").
- AI-generated work / AI review: Executed read-only connectivity, authentication, and live query checks for `gh` and the `atlassian` Jira MCP server, then appended this mandatory AI usage log entry.
- Affected files: `docs/ai-log/general/unassigned.md` (already linked in `docs/ai-log/README.md`).
- Commands/checks and actual results:
  - `git status --short && git branch --show-current`: clean working tree on branch `docs/booyah-36-37-architecture`.
  - `gh --version && gh auth status` (sandboxed): `gh version 2.106.0 (2026-11-25)` found; auth check failed inside sandbox (exit code 1) because the sandbox isolates local keyring and network access.
  - `gh auth status` (outside sandbox): succeeded (exit code 0); logged in to `github.com` as `thepenguinguy123` (active account via keyring, `https` protocol, scopes `gist`, `read:org`, `repo`, `workflow`; token redacted).
  - `gh repo view --json nameWithOwner,defaultBranchRef,viewerPermission` (outside sandbox): succeeded (exit code 0); confirmed live access to `DankDaPancake/Veylo` (default branch `main`, `viewerPermission: WRITE`).
  - `atlassian` MCP `atlassianUserInfo`: succeeded; returned `accountId` `712020:8b0b1d39-833b-467d-8ae1-81af8bbc9ecf`.
  - `atlassian` MCP `getAccessibleAtlassianResources`: succeeded; connected to `https://thaikiet291006.atlassian.net` (`cloudId: bdd03229-36d9-4eab-9326-6a12033cb35f`), with `jira` access level reported as `read-only`.
  - `atlassian` MCP `searchJiraIssuesUsingJql` with unbounded `ORDER BY updated DESC`: reached Jira API and returned HTTP 400 requiring a bounded query.
  - `atlassian` MCP `searchJiraIssuesUsingJql` with `project = BOOYAH ORDER BY updated DESC` (`maxResults: 3`, `view: "compact"`): succeeded; returned live issues `BOOYAH-37`, `BOOYAH-36`, and `BOOYAH-34` from project `BOOYAH` (`[Intro2SE] Booyah`).
  - `git diff --check`: passed with exit code 0 and no whitespace issues.
- Human validation (pending unless performed): Pending.
- Requirements/database or other approvals (if applicable): Not applicable (read-only environment verification and mandatory AI log update).
- Outcome, limitations, and remaining work: Both GitHub CLI (`gh`) and Jira MCP are connected, authenticated, and usable. Limitations: `gh` requires non-sandboxed execution to reach the local keyring and GitHub API; Jira MCP access is reported as `read-only`, so write actions were not tested and may be unavailable under current MCP permissions. No code or Jira/GitHub state was modified; nothing was committed or pushed.

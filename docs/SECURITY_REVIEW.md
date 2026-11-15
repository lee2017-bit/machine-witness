# Security review (2026-11-15)

Method: Atlassian's Forge security review skill (FSRT plus OpenGrep with 44 Forge rules), followed by a manual trace of every entry point. Scanner output is in `security-audit-artifacts/` (not committed).

## Entry points and controls

| Entry point | Who can reach it | Controls |
|---|---|---|
| `ingest` web trigger | Anyone with the URL | HMAC-SHA256 over `timestamp.body`, 300 s window, constant-time compare; idempotent by event id; at most 100 events per request; static responses (no data returned) |
| `ops` web trigger | Anyone with the URL | Refuses everything unless the encrypted `NMR_OPS_SECRET` variable exists (development only; production has no variables); same HMAC scheme |
| `resolver` (project page, issue panel) | Licensed Jira users | Rejects non-licensed account types; destructive or configuration operations require project admin (`mypermissions`); data is only shown in the project it was set up in; `recordAction` only targets the work item the panel is on and requires `ADD_COMMENTS` |
| `portal-resolver` (JSM portal panel) | Anonymous, customers, unlicensed | Separate resolver with a single read: the floor plan, only for the enabled request type |
| `issue-created` trigger | Jira events | `ignoreSelf`; skips other projects before any REST call; only reads this app's issue property |
| Rovo actions / MCP tools | Licensed users with Rovo | Reads are site-level aggregates; `record-corrective-action` requires `ADD_COMMENTS` on the work item |
| Scheduled scan | Platform | No user input |

## Findings and fixes

| # | Finding | Status |
|---|---|---|
| 1 | Anonymous portal panel shared the main resolver, so anonymous users could call dashboard or scan resolvers | Fixed: separate `portal-resolver`; main resolver refuses non-licensed callers |
| 2 | FSRT: `actionRecordAction` reached an `asApp()` comment with only a view check | Fixed: `ADD_COMMENTS` permission check (resolver and Rovo action) |
| 3 | Migration state cached at module scope could skip schema creation for another installation served by the same warm runtime | Fixed: cached per installation id |
| 4 | Project page showed site-wide data in every project | Fixed: data only in the configured project |
| 5 | Unused `read:jira-user` scope | Removed |

Re-scan after fixes: FSRT 0 findings; OpenGrep 0 findings in app code (all 77 hits are in the skill's own rule fixtures under `.claude/`).

## Accepted risks

- Rovo read actions return site-level near-miss aggregates (zones, counts, hotspot work item keys) to any licensed user who can use the agent. They contain no personal data.
- Anyone who can edit an issue in the enabled service project could set the panel's property and add a report. This is the same trust level as filing a report.
- Worker notes are free text; the form asks people not to include names.

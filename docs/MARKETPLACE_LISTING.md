# Marketplace listing: Machine Witness

Copy for the Atlassian Marketplace listing of the **Marketplace app** (Forge app ID `0c80765f-e81c-4673-941e-bf4e06625c19`, branch `marketplace`).
Do **not** submit the judge app (`e49ff9dc-…`): an app submitted for listing can no longer be shared through its installation link, and the judges install through that link.

Limits below come from Atlassian's listing principles (checked 2026-11-24). Character counts include spaces.

## Basics

| Field | Value | Limit |
|---|---|---|
| App name | `Machine Witness` | 60 (15 used). No "Atlassian", "plugin", "beta", "add-on", "app"; must not start with a product name |
| Partner | Jaewon Lee | |
| Hosting | Cloud, Forge | |
| Products | Jira (Jira Service Management features optional) | |
| Pricing | Free | |
| Licence / EULA | Atlassian's standard customizable end user agreement, if the form offers it | |

**Tagline** (130 max, 111 used)

```
Turn robot and forklift close calls into Jira work items, find the hotspots, and prove whether each fix worked.
```

**Summary** (250 max, 244 used)

```
Machine Witness collects close calls from mobile robots, forklift proximity systems and anonymous worker reports, maps them on your floor plan, raises hotspots as Jira work items and checks every corrective action with a before/after rate test.
```

## Highlights (exactly three)

Images are in `docs/marketplace/`. Full screenshots are 1840 x 900, cropped versions 580 x 330.

### 1. See the close calls nobody reports

- **Title** (50 max, 34 used): `See the close calls nobody reports`
- **Summary** (220 max, 197 used):
  ```
  Machines already log protective stops and proximity alerts. A signed web trigger brings them into Jira next to anonymous worker reports, on a live floor plan with zone rates per 100 exposure hours.
  ```
- **Screenshot:** `highlight-1-radar.png` · **Cropped:** `highlight-1-radar-crop.png`
- **Caption** (220 max, 139 used):
  ```
  The Witness board in a Jira space: machine-logged vs person-reported close calls, the live sensor floor and witness log, and hotspot zones.
  ```
- **Additional screenshot:** `screenshot-worker-portal.png`
  ```
  Workers report from the Jira Service Management portal by tapping the floor plan. Zone QR links pre-fill the location; anonymous reports work.
  ```

### 2. Hotspots become Jira work items

- **Title** (50 max, 31 used): `Hotspots become Jira work items`
- **Summary** (220 max, 184 used):
  ```
  An hourly scan flags zones with 8+ close calls at twice the site median and raises a work item. Its evidence panel shows machine vs people counts, a 45-day trend and what workers said.
  ```
- **Screenshot:** `highlight-2-hotspot.png` · **Cropped:** `highlight-2-hotspot-crop.png`
- **Caption** (220 max, 102 used):
  ```
  A new hotspot work item (SAFE-3) and its evidence panel, where the team records the corrective action.
  ```

### 3. Know whether the fix worked

- **Title** (50 max, 27 used): `Know whether the fix worked`
- **Summary** (220 max, 206 used):
  ```
  Fourteen days after a corrective action, an exact rate test compares before and after. A real drop of 30% or more closes the work item with the numbers; otherwise it reopens and asks for a different action.
  ```
- **Screenshot:** `highlight-3-verify.png` · **Cropped:** `highlight-3-verify-crop.png`
- **Caption** (220 max, 129 used):
  ```
  Traffic lights at the receiving dock: rate down 89% (p<0.001), work item closed. Repainted crossing: down 23% (p=0.34), reopened.
  ```

## More details (plain text, 964 characters; kept under the older 1000-character limit)

```
Near misses are the earliest warning a safety team gets, and most are never reported. Machine Witness brings the close calls your machines already detect into Jira, where work is assigned and tracked.

- Machine feeds: a signed web trigger accepts events from AMR fleet managers, forklift proximity tags and robot bridges.
- Worker reports: a portal form with a tap-to-locate floor plan, open to anonymous users. A report that matches a machine event at the same spot is linked to it.
- Hotspots: exposure-adjusted zone rates and automatic hotspot work items with the evidence.
- Verification: an exact before/after rate test, measured on 300,000 simulated fixes.
- Rovo: a Safety Brief agent, read-only MCP tools, and a Teamwork Graph connector for Rovo Search.
- Runs on Atlassian: no external servers.

Try it: Setup > Install demo site loads a fictional plant with 45 days of data.
Machine Witness never controls machines and is not a functional safety system.
```

## Banner, logo, categories, keywords

- **Logo:** `logo-144.png` (144 x 144, rounded chiclet). `logo-512.png` if a larger size is requested.
- **Banner:** `banner-1120x548.png` (app name, partner name and a one-line description).
- **Categories** (pick the closest ones the form offers): Reports, Integrations, IT & helpdesk / service management.
- **Keywords** (if the form has a keyword field; otherwise they already appear in the name, tagline and summary): near miss, close call, safety, EHS, forklift, AMR, mobile robot, warehouse, manufacturing, hotspot, corrective action, toolbox talk.

## Links

| Field | URL |
|---|---|
| Documentation | https://github.com/lee2017-bit/near-miss-radar-docs/blob/main/SETUP.md |
| Privacy policy | https://github.com/lee2017-bit/near-miss-radar-docs/blob/main/PRIVACY.md |
| Support / issue tracker | https://github.com/lee2017-bit/near-miss-radar-docs/issues |
| Support email | jaewon.lee2027@gmail.com |
| Source / app website (optional) | https://github.com/lee2017-bit/near-miss-radar-docs |

## Privacy & Security tab

Answers for a Forge app that qualifies for **Runs on Atlassian**. Question wording in the form may differ; the facts are below.

| Topic | Answer |
|---|---|
| Where is end-user data stored? | Only in Atlassian-hosted Forge storage: Forge SQL (close-call events, hotspots) and the Forge key-value store (settings, signing secret as a Forge secret). |
| Data egress / external hosts | None. The manifest declares no external fetch or remote backends. |
| Teamwork Graph | Off until an admin connects the connector. Then one close-call log per zone (counts, event types, equipment IDs, times, matches, hotspot work items; never person-report notes) goes to Atlassian Teamwork Graph, visible to everyone on the site, removed on disconnect. |
| Third parties / sub-processors | None besides Atlassian. |
| Personal data | The app does not store Atlassian account IDs, names, email addresses, images or location of people. Worker reports carry a zone, a position on the floor plan, a severity and an optional short note; the form asks people not to include names. Device IDs are equipment IDs such as `AMR-01`. |
| Data residency | Forge SQL and the key-value store are Forge hosted storage, which Atlassian lists as data residency enabled. No remote storage. |
| Encryption | Handled by the Forge platform in transit and at rest. |
| Logging | Production logs contain counts, zone IDs and work item keys, never note text. |
| Retention and deletion | Data stays until an admin reinstalls the demo (which replaces it) or uninstalls the app, then Forge storage is deleted under Atlassian's hosted storage lifecycle. |
| Authentication for inbound data | Web trigger requests must carry an HMAC-SHA256 signature made with the site's secret and a timestamp within 5 minutes; responses are static and never echo data. |
| Anonymous access | Only the portal floor-plan panel is open to unlicensed and anonymous users, through a separate resolver that can read the floor plan and nothing else. |
| Security contact | GitHub issues on the docs repository; email above for private reports. No bug bounty. |

### Scope justifications

| Scope | Why |
|---|---|
| `read:jira-work` | Read the configured project, issue types, the hotspot work item and its issue property, and check the user's permissions before recording an action. |
| `write:jira-work` | Create hotspot work items, add evidence and verdict comments, add labels, transition work items when a fix is verified or fails. |
| `storage:app` | Forge SQL and key-value storage for events, hotspots and settings. |
| `read:servicedesk-request` | Read the near-miss location that the portal panel stores on a new request. |
| `read:requesttype:jira-service-management` | List service projects and request types so an admin can pick where workers report. |
| `write:requesttype:jira-service-management` | Create the "Report a near miss" request type when the admin asks for it. |
| `read:object:jira`, `write:object:jira`, `delete:object:jira` | Teamwork Graph connector: write and replace the per-zone close-call logs after an admin connects it. |

Modules that need no extra scope: `jira:projectPage`, `jira:issueContext`, `jiraServiceManagement:portalRequestCreatePropertyPanel`, `trigger` (issue created), `webtrigger` (static responses), `scheduledTrigger`, `sql`, `rovo:agent`, `action`, `rovo:mcp`. `graph:connector` uses the three object scopes above.

## Release notes for the first version

- **Release summary** (80 max, 70 used): `First release: radar, hotspots, fix verification, portal reports, Rovo`
- **Release notes:** `First public release of Machine Witness for Jira Cloud.`

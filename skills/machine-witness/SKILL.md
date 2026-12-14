---
name: machine-witness
description: Use the Machine Witness MCP tools to brief a site on close calls between people, forklifts and mobile robots, find under-reported zones, and check whether corrective actions worked. Use for toolbox talks, safety walk prep, EHS weekly reviews and "did the fix work?" questions.
license: Apache-2.0
---

# Machine Witness

Machine Witness is an Atlassian Forge app. It collects close calls that machines log automatically (AMR protective stops, forklift proximity alerts) and that people report, flags hotspot zones as Jira work items, and verifies each corrective action by comparing close-call rates before and after it.

Connect to the app's own Atlassian MCP endpoint, `https://mcp.atlassian.com/forge/e49ff9dc-a7eb-470d-9114-aaf14692d3d1` (the app's `rovo:mcp` module, server name "Machine Witness"). Sign in on the OAuth screen and pick the site where the app is installed; an org admin must first turn on the app's tools (see SETUP.md). The tools are not listed on the general Atlassian MCP connection.

## Tools

| Tool | Use it for |
| --- | --- |
| `get-safety-brief` | First call for any brief: top zones by rate per 100 exposure hours, machine-logged vs people-reported counts, how many person reports match a machine event, hotspots and verdicts |
| `get-zone-history` | One zone (`zone`: id like `B7` or part of the name; `days`: 1-60), including recent worker notes and whether each matches a machine event |
| `list-hotspots` | Every hotspot work item with status, action and verdict |
| `check-action-effectiveness` | Before/after rate test for one work item (`workItem`: e.g. `SAFE-3`) |
| `get-fix-record` | Fixes on this site with a final verdict: what measurably cut close calls and what did not, with the change and p-value (`zone` optional: flags fixes from the same kind of zone) |

## Playbooks

**Toolbox talk (2 minutes, under 200 words)**
1. Call `get-safety-brief`.
2. Lead with the zone that has the highest rate and the biggest gap between machine-logged and people-reported close calls; say both numbers.
3. One line on what changed: verdicts that became `effective` or `not_effective`.
4. End with one question for the crew and the work items to follow up.

**Did the fix work?**
1. `list-hotspots`, then `check-action-effectiveness` for each work item with an action.
2. Report the verdict word exactly (`effective`, `not_effective`, `monitoring`, `insufficient_data`) with before/after rates and the p-value. Do not round `insufficient_data` up to a conclusion. `not_effective` means "no measurable drop", not proof that the fix does nothing. A `monitoring` result after day 14 means the check was extended to day 28 because the drop looked promising.

**What fix should we try?**
1. `get-fix-record` with the zone.
2. Lead with fixes that measurably worked on this site (where, by how much, p-value); then name the ones that did not. A fix that worked in another zone is a candidate, not a guarantee. If the list is empty, say nothing has been measured yet.

**Two witnesses**
A person's report that matches a machine event at the same spot shortly before it means both sources saw the same hazard. Mention the match count when the tools return it; an unmatched report is just as valid (many hazards involve no machine).

## Rules

- Quote only numbers the tools returned. Never invent zones, people or incidents.
- Never call a zone "safe". This is observation analytics, not a safety function.
- Never identify or blame individuals; reports may be anonymous.
- For injuries or immediate danger, point to the site's emergency procedure.

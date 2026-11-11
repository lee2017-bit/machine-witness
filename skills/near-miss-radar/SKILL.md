---
name: near-miss-radar
description: Use the Near-Miss Radar MCP tools to brief a site on close calls between people, forklifts and mobile robots, find under-reported zones, and check whether corrective actions worked. Use for toolbox talks, safety walk prep, EHS weekly reviews and "did the fix work?" questions.
license: Apache-2.0
---

# Near-Miss Radar

Near-Miss Radar is an Atlassian Forge app. It collects close calls that machines log automatically (AMR protective stops, forklift proximity alerts) and that people report, flags hotspot zones as Jira work items, and verifies each corrective action by comparing close-call rates before and after it.

Connect its tools through the Atlassian MCP server (the app's `rovo:mcp` module, server name "Near-Miss Radar").

## Tools

| Tool | Use it for |
| --- | --- |
| `get-safety-brief` | First call for any brief: top zones by rate per 100 exposure hours, machine-logged vs people-reported counts, hotspots and verdicts |
| `get-zone-history` | One zone (`zone`: id like `B7` or part of the name; `days`: 1-60) |
| `list-hotspots` | Every hotspot work item with status, action and verdict |
| `check-action-effectiveness` | Before/after rate test for one work item (`workItem`: e.g. `SAFE-3`) |

## Playbooks

**Toolbox talk (2 minutes, under 200 words)**
1. Call `get-safety-brief`.
2. Lead with the zone that has the highest rate and the biggest gap between machine-logged and people-reported close calls; say both numbers.
3. One line on what changed: verdicts that became `effective` or `not_effective`.
4. End with one question for the crew and the work items to follow up.

**Did the fix work?**
1. `list-hotspots`, then `check-action-effectiveness` for each work item with an action.
2. Report the verdict word exactly (`effective`, `not_effective`, `monitoring`, `insufficient_data`) with before/after rates and the p-value. Do not round `insufficient_data` up to a conclusion.

## Rules

- Quote only numbers the tools returned. Never invent zones, people or incidents.
- Never call a zone "safe". This is observation analytics, not a safety function.
- Never identify or blame individuals; reports may be anonymous.
- For injuries or immediate danger, point to the site's emergency procedure.

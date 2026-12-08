# Machine Witness

> Working title: "Near-Miss Radar". Renamed to Machine Witness on 2026-12-08 because another Codegeist 2026 entry uses that name; repository names keep the working title.

**Robots and forklifts already see the close calls nobody reports. Machine Witness puts them in Jira, finds the hotspots, and proves whether the fix worked.**

Atlassian Forge app for Jira · Codegeist 2026 · Apps for Specialized Industries (manufacturing and warehouse EHS)

- Demo video: https://youtu.be/JcCT47esGxo
- Setup for judges: [docs/JUDGE_SETUP.md](docs/JUDGE_SETUP.md)
- Public docs, privacy policy and support: https://github.com/lee2017-bit/near-miss-radar-docs
- Sources for every number in the submission: [docs/SOURCES.md](docs/SOURCES.md)

## The problem

Where people, forklifts and mobile robots share aisles, most close calls are never reported. Walking away is easier than filling in a form. But the machines already notice them: an AMR's safety scanner triggers a protective stop, and a forklift proximity tag beeps. Those logs sit in vendor consoles and get overwritten. Even when a hotspot is fixed (a mirror, a painted crossing, a traffic light), nobody checks whether the close calls actually went down.

## What it does

1. **Collects close calls from machines and people.** A signed web trigger accepts events from AMR fleet managers, forklift proximity systems and robot bridges, using a vendor-neutral schema and two adapters. Workers without a Jira licence report on the Jira Service Management portal: a "Report a near miss" request type shows a tap-to-locate floor plan (anonymous access supported), and zone poster links pre-fill the location.
2. **Links the two witnesses.** A person's report that lands where a machine logged a close call shortly before (within 6 m, up to 2 hours earlier) is linked to that machine event.
3. **Shows the witness gap.** The Witness board leads with machine-logged vs person-reported close calls, then the live sensor floor with the witness log, and each zone's machine vs people counts ("B7: machines 15, people 1").
4. **Raises hotspots as Jira work items.** An hourly scan flags zones with 8+ close calls at 2x the site median and creates a work item with the evidence.
5. **Verifies the fix.** Record the corrective action on the work item. The app compares the before and after rates with an exact Poisson rate test, then closes the work item if the fix worked, extends a promising check to day 28, or reopens it with "no measurable drop", with the numbers in a comment. The rule is measured on 300,000 simulated fixes: [docs/VERIFICATION_STUDY.md](docs/VERIFICATION_STUDY.md).
6. **Briefs the crew and any agent.** The Rovo agent "Machine Witness Safety Brief" writes Monday's toolbox talk from the same facts. The same tools are exposed through the Atlassian MCP server, with an open `SKILL.md` for third-party agents.
7. **Feeds Teamwork Graph.** A connector sends one close-call log per zone to Teamwork Graph for Rovo Search and Chat (never person-report notes).

## Forge modules

| Module | Use |
| --- | --- |
| `jira:projectPage` (Custom UI) | Witness board, hotspots, worker report form, setup |
| `jira:issueContext` | Evidence panel on hotspot work items (shown only when the issue property exists) |
| `jiraServiceManagement:portalRequestCreatePropertyPanel` | Floor-plan location picker in the customer portal, with its own minimal resolver for anonymous users |
| `trigger` (`avi:jira:created:issue`) | Puts portal reports on the map and thanks the reporter |
| `webtrigger` (static responses, HMAC-signed) | Machine event ingest |
| `sql` (Forge SQL) | Events and hotspots |
| `scheduledTrigger` | Hourly hotspot scan and fix verification |
| Forge Realtime | New close calls appear on open Witness boards immediately |
| `rovo:agent` + 5 `action`s | Machine Witness Safety Brief agent |
| `rovo:mcp` | The read-only tools for MCP clients |
| `graph:connector` | Per-zone close-call logs in Teamwork Graph for Rovo Search and Chat (after an admin connects it) |

The app has no egress and no external backend, and stores no personal data. Tests: `npm test` (JavaScript), `npm run test:bridge` (Python), `npm run study` (verification study). A development-only operator web trigger (`ops`, enabled only when the encrypted `NMR_OPS_SECRET` variable is set) lets `tools/ops.py` run the same operations as the UI buttons for automated end-to-end checks.

## Try it without a robot

1. Install the app and open **Machine Witness** from a Jira space's top tabs (it may be under **More**).
2. **Setup → Install demo site** loads a fictional site with 45 days of data and two earlier hotspot work items.
3. **Run hotspot scan**: B7 becomes a new work item; A1's fix is verified and closed; C2's fix is reopened.
4. **Simulate shift** streams live close calls onto the sensor floor.
5. Open the B7 work item to see the evidence panel, then record a corrective action.

## Repository

```
manifest.yml            Forge modules and permissions
src/                    Backend: resolvers, web trigger, scan, Rovo actions
src/domain/             Pure logic (tested): schema, stats, hotspots, engine, demo data
static/radar/           Custom UI (React + Vite); runs standalone with ?preview
prompts/                Rovo agent prompt
skills/machine-witness/ Open SKILL.md for MCP clients
tools/                  Signed event sender, operator client and ROS 2 TurtleBot3 bridge
tools/video/            Rough-cut pipeline for the demo video (preview UI + ffmpeg)
docs/EVENT_SCHEMA.md    Ingest contract
docs/                   Judge setup, submission draft, video script, Marketplace listing, security review
```

## Develop

```
npm install && npm --prefix static/radar install
npm test                                   # domain tests (node:test)
python3 -m unittest -v tools/robot_bridge/test_nmr_core.py   # run from tools/robot_bridge
npm run build:ui                           # build Custom UI into static/radar/build
cd static/radar && npx vite --open "/?preview"   # UI preview with in-memory data
forge deploy && forge install              # after forge login and forge register
```

## Scope and honesty

- This is observation analytics. It does not control machines, and it is not a functional safety system.
- The demo site and its data are fictional.
- Rates use estimated exposure hours per zone; real deployments should replace them with traffic data.

License: Apache-2.0

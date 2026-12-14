# Devpost submission draft (Codegeist 2026)

> Final, 2026-12-08 (redesign, matched reports, verification study, Teamwork Graph connector). Remaining **[TODO]** item: the Marketplace link, only if the listing is submitted. Every number below is listed with its source in `docs/SOURCES.md`.

**Project name:** Machine Witness
**Tagline:** Robots and forklifts already see the close calls nobody reports. Machine Witness puts them in Jira, finds the hotspots, and proves whether the fix worked.
**Category:** Apps for Specialized Industries (manufacturing and warehouse EHS)
**Bonus prize:** Best app with Atlassian MCP (default), or Best Marketplace published app if the listing is submitted

---

## Inspiration

I used to build digital twins and AGV operating logic for factories. Every site I worked with had the same blind spot: near misses between people, forklifts and mobile robots are the best early warning a safety team can get, and almost none of them are reported. Walking away is easier than filling in a form.

Safety training still draws Heinrich's 1931 triangle: one serious injury, 29 minor ones, 300 incidents where nobody was hurt. The exact ratio is disputed and the original data is lost, but the shape is the point: the bottom layer is the largest and the least visible. Machine Witness counts that layer, using machines that already see it.

The stakes are real. In 2022, 73 U.S. workers died in incidents where a forklift was the primary source (BLS Census of Fatal Occupational Injuries), and warehouse workers are injured at twice the private-industry rate: 4.4 versus 2.2 cases per 100 full-time workers in 2025 (BLS). Even injuries go under-reported: the UK Health and Safety Executive estimates that employers report only around half of the non-fatal injuries they are legally required to report. Close calls, where nobody was hurt, fall outside injury recordkeeping altogether. OSHA encourages employers to investigate close calls as well as injuries, and to offer anonymous reporting to reduce fear of reprisal.

The machines, though, already notice. An AMR's safety scanner triggers a protective stop when someone steps into its path; a forklift proximity tag beeps when a pedestrian is too close. Those logs sit in vendor consoles and get overwritten. And when a hotspot is fixed (a mirror, a painted crossing, a traffic light), nobody goes back to check whether the close calls actually went down, even though ISO 45001 asks organisations to review the effectiveness of corrective actions.

As plants add more autonomous machines, the machines see more of the floor than people do. What they witness should become the site's safety memory, not a log that gets overwritten.

Codegeist's theme, "build with context", fit exactly: the context is already being generated on the floor. It just never reaches the place where work gets assigned and tracked.

## What it does

1. **Collects close calls from machines and people.** A signed Forge web trigger accepts events from AMR fleet managers, forklift proximity systems and robot bridges (vendor-neutral schema plus two adapters). Workers without a Jira licence report on the Jira Service Management portal: the "Report a near miss" form shows a tap-to-locate floor plan, works for anonymous users, and zone poster QR links pre-fill the location.
2. **Links the two witnesses.** When a person's report lands where a machine logged a close call shortly before (within 6 m, up to 2 hours earlier), the app links them: two witnesses, one hazard. The match shows in the witness log, as a dotted line on the floor, on the work item and in the Rovo tools. In the demo, 8 of 17 person reports match a machine event.
3. **Shows the witness gap.** The Witness board in each Jira space leads with the gap between what machines logged and what people reported (66 vs 17 in the demo), then a live sensor floor with the witness log, and each zone's machine vs people counts side by side, ranked by rate per 100 exposure hours. In the demo: "B7 blind corner: machines 15, people 1".
4. **Raises hotspots as Jira work items.** An hourly scan flags zones with 8+ close calls at twice the site median and creates a work item with the evidence. The work item gets an evidence panel: machine vs people counts, a 45-day trend and what workers said.
5. **Verifies the fix, and the check itself is measured.** Record the corrective action on the work item. The app compares the before and after rates with an exact conditional Poisson test. A real drop of 30% or more closes the work item with the numbers; a promising but inconclusive drop on day 14 gets 14 more days instead of a reopen; otherwise the work item reopens with "no measurable drop" and asks for a different action. With too little data it says so instead of guessing. I ran 300,000 simulated fixes through this exact code (details below).
6. **Briefs the crew and any agent.** The Rovo agent "Machine Witness Safety Brief" writes Monday's toolbox talk from the same facts and quotes only numbers the app returned. The read-only tools are also exposed through the Atlassian MCP server, with an open `SKILL.md` for third-party agents.
7. **Learns what works.** Every verdict is kept, including fixes that failed and were replaced. When a hotspot needs a fix, its panel lists what measurably cut close calls on this site and what did not (in the demo: dock traffic lights −89%, a repainted crossing −23%, no measurable drop). The Rovo safety brief and the MCP tool `get-fix-record` return the same list.
8. **Turns machine testimony into company knowledge.** A Teamwork Graph connector sends one close-call log per zone to Teamwork Graph, so Rovo Search and Chat can answer "how many protective stops at the B7 corner last month?" without opening the app. Person-report notes are never sent.

## Who it is for

Warehouses and plants that already run Jira or Jira Service Management, and the automation teams that roll out mobile robots there. Safety leads get the evidence; maintenance and facilities teams get work items in the queue they already use; floor workers report without a licence or an account.

**Why Jira and not another dashboard.** Safety dashboards show you a problem; Jira is where someone owns it, fixes it, and gets told when the fix didn't work. The verdict changes the work item's status, the history is an audit trail for ISO 45001's effectiveness review, workers report for free on the Jira Service Management portal (customers need no licence), and because the app runs on Atlassian, no new vendor ever holds the data.

## How I built it

- **Forge, Runs on Atlassian:** no egress, no external backend. Forge SQL for events and hotspots, Forge KVS secrets for the ingest key, Forge Realtime so new close calls appear on every open Witness board immediately.
- **Modules:** `jira:projectPage` and `jira:issueContext` (Custom UI, React, Atlassian design tokens, light and dark), `jiraServiceManagement:portalRequestCreatePropertyPanel` with unlicensed and anonymous access, `trigger` on issue created, static `webtrigger` with HMAC signing, `scheduledTrigger`, `rovo:agent` with five `action`s, `rovo:mcp` with five read-only tools, and `graph:connector` (Teamwork Graph, `@forge/teamwork-graph`).
- **Security:** the anonymous portal panel has its own resolver that can only read the floor plan; the main resolver refuses non-licensed callers; destructive operations require project admin; web triggers verify HMAC signatures with a 5-minute window and never echo data (static responses). The connector sends no free-text notes and uses the documented workspace-wide permission.
- **Statistics:** exposure-adjusted rates per zone, a hotspot rule relative to the site median, a space-and-time match between person reports and machine events, and an exact conditional binomial test for the before/after comparison, all in plain JavaScript.
- **Robot bridge:** `tools/robot_bridge` is a ROS 2 node for a TurtleBot3 Burger. It watches LiDAR and commanded speed and posts a signed protective-stop event when something enters the front arc while the robot moves. Observe-only by default. Its detection and signing logic is unit-tested and cross-checked against the JavaScript verifier, and `replay_demo.py` drives the same detector and signed delivery into a live site with synthetic LiDAR ranges (shown in the video next to real footage of my TurtleBot3 and of the feet its LiDAR sees, from two earlier projects). It has not yet run on the physical robot.
- **Testing:** 78 JavaScript tests (domain logic, signing, adapters, matching, the fix record, the connector's documents, and a small version of the verification study on every run), 4 Python tests for the bridge, and end-to-end checks on two live sites through a development-only operator web trigger that is disabled in production.

## Measured, not claimed

A wrong "the fix worked" is the worst error this app can make: the team stops looking at a hazard that is still there. So I simulated 300,000 corrective actions with a known true effect and ran each one through the app's own decision code, looking at the evidence every day the way the hourly scan does.

| | First rule | Current rule |
|---|---|---|
| Fix that changed nothing, closed as "worked" (worst case) | 7.8% | **3.5%** |
| 90% drop, confirmed (worst case, 0.6+ close calls a day) | 78.1% | **83.6%** |
| 90% drop, wrongly reopened (worst case, 0.6+ close calls a day) | 17.0% | **11.6%** |

The first rule used 5% at every daily look, so chance got eight tries. Now early looks need p < 0.005, day 14 and day 28 decide at p < 0.03, and a promising drop gets more time instead of a reopen. Quiet zones (0.3 close calls a day) still cannot prove a moderate fix quickly; the app says "not enough data" or "no measurable drop" rather than guessing. Full tables and limits: https://github.com/lee2017-bit/machine-witness-docs/blob/main/VERIFICATION_STUDY.md

## Challenges

- **Making "did the fix work?" honest.** A naive before/after percentage calls random noise a success. I used an exact rate test with a minimum effect size, an explicit "monitoring" state before 7 days and an "insufficient data" verdict, and then the simulation above showed that checking every day still inflated false successes, so I changed the thresholds.
- **Anonymous reporting without leaking data.** Opening a module to anonymous users means every resolver behind it is reachable. The portal panel got its own resolver with exactly one read.
- **Matching without merging.** A matched report and machine event describe the same hazard, but merging them would change every rate. The app links them and keeps counting both, so before/after comparisons stay like for like; the demo data was built so the matches change no count or verdict.
- **A demo that is reproducible on any judge's site.** Demo data is generated deterministically relative to "now", so the same three stories (new hotspot, fix that worked, fix that did not) appear on every install.

## Accomplishments

- One click from a fresh site to a working story, with no robot or sensors needed.
- The Rovo agent's brief matches the app's numbers exactly, because it can only quote what the actions return.
- Anonymous reporting works end to end on a live site: a person with no account taps the floor plan on the portal, and the report lands on the Witness board with a thank-you comment on the request.
- The Teamwork Graph connector runs on the demo site: its first sync was accepted for all 10 zone logs.

## What I learned

- Forge SQL, Realtime, web triggers and scheduled triggers are enough to build a real-time app with no backend of my own, which also made the security review much shorter.
- Opening a module to anonymous users changes the threat model of every resolver behind it. Giving the portal panel its own resolver with a single read was the simplest safe design.
- In safety, an honest "not enough data yet" is worth more than a confident chart, and a statistical rule is only as good as the way it is applied: looking every day is a different test from looking once.

## What's next

- Run the ROS 2 bridge on a physical robot and connect a real AMR fleet manager feed.
- Replace estimated exposure hours with real traffic data from fleet managers.
- More adapters (VDA 5050 style AGV state messages, after checking the standard text).
- Restrict the Teamwork Graph logs to a chosen group instead of the whole site; a Confluence weekly report.
- Share the fix record across sites (with each site's consent), so a new site starts with fixes that worked elsewhere.

## How the project meets the technology requirement

Machine Witness is a Forge app (manifest and modules in `manifest.yml`) that integrates with Jira (project page, issue context panel, work item creation, comments, transitions, issue properties), Jira Service Management (customer portal panel, request types), Rovo (agent, actions, MCP) and Teamwork Graph (connector). It runs on Atlassian with no egress.

## Bonus prize write-up: Best Marketplace published app

Machine Witness is submitted to the Atlassian Marketplace as a free, Runs on Atlassian app (listing or review ticket link below). The listing is a separate Forge registration of the same code, because an app submitted for listing can no longer be shared through an installation link and judges install through that link.

The app also implements an agent and MCP tools, described here for completeness: `rovo:agent` "Machine Witness Safety Brief" with five actions (one write action, `record-corrective-action`, runs only on explicit request after checking the user can comment on the work item), and `rovo:mcp` exposing five read-only actions with an open `SKILL.md`.

## Bonus prize write-up (use this instead if the Marketplace listing is not submitted): Best app with Atlassian MCP

Machine Witness's `rovo:mcp` module exposes five read-only actions as tools through the Atlassian MCP server: `get-safety-brief`, `get-zone-history`, `list-hotspots`, `check-action-effectiveness` and `get-fix-record`. Any MCP client connected to a site with the app installed (and the app's tools switched on by an org admin) can ask "which zones are hotspots?" or "did the fix in SAFE-2 work?" and get the same numbers the Witness board shows, including how many person reports match a machine event.

To connect, point an MCP client at the app's own endpoint, https://mcp.atlassian.com/forge/e49ff9dc-a7eb-470d-9114-aaf14692d3d1, sign in on the OAuth screen and pick the site where the app is installed. With Claude Code, for example: `claude mcp add --transport http machine-witness https://mcp.atlassian.com/forge/e49ff9dc-a7eb-470d-9114-aaf14692d3d1`, then run `/mcp` to sign in. The app's tools are not listed on the general Atlassian MCP connection.

An open skill file, https://github.com/lee2017-bit/machine-witness-docs/blob/main/SKILL.md, teaches third-party agents when and how to use the tools: a toolbox-talk playbook, a "did the fix work?" playbook, and rules (quote only returned numbers, never call a zone safe, never blame individuals). The in-product Rovo agent uses the same actions (its safety brief carries the fix record), so Rovo and outside agents answer from one source of truth.

## Links

- Installation link (production, Jira): https://developer.atlassian.com/console/install/e49ff9dc-a7eb-470d-9114-aaf14692d3d1?signature=AYABeKYJPXqdfpzQrsLO5w%2BDAwMAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB%2FZVorxxH0LE02sdGPRHPkwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDKM%2BsqIVWhiM3KIIGgIBEIA7luX9sTaqw6Uug4npqTIawO9vNFRYkLMG2CsqYl93%2BRpYsM9jQuDoPMINmNEXPOchOiYIih8vffUiQpwAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHYzrD%2B0LhMKt3sFE7FuvpzAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMFqQHFF3QvCVGdVRiAgEQgDvKPU3xSX64wZ3YsJ%2FEW2TmK%2FPOh7hyw%2Fg%2Bu0nWinKlvlbQIcm9rs53dlD981gd169V7IAZR6CcNNHd7QAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAfWQ230B3UdKdnsQ7qzYzlMAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyzSuUxpz%2BhRQ2J2jQCARCAO1Ajg%2Bp6xU50V32eWpyIWbtiv%2BA2H8a3pPtK6a4qFWYVbjhYpOC2%2B%2F8jki1Htnfq0XyjKCY7HY0BNbHBAgAAAAAMAAAQAAAAAAAAAAAAAAAAAKlof0T2MtudT3LxdkhSgtH%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJD0TSoYvBYTJf1%2FH43m7y3mgB7cZHV03rnZntHE%2BhlDG2iUsgeN0jN7TdJTr7TxfKgbO5lsP4T00y4TWFEF56ugCI%3D&product=jira
  (generated 2026-11-16; regenerating it in the console invalidates this one)
- Video: https://youtu.be/IVO1lasFPtU
- Code (public): https://github.com/lee2017-bit/machine-witness
- Public docs and open SKILL.md: https://github.com/lee2017-bit/machine-witness-docs
- Setup for judges: https://github.com/lee2017-bit/machine-witness-docs/blob/main/SETUP.md (same text as `docs/JUDGE_SETUP.md`)
- Marketplace listing or review ticket: **[TODO: link after submitting the listing]**
- Sources for every number: `docs/SOURCES.md`

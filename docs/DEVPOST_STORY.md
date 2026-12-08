## Inspiration

I used to build digital twins and AGV operating logic for factories. Every site I worked with had the same blind spot: near misses between people, forklifts and mobile robots are the best early warning a safety team can get, and almost none of them are reported. Walking away is easier than filling in a form.

Safety training still draws Heinrich's 1931 triangle: one serious injury, 29 minor ones, 300 incidents where nobody was hurt. The exact ratio is disputed and the original data is lost, but the shape is the point: the bottom layer is the largest and the least visible. Machine Witness counts that layer, using machines that already see it.

The stakes are real. In 2022, 73 U.S. workers died in incidents where a forklift was the primary source (BLS Census of Fatal Occupational Injuries), and warehouse workers are injured at twice the private-industry rate: 4.4 versus 2.2 cases per 100 full-time workers in 2025 (BLS). Even injuries go under-reported: the UK Health and Safety Executive estimates that employers report only around half of the non-fatal injuries they are legally required to report. Close calls, where nobody was hurt, fall outside injury recordkeeping altogether. OSHA encourages employers to investigate close calls as well as injuries, and to offer anonymous reporting to reduce fear of reprisal.

The machines, though, already notice. An AMR's safety scanner triggers a protective stop when someone steps into its path; a forklift proximity tag beeps when a pedestrian is too close. Those logs sit in vendor consoles and get overwritten. And when a hotspot is fixed (a mirror, a painted crossing, a traffic light), nobody goes back to check whether the close calls actually went down, even though ISO 45001 asks organisations to review the effectiveness of corrective actions.

Codegeist's theme, "build with context", fit exactly: the context is already being generated on the floor. It just never reaches the place where work gets assigned and tracked.

## What it does

1. **Collects close calls from machines and people.** A signed Forge web trigger accepts events from AMR fleet managers, forklift proximity systems and robot bridges (vendor-neutral schema plus two adapters). Workers without a Jira licence report on the Jira Service Management portal: the "Report a near miss" form shows a tap-to-locate floor plan, works for anonymous users, and zone poster QR links pre-fill the location.
2. **Shows the floor as it really is.** A Jira project page shows a live floor plan with every close call, zones ranked by rate per 100 exposure hours, and the gap between what machines logged and what people reported. In the demo: "B7 blind corner: machines 15, people 1".
3. **Raises hotspots as Jira work items.** An hourly scan flags zones with 8+ close calls at twice the site median and creates a work item with the evidence. The work item gets an evidence panel: machine vs people counts, a 45-day trend and what workers said.
4. **Verifies the fix.** Record the corrective action on the work item. After 14 days the app compares the before and after rates with an exact conditional Poisson test. If the drop is real and at least 30%, it closes the work item with the numbers; if not, it reopens it and asks for a different action. With too little data it says so instead of guessing.
5. **Briefs the crew.** The Rovo agent "Machine Witness Safety Brief" writes Monday's toolbox talk from the same facts and quotes only numbers the app returned. The read-only tools are also exposed through the Atlassian MCP server, with an open `SKILL.md` for third-party agents.

## Who it is for

Warehouses and plants that already run Jira or Jira Service Management, and the automation teams that roll out mobile robots there. Safety leads get the evidence; maintenance and facilities teams get work items in the queue they already use; floor workers report without a licence or an account.

**Why Jira and not another dashboard.** Safety dashboards show you a problem; Jira is where someone owns it, fixes it, and gets told when the fix didn't work. The verdict changes the work item's status, the history is an audit trail for ISO 45001's effectiveness review, workers report for free on the Jira Service Management portal (customers need no licence), and because the app runs on Atlassian, no new vendor ever holds the data.

## How I built it

- **Forge, Runs on Atlassian:** no egress, no external backend. Forge SQL for events and hotspots, Forge KVS secrets for the ingest key, Forge Realtime so new close calls appear on every open radar immediately.
- **Modules:** `jira:projectPage` and `jira:issueContext` (Custom UI, React, Atlassian design tokens, light and dark), `jiraServiceManagement:portalRequestCreatePropertyPanel` with unlicensed and anonymous access, `trigger` on issue created, static `webtrigger` with HMAC signing, `scheduledTrigger`, `rovo:agent` with five `action`s, `rovo:mcp`.
- **Security:** the anonymous portal panel has its own resolver that can only read the floor plan; the main resolver refuses non-licensed callers; destructive operations require project admin; web triggers verify HMAC signatures with a 5-minute window and never echo data (static responses).
- **Statistics:** exposure-adjusted rates per zone, a hotspot rule relative to the site median, and an exact conditional binomial test for the before/after comparison, all in plain JavaScript with unit tests.
- **Robot bridge:** `tools/robot_bridge` is a ROS 2 node for a TurtleBot3 Burger. It watches LiDAR and commanded speed and posts a signed protective-stop event when something enters the front arc while the robot moves. Observe-only by default. Its detection and signing logic is unit-tested and cross-checked against the JavaScript verifier, and `replay_demo.py` drives the same detector and signed delivery into a live site with synthetic LiDAR ranges (shown in the video next to real footage of my TurtleBot3 and of the feet its LiDAR sees, from two earlier projects). It has not yet run on the physical robot.
- **Testing:** unit tests for the domain logic and signing (JavaScript and Python cross-check), plus end-to-end checks on two live sites through a development-only operator web trigger that is disabled in production.

## Challenges

- **Making "did the fix work?" honest.** A naive before/after percentage calls random noise a success. I used an exact rate test with a minimum effect size, an explicit "monitoring" state before 7 days and an "insufficient data" verdict.
- **Anonymous reporting without leaking data.** Opening a module to anonymous users means every resolver behind it is reachable. The portal panel got its own resolver with exactly one read.
- **A demo that is reproducible on any judge's site.** Demo data is generated deterministically relative to "now", so the same three stories (new hotspot, fix that worked, fix that did not) appear on every install.

## Accomplishments

- One click from a fresh site to a working story, with no robot or sensors needed.
- The Rovo agent's brief matches the app's numbers exactly, because it can only quote what the actions return.
- Anonymous reporting works end to end on a live site: a person with no account taps the floor plan on the portal, and the report lands on the radar with a thank-you comment on the request.

## What I learned

- Forge SQL, Realtime, web triggers and scheduled triggers are enough to build a real-time app with no backend of my own, which also made the security review much shorter.
- Opening a module to anonymous users changes the threat model of every resolver behind it. Giving the portal panel its own resolver with a single read was the simplest safe design.
- In safety, an honest "not enough data yet" is worth more than a confident chart. Building the "monitoring" and "insufficient data" states took as much thought as the statistics.

## What's next

- Run the ROS 2 bridge on a physical robot and connect a real AMR fleet manager feed.
- Replace estimated exposure hours with real traffic data from fleet managers.
- More adapters (VDA 5050 style AGV state messages, after checking the standard text).
- Confluence weekly report macro; Teamwork Graph connector so near-miss evidence is searchable in Rovo across sites.

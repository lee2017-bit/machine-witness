# Devpost submission draft (Codegeist 2026)

> Draft. Items marked **[TODO]** need a decision or a verified source before submission. Do not add statistics without a primary source (OSHA, BLS, NSC, HSE).

**Project name:** Near-Miss Radar
**Tagline:** Robots and forklifts already see the close calls nobody reports. Near-Miss Radar puts them in Jira, finds the hotspots, and proves whether the fix worked.
**Category:** Apps for Specialized Industries (manufacturing and warehouse EHS)
**Bonus prize:** **[TODO decide by 12/1]** Best app with Atlassian MCP (built) / Best Agents (built) / Best Marketplace published app (needs a partner account and listing submission)

---

## Inspiration

I used to build digital twins and AGV operating logic for factories. Every site I worked with had the same blind spot: near misses between people, forklifts and mobile robots are the best early warning a safety team can get, and almost none of them are reported. Walking away is easier than filling in a form.

The machines, though, already notice. An AMR's safety scanner triggers a protective stop when someone steps into its path; a forklift proximity tag beeps when a pedestrian is too close. Those logs sit in vendor consoles and get overwritten. And when a hotspot is fixed (a mirror, a painted crossing, a traffic light), nobody goes back to check whether the close calls actually went down.

Codegeist's theme, "build with context", fit exactly: the context is already being generated on the floor. It just never reaches the place where work gets assigned and tracked.

## What it does

1. **Collects close calls from machines and people.** A signed Forge web trigger accepts events from AMR fleet managers, forklift proximity systems and robot bridges (vendor-neutral schema plus two adapters). Workers without a Jira licence report on the Jira Service Management portal: the "Report a near miss" form shows a tap-to-locate floor plan, works for anonymous users, and zone poster QR links pre-fill the location.
2. **Shows the floor as it really is.** A Jira project page shows a live floor plan with every close call, zones tinted by rate per 100 exposure hours, and the gap between what machines logged and what people reported. In the demo: "B7 blind corner: machines 15, people 1".
3. **Raises hotspots as Jira work items.** An hourly scan flags zones with 8+ close calls at twice the site median and creates a work item with the evidence. The work item gets an evidence panel: machine vs people counts, a 45-day trend and what workers said.
4. **Verifies the fix.** Record the corrective action on the work item. After 14 days the app compares the before and after rates with an exact conditional Poisson test. If the drop is real and at least 30%, it closes the work item with the numbers; if not, it reopens it and asks for a different action. With too little data it says so instead of guessing.
5. **Briefs the crew.** The Rovo agent "Near-Miss Safety Brief" writes Monday's toolbox talk from the same facts and quotes only numbers the app returned. The read-only tools are also exposed through the Atlassian MCP server, with an open `SKILL.md` for third-party agents.

## How I built it

- **Forge, Runs on Atlassian:** no egress, no external backend. Forge SQL for events and hotspots, Forge KVS secrets for the ingest key, Forge Realtime so new close calls appear on every open radar immediately.
- **Modules:** `jira:projectPage` and `jira:issueContext` (Custom UI, React, Atlassian design tokens, light and dark), `jiraServiceManagement:portalRequestCreatePropertyPanel` with unlicensed and anonymous access, `trigger` on issue created, static `webtrigger` with HMAC signing, `scheduledTrigger`, `rovo:agent` with five `action`s, `rovo:mcp`.
- **Security:** the anonymous portal panel has its own resolver that can only read the floor plan; the main resolver refuses non-licensed callers; destructive operations require project admin; web triggers verify HMAC signatures with a 5-minute window and never echo data (static responses).
- **Statistics:** exposure-adjusted rates per zone, hotspot rule relative to the site median, and an exact conditional binomial test for the before/after comparison, all in plain JavaScript with unit tests.
- **Robot:** a ROS 2 bridge for a TurtleBot3 Burger watches LiDAR and commanded speed, logs a protective-stop event when something enters the front arc, and posts it signed to the app. Observe-only by default.
- **Testing:** unit tests for the domain logic and signing (JavaScript and Python cross-check), plus end-to-end checks on two live sites through a development-only operator web trigger that is disabled in production.

## Challenges

- **Making "did the fix work?" honest.** A naive before/after percentage calls random noise a success. I used an exact rate test with a minimum effect size, an explicit "monitoring" state before 7 days and an "insufficient data" verdict.
- **Anonymous reporting without leaking data.** Opening a module to anonymous users means every resolver behind it is reachable. The portal panel got its own resolver with exactly one read.
- **A demo that is reproducible on any judge's site.** Demo data is generated deterministically relative to "now", so the same three stories (new hotspot, fix that worked, fix that did not) appear on every install.

## Accomplishments

- One click from a fresh site to a working story, with no robot or sensors needed.
- The Rovo agent's brief matches the app's numbers exactly, because it can only quote what the actions return.
- A real robot in the loop: a protective stop on the floor shows up on the Jira radar in seconds.

## What I learned

**[TODO after filming]**

## What's next

- Replace estimated exposure hours with real traffic data from fleet managers.
- More adapters (VDA 5050 style AGV state messages, after checking the standard text).
- Confluence weekly report macro; Teamwork Graph connector so near-miss evidence is searchable in Rovo across sites.

---

## How the project meets the technology requirement

Near-Miss Radar is a Forge app (manifest and modules in `manifest.yml`) that integrates with Jira (project page, issue context panel, work item creation, comments, transitions, issue properties), Jira Service Management (customer portal panel, request types) and Rovo (agent, actions, MCP). It runs on Atlassian with no egress.

## Bonus prize write-ups

**Best app with Atlassian MCP:** the app's `rovo:mcp` module exposes four read-only actions (`get-safety-brief`, `get-zone-history`, `list-hotspots`, `check-action-effectiveness`) as tools through the Atlassian MCP server. `skills/near-miss-radar/SKILL.md` is an open skill file that teaches third-party agents when and how to use them (toolbox talk and "did the fix work?" playbooks, plus rules: quote only returned numbers, never call a zone safe, never blame individuals).

**Best Agents (Rovo):** `rovo:agent` "Near-Miss Safety Brief" with five actions, including one write action (`record-corrective-action`) that only runs on explicit request and checks that the user can see the work item. The agent can be opened from the radar page with a pre-filled prompt via the bridge `rovo.open` API.

## Links

- Installation link (production, Jira): https://developer.atlassian.com/console/install/e49ff9dc-a7eb-470d-9114-aaf14692d3d1?signature=AYABeKYJPXqdfpzQrsLO5w%2BDAwMAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB%2FZVorxxH0LE02sdGPRHPkwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDKM%2BsqIVWhiM3KIIGgIBEIA7luX9sTaqw6Uug4npqTIawO9vNFRYkLMG2CsqYl93%2BRpYsM9jQuDoPMINmNEXPOchOiYIih8vffUiQpwAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHYzrD%2B0LhMKt3sFE7FuvpzAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMFqQHFF3QvCVGdVRiAgEQgDvKPU3xSX64wZ3YsJ%2FEW2TmK%2FPOh7hyw%2Fg%2Bu0nWinKlvlbQIcm9rs53dlD981gd169V7IAZR6CcNNHd7QAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAfWQ230B3UdKdnsQ7qzYzlMAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyzSuUxpz%2BhRQ2J2jQCARCAO1Ajg%2Bp6xU50V32eWpyIWbtiv%2BA2H8a3pPtK6a4qFWYVbjhYpOC2%2B%2F8jki1Htnfq0XyjKCY7HY0BNbHBAgAAAAAMAAAQAAAAAAAAAAAAAAAAAKlof0T2MtudT3LxdkhSgtH%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJD0TSoYvBYTJf1%2FH43m7y3mgB7cZHV03rnZntHE%2BhlDG2iUsgeN0jN7TdJTr7TxfKgbO5lsP4T00y4TWFEF56ugCI%3D&product=jira
  (generated 2026-11-16; regenerating it in the console invalidates this one)
- Video: **[TODO YouTube]**
- Code: https://github.com/lee2017-bit/near-miss-radar **[make public before submission]**
- Setup for judges: `docs/JUDGE_SETUP.md`

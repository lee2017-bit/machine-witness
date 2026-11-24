# Demo video script (final, 3:00; hard limit under 5:00)

Rules from the official rules: public YouTube upload; show the project working; no third-party trademarks or copyrighted music without permission (use no music, or a royalty-free track you have rights to; keep robot vendor logos out of close-ups). English narration (AI voice) with burned-in English subtitles.

- Subtitles: `docs/video/near-miss-radar.en.srt` (generated from `tools/video/timeline.json`; regenerate after any narration change).
- Silent rough cut with placeholder footage from the preview UI: built by `tools/video/` (see its README). Every number on screen or in narration is listed in `docs/SOURCES.md`.
- Alternative opening (Heinrich triangle) and other optional changes: `docs/drafts/OPTIONS.md`.

## Before filming

- Jira language set to English (Profile → Personal settings → Language). Pick light or dark theme and keep it.
- Demo site: SAFE project, **Install demo site** pressed within the last 2 hours (hourly scan paused), **Run hotspot scan** not yet pressed.
- Browser at 1920×1080, zoom 110%, bookmarks bar hidden, notifications off.
- Robot shot: TurtleBot3 on a cardboard "rack corner" set; phone on a tripod; bridge running observe-only with `--enforce-stop`.
- Record the simulator fallback take first (**Simulate shift**), in case the robot take fails.

## Shot list and narration

| Time | Screen | Narration |
|---|---|---|
| 0:00–0:06 | Dark title card: "73 U.S. workers died in forklift incidents in 2022." Small source line: "U.S. Bureau of Labor Statistics, Census of Fatal Occupational Injuries" | "In 2022, seventy-three U.S. workers died in forklift incidents. Before accidents like these come close calls, and most are never reported." |
| 0:06–0:20 | Radar floor plan, zoom into B7; overlay "Machines 15 · People 1" | "On this site, robots and forklifts flagged fifteen close calls at one blind corner last month. People reported one." |
| 0:20–0:45 | Split screen: robot drives toward the cardboard corner, a person steps out, robot stops. Right: Near-Miss Radar, a new dot pulses at B7 within seconds | "The machines already notice. When this robot's scanner stops it for a person, Near-Miss Radar, a Forge app for Jira, receives a signed event and puts it on the floor plan in real time." |
| 0:45–1:00 | JSM portal on a phone: "Report a near miss", tap the corner, choose "Very close"; radar shows a new marker | "Workers without a Jira licence report the rest from the service portal in three taps, anonymously. A QR poster at each zone pre-fills the location." |
| 1:00–1:30 | Press **Run hotspot scan**; banner "New hotspot B7 → SAFE-3"; open SAFE-3; evidence panel | "Every hour the app compares each zone's rate per exposure hour with the site. B7 is now a Jira work item with the evidence attached: machine versus people reports, the trend, and what workers said." |
| 1:30–2:05 | Hotspots tab: A1 closed, C2 reopened, before/after bars; open SAFE-2's verdict comment | "Then the part nobody does: checking the fix. Fourteen days after a corrective action, an exact rate test decides. The dock traffic lights cut close calls by about ninety percent, so that work item closed itself. The repainted crossing barely moved the rate, so it reopened and asks for a different fix." |
| 2:05–2:20 | In SAFE-3's panel type "Installed a convex mirror and a stop line at the corner", press Record | "The supervisor records the next fix, and the fourteen-day check starts." |
| 2:20–2:45 | Press **Ask Safety Brief**; Rovo writes the toolbox talk | "On Monday, the Rovo agent writes the toolbox talk from the same numbers, and only those numbers. The same tools are available to any agent through the Atlassian MCP server." |
| 2:45–3:00 | Architecture card: machines and portal → web trigger and trigger → Forge SQL → Jira, radar, Rovo, MCP; "Runs on Atlassian · no egress" | "Near-Miss Radar runs entirely on Atlassian Forge. It doesn't control machines. It makes sure what they see becomes work that gets done, and checked." |

Cut list if over time: shorten the portal shot first, then the record-action shot.

## What still needs real footage (placeholders in the rough cut)

| Scene | Placeholder now | Record for the final cut |
|---|---|---|
| 0:06–0:20 | Preview UI | Jira (English UI) radar page on the demo site |
| 0:20–0:45 | Placeholder card + simulated live dots | Robot take (phone) + Jira radar receiving the robot's event |
| 0:45–1:00 | Preview portal form | Real JSM portal on a phone, anonymous |
| 1:00–2:20 | Preview UI | Same actions in Jira, with the Jira work item view around the evidence panel |
| 2:20–2:45 | Placeholder card with a real earlier Rovo answer | Rovo chat in Jira |

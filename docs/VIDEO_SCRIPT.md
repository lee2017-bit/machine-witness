# Demo video script (final, 2:24; hard limit under 5:00)

Rules from the official rules: public YouTube upload; show the project working; no third-party trademarks or copyrighted music without permission (use no music, or a royalty-free track you have rights to; keep robot vendor logos out of close-ups). English narration with an AI-generated voice (OpenAI, disclosed on the end card and in the YouTube description) and burned-in English subtitles.

- Subtitles: `docs/video/near-miss-radar.en.srt` (generated from `tools/video/timeline.json`; regenerate after any narration change).
- Silent rough cut with placeholder footage from the preview UI: built by `tools/video/` (see its README). Every number on screen or in narration is listed in `docs/SOURCES.md`.
- Options A (Heinrich opening), B ("why Jira" closing), C (UI fixes) and D (AI voice) are applied; reasoning in `docs/drafts/OPTIONS.md`. The BLS forklift figure now appears only in the Devpost text.

## Before filming

- Jira language set to English (Profile → Personal settings → Language). Pick light or dark theme and keep it.
- Demo site: SAFE project, **Install demo site** pressed within the last 2 hours (hourly scan paused), **Run hotspot scan** not yet pressed.
- Browser at 1920×1080, zoom 110%, bookmarks bar hidden, notifications off.
- Robot shot: TurtleBot3 on a cardboard "rack corner" set; phone on a tripod; bridge running observe-only with `--enforce-stop`.
- Record the simulator fallback take first (**Simulate shift**), in case the robot take fails.

## Shot list and narration

| Time | Screen | Narration |
|---|---|---|
| 0:00–0:13 | Dark card: Heinrich triangle drawn to scale (1 / 29 / 300), the 300 layer highlighted. Source line: "H. W. Heinrich, Industrial Accident Prevention (1931). A rule of thumb, not a law." | "Safety teams have long said that under every serious injury lie hundreds of incidents where nobody was hurt. Nobody counts those. The machines on the floor already do." |
| 0:13–0:23 | Radar floor plan, zoom into B7; overlay "Machines 15 · People 1" | "On this site, robots and forklifts flagged fifteen close calls at one blind corner last month. People reported one." |
| 0:23–0:39 | Split screen: robot drives toward the cardboard corner, a person steps out, robot stops. Right: Near-Miss Radar, a new dot pulses at B7 within seconds | "The machines already notice. When this robot's scanner stops it for a person, Near-Miss Radar, a Forge app for Jira, receives a signed event and puts it on the floor plan in real time." |
| 0:39–0:51 | JSM portal on a phone: "Report a near miss", tap the corner, choose "Very close" | "Workers without a Jira licence report the rest from the service portal in three taps, anonymously. A QR poster at each zone pre-fills the location." |
| 0:51–1:11 | Press **Run hotspot scan** (banner "New hotspot B7 → SAFE-…"), then open the new B7 work item: evidence panel | "Every hour the app compares each zone's rate per exposure hour with the site. B7 is now a Jira work item with the evidence attached: machine versus people reports, the trend, and what workers said." |
| 1:11–1:37 | Hotspots tab: A1 closed, C2 reopened, before/after bars | "Then the part nobody does: checking the fix. Fourteen days after a corrective action, an exact rate test decides. The dock traffic lights cut close calls by about ninety percent, so that work item closed itself. The repainted crossing barely moved the rate, so it reopened and asks for a different fix." |
| 1:37–1:49 | In the B7 panel type "Installed a convex mirror and a stop line at the corner", press Record | "The supervisor records the next fix, and the fourteen-day check starts." |
| 1:49–2:06 | Press **Ask Safety Brief**; Rovo writes the toolbox talk | "On Monday, the Rovo agent writes the toolbox talk from the same numbers, and only those numbers. The same tools are available to any agent through the Atlassian MCP server." |
| 2:06–2:24 | Architecture card; small end line "Near-Miss Radar · Forge app for Jira · Narration: AI-generated voice" | "Dashboards show you a problem. Jira is where someone owns it, fixes it, and gets told when the fix didn't work. Near-Miss Radar runs entirely on Atlassian Forge, so the data never leaves your site." |

**If the robot take fails:** keep 0:23–0:39 on the radar with **Simulate shift** running full screen and say "When a robot's scanner stops it for a person…" instead of "this robot's".

Cut list if over time: shorten the portal shot first, then the record-action shot.

## What still needs real footage (placeholders in the rough cut)

| Scene | Placeholder now | Record for the final cut |
|---|---|---|
| 0:13–0:23 | Preview UI | Jira (English UI) radar page on the demo site |
| 0:23–0:39 | Placeholder card + simulated live dots | Robot take (phone) + Jira radar receiving the robot's event |
| 0:39–0:51 | Preview portal form | Real JSM portal on a phone, anonymous |
| 0:51–1:49 | Preview UI | Same actions in Jira, with the Jira work item view around the evidence panel |
| 1:49–2:06 | Placeholder card with a real earlier Rovo answer | Rovo chat in Jira |

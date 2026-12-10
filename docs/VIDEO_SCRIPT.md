# Demo video script (final, 3:17; hard limit under 5:00)

Rules from the official rules: public YouTube upload; show the project working; no third-party trademarks or copyrighted music without permission (use no music, or a royalty-free track you have rights to; keep robot vendor logos out of close-ups). English narration with an AI-generated voice (OpenAI, disclosed on the end card and in the YouTube description) and burned-in English subtitles.

- Subtitles: `docs/video/machine-witness.en.srt` (generated from `tools/video/timeline.json`; regenerate after any narration change).
- Silent rough cut with placeholder footage from the preview UI: built by `tools/video/` (see its README). Every number on screen or in narration is listed in `docs/SOURCES.md`.
- Options A (Heinrich opening), B ("why Jira" closing), C (UI fixes) and D (AI voice) are applied; reasoning in `docs/drafts/OPTIONS.md`. The BLS forklift figure now appears only in the Devpost text.

## Before filming

- Jira language set to English (Profile → Personal settings → Language). Pick light or dark theme and keep it.
- Demo site: SAFE project, **Install demo site** pressed within the last 2 hours (hourly scan paused), **Run hotspot scan** not yet pressed.
- Browser at 1920×1080, zoom 110%, bookmarks bar hidden, notifications off.
- For the robot scene, run **Simulate shift** on the Witness board.

## Shot list and narration

| Time | Screen | Narration |
|---|---|---|
| 0:00–0:13 | Dark card: Heinrich triangle drawn to scale (1 / 29 / 300), the 300 layer highlighted. Source line: "H. W. Heinrich, Industrial Accident Prevention (1931). A rule of thumb, not a law." | "Safety teams have long said that under every serious injury lie hundreds of incidents where nobody was hurt. Nobody counts those. The machines on the floor already do." |
| 0:13–0:23 | Witness board (gap band: machines 66, people 17), zoom into B7 on the sensor floor; overlay "Machines 15 · People 1" | "On this site, robots and forklifts flagged fifteen close calls at one blind corner last month. People reported one." |
| 0:23–0:46 | Four labelled shots: (1) my real TurtleBot3 driving a room (earlier footage of mine, sped up); (2) a real person walking near the real TurtleBot3, with the feet its LiDAR sees on the right (earlier footage of mine, sped up); (3) the robot bridge log: the real detector and signed POST to the live app, HTTP 202, LiDAR ranges replayed; (4) the sensor floor and witness log (local preview, simulated feed) | "The machines already notice. This is my TurtleBot3, and its LiDAR sees people's feet. When feet come too close, the robot bridge logs a protective stop and sends Machine Witness, a Forge app for Jira, a signed event. It lands on the floor plan in real time." |
| 0:46–0:58 | JSM portal on a phone: "Report a near miss", tap the corner, choose "Very close" | "Workers without a Jira licence report the rest from the service portal in three taps, anonymously. A QR poster at each zone pre-fills the location." |
| 0:58–1:08 | Witness log: a person report with "✓ Matches FL-12 pedestrian proximity alert, 33 min earlier, 1.1 m away"; dotted link on the floor | "When a report lands where a machine logged a close call minutes earlier, the app links the two: two witnesses, one hazard." |
| 1:08–1:28 | Press **Run hotspot scan** (banner "New hotspot B7 → SAFE-…"), then the new B7 work item: evidence panel | "Every hour the app compares each zone's rate per exposure hour with the site. B7 is now a Jira work item with the evidence attached: machine versus people reports, the trend, and what workers said." |
| 1:28–1:54 | Hotspots tab, three lanes: A1 in "Fix worked", C2 reopened with "No measurable drop", before/after bars | "Then the part nobody does: checking the fix. Fourteen days after a corrective action, an exact rate test decides. The dock traffic lights cut close calls by about ninety percent, so that work item closed itself. The repainted crossing barely moved the rate, so it reopened and asks for a different fix." |
| 1:54–2:11 | Card "We tested the fix check itself": first rule vs current rule (7.8% → 3.5% false closes; 78.1% → 83.6% big fixes confirmed) | "We tested that check itself, on three hundred thousand simulated fixes. Our first rule closed fixes that changed nothing up to eight percent of the time, so we tightened it. Now it is at most three and a half percent." |
| 2:11–2:23 | In the B7 panel type "Installed a convex mirror and a stop line at the corner", press Record | "The supervisor records the next fix, and the fourteen-day check starts." |
| 2:23–2:40 | Card with a real Rovo answer from the demo site (excerpt, recorded Nov 2026, before the rename) | "On Monday, the Rovo agent writes the toolbox talk from the same numbers, and only those numbers. The same tools are available to any agent through the Atlassian MCP server." |
| 2:40–2:55 | Card: real Atlassian Administration screenshot (connector CONNECTED) and the B7 zone document as sent; "First sync on 8 Dec 2026: 10 of 10 zone logs accepted" | "A Teamwork Graph connector sends every zone's close-call log to Teamwork Graph, so Rovo Search and Chat can find it. The machines' testimony becomes company knowledge." |
| 2:55–3:17 | Architecture card (now with the Teamwork Graph connector); end line "Machine Witness · Forge app for Jira · Narration: AI-generated voice" | "Dashboards show you a problem. Jira is where someone owns it, fixes it, and gets told when the fix didn't work. As machines take on more of the floor, Machine Witness keeps the site's safety memory. It runs entirely on Atlassian Forge, so the data never leaves Atlassian." |

**Robot:** real footage I recorded earlier (the robot driving; a person's feet and the LiDAR points they produce). Labels say only that the footage is real and sped up; source projects are not named. The protective-stop event in the bridge shot is produced by the real detector from replayed LiDAR ranges and sent to the live app. Every shot is labelled. The event path after the LiDAR is real: the bridge's detector, HMAC signing and the POST to the live demo site (HTTP 202, confirmed in the app). 

Cut list if over time: shorten the portal shot first, then the record-action shot.

## Footage status

The current cut is complete and uploadable. Scenes recorded from the app's local preview carry the corner label "App UI in local preview mode · demo data". If a Jira screen recording (English UI, demo site) arrives, it replaces those scenes and the labels go away; `docs/FINAL_STEPS_KO.md` has the recording steps.

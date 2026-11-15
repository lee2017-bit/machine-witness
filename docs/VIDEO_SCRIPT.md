# Demo video script (target 2:50, hard limit under 5:00)

Rules from the official rules: public YouTube upload; show the project working; no third-party trademarks or copyrighted music without permission (use no music, or a royalty-free track you have rights to; keep robot vendor logos out of close-ups). English narration with burned-in English subtitles.

Setup before filming:
- Jira language set to English (Profile → Personal settings → Language). Dark or light theme, pick one and keep it.
- Demo site: SAFE project, **Install demo site** pressed within the last 2 hours (hourly scan paused), **Run hotspot scan** not yet pressed.
- Browser at 1920×1080, zoom 110%, bookmarks bar hidden, notifications off.
- Robot shot: TurtleBot3 on a cardboard "rack corner" set; phone on a tripod; bridge running observe-only with `--enforce-stop`.
- Record the simulator fallback take first (Simulate shift), in case the robot take fails.

| Time | Screen | Narration |
|---|---|---|
| 0:00–0:15 | Floor plan, zoom into B7; overlay text "Machines 15 · People 1" | "On this site, robots and forklifts flagged fifteen close calls at one blind corner last month. People reported one. Near-miss reports are the best early warning a safety team has, and almost none get filed." |
| 0:15–0:40 | Split screen: robot drives toward the cardboard corner, a person steps out, robot stops. Right side: Near-Miss Radar, a new dot pulses at B7 within seconds | "The machines already notice. When this robot's scanner stops it for a person, Near-Miss Radar, a Forge app for Jira, receives a signed event and puts it on the floor plan in real time." |
| 0:40–0:55 | JSM portal on a phone: "Report a near miss", tap the corner, submit; radar shows a diamond | "Workers without a Jira licence report the rest from the service portal in three taps, anonymously. A QR poster at each zone pre-fills the location." |
| 0:55–1:25 | Press **Run hotspot scan**; banner shows "New hotspot B7 → SAFE-3"; open SAFE-3; evidence panel | "Every hour the app compares each zone's rate per exposure hour with the site. B7 is now a Jira work item with the evidence attached: machine versus people reports, the trend, and what workers said." |
| 1:25–2:00 | Same banner lines for A1 (closed) and C2 (reopened); open SAFE-2 comment and the before/after bars | "Then the part nobody does: checking the fix. Fourteen days after a corrective action, an exact rate test decides. The dock traffic lights cut close calls by about ninety percent, so that work item closed itself. The repainted crossing barely moved the rate, so it reopened and asks for a different fix." |
| 2:00–2:15 | In SAFE-3 panel type "Installed a convex mirror and a stop line", press Record | "The supervisor records the next fix, and the fourteen-day check starts." |
| 2:15–2:40 | Press **Ask Safety Brief**; Rovo panel writes the toolbox talk | "On Monday, the Rovo agent writes the toolbox talk from the same numbers, and only those numbers. The same tools are available to any agent through the Atlassian MCP server." |
| 2:40–2:55 | Architecture card: Machines / Portal → Web trigger + trigger → Forge SQL → Jira + Rovo + MCP; "Runs on Atlassian, no egress" | "Near-Miss Radar runs entirely on Atlassian Forge. It doesn't control machines; it makes sure what they see becomes work that gets done, and checked." |

Cut list if over time: shorten the portal shot (0:40–0:55) first, then the record-action shot.

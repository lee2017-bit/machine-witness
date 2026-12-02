# Optional changes (all applied on 2026-12-02)

The user approved A, B, C and D (AI narration). A and B are now in `docs/VIDEO_SCRIPT.md` and `docs/SUBMISSION_DRAFT.md`; C is merged into `main` and deployed to production for both apps. This file keeps the reasoning.

## A. Heinrich opening (video and Devpost)

**Idea:** open with the accident triangle, then say the app counts the bottom layer that nobody counts.

**Video, replaces 0:00–0:09 (same length):**

| Screen | Narration |
|---|---|
| Triangle drawn to scale, 1 / 29 / 300; the 300 layer lights up | "For every serious injury, safety teams have long said there are hundreds of close calls underneath. Nobody counts those. The machines on the floor already do." |
| Small source line: "H. W. Heinrich, Industrial Accident Prevention, 1931. A rule of thumb, not a law." | |

Then continue with "On this site, robots and forklifts flagged fifteen close calls…" as in the main script. The BLS forklift line moves to the Devpost text only.

**Devpost, extra paragraph after the first one in "Inspiration":**

> Safety training still draws Heinrich's 1931 triangle: one serious injury, 29 minor ones, 300 incidents where nobody was hurt. The exact ratio is disputed and the original data is lost, but the shape is the point: the bottom layer is the largest and the least visible. Near-Miss Radar counts that layer, using machines that already see it.

**Risk:** safety professionals know the ratio is contested. The wording above never claims the ratio is true, only that the bottom layer is large and uncounted.

## B. "Why Atlassian" (Devpost, "How I built it" or "Who it is for")

> **Why Jira and not another dashboard.** Safety dashboards show you a problem; Jira is where someone owns it, fixes it, and gets told when the fix didn't work. The verdict changes the work item's status, the history is an audit trail for ISO 45001's effectiveness review, workers report for free on the Jira Service Management portal (customers need no licence), and because the app runs on Atlassian, no new vendor ever holds the data.

Video version (could replace the 2:45 closing line, 15 s): "Dashboards show you a problem. Jira is where someone owns it, fixes it, and gets told when the fix didn't work. Near-Miss Radar runs entirely on Atlassian Forge, so the data never leaves your site."

## C. Two UI fixes before filming (branch `polish/before-filming`)

Code is ready on the branch, tested (11 unit tests pass) and built, **not merged and not deployed**. Using it needs: merge into `main`, rebase `marketplace`, and redeploy both apps to production (your approval).

1. **Person-reported markers in magenta instead of purple.** Blue and purple measure as too similar for colour-blind viewers (and close even with normal vision); blue and magenta pass. Shapes (circle vs diamond) stay as they are. Screenshot: `media/option-c-magenta-markers.png`.
2. **No "after" rate or p-value in the first 7 days after an action.** Today the panel shows "After 0 · p = 0.9999" right after recording a fix, which looks like a result. The fix shows "–" and "day 0 of 14, verdict from day 7". Screenshot: `media/option-c-verifying-panel.png`.

# How reliable is the fix-verification check?

Machine Witness closes a hotspot work item when a corrective action measurably cut close calls, and reopens it when it did not. A wrong "it worked" is the worse error: the team stops looking at a hazard that is still there. This study measures how often each verdict is wrong, using the app's own decision code.

**Reproduce:** `node tools/study/verification-study.mjs 10000 --md` (seeded; the same command prints the same tables). A smaller version runs in the test suite on every change (`test/verification-study.test.js`).

## Method

- Each simulated action has a known true effect: the close-call rate after the action is the rate before it, reduced by 0% to 90%.
- Close calls arrive at random (a Poisson process) at 0.3 to 3 per day, which covers the zones that can become hotspots (8 or more close calls in 30 days is about 0.27 per day).
- Each action runs through `effectivenessFor` in `src/domain/hotspots.js`, the same function the hourly scan uses. The study looks at the evidence once a day from day 7 to day 28, the way the scan does, and stops at the first final verdict.
- 10,000 simulated actions per row, 30 rows, so 300,000 actions per rule.

## What the study changed

The first run measured the rule the app used until then: a 5% significance level at every daily look, final decision on day 14. Two problems showed up.

1. **Too many false "it worked" verdicts.** Looking every day gives chance eight tries. A fix that changed nothing was closed as fixed in up to **7.8%** of cases, not 5%.
2. **Good fixes reopened in quiet zones.** With few close calls, 14 days is often too short. A fix that cut close calls by 90% was reopened in up to **17%** of cases at 0.6 per day or more.

The current rule fixes both:

- Days 7 to 13 need much stronger evidence (p < 0.005). Day 14 and day 28 decide at p < 0.03.
- On day 14, a drop of 30% or more that is not yet conclusive is **not** called a failure. The check is extended to day 28, and the work item says so in a comment.

## Results

| | Previous rule | Current rule |
|---|---|---|
| Fix that changed nothing, closed as "worked" (worst case over all rates) | 7.8% | **3.5%** |
| 90% drop, closed as "worked" (at 0.6 or more close calls per day, worst case) | 78.1% | **83.6%** |
| 70% drop, closed as "worked" (at 1 or more per day, worst case) | 76.0% | **78.2%** |
| 90% drop, wrongly reopened (at 0.6 or more per day, worst case) | 17.0% | **11.6%** |

The cost: a 50% drop is confirmed slightly less often at low and medium rates (for example 43.6% instead of 47.3% at 1 close call per day), because the bar for "it worked" is higher.

### Current rule (10,000 simulated actions per row)

| Close calls per day | True drop | Closed as fixed | Reopened | No verdict (too little data) | Check extended |
|---|---|---|---|---|---|
| 0.3 | 0.0% | 1.8% | 90.2% | 8.0% | 27.5% |
| 0.3 | 15.0% | 3.1% | 86.1% | 10.8% | 35.4% |
| 0.3 | 30.0% | 5.9% | 78.5% | 15.6% | 41.2% |
| 0.3 | 50.0% | 11.7% | 64.2% | 24.0% | 47.8% |
| 0.3 | 70.0% | 22.1% | 40.1% | 37.8% | 45.1% |
| 0.3 | 90.0% | 37.0% | 11.6% | 51.3% | 30.1% |
| 0.6 | 0.0% | 2.9% | 97.1% | 0.1% | 21.3% |
| 0.6 | 15.0% | 6.0% | 94.0% | 0.0% | 31.1% |
| 0.6 | 30.0% | 12.4% | 87.4% | 0.2% | 42.4% |
| 0.6 | 50.0% | 26.2% | 73.4% | 0.4% | 54.5% |
| 0.6 | 70.0% | 53.1% | 45.0% | 1.9% | 54.8% |
| 0.6 | 90.0% | 83.6% | 11.6% | 4.9% | 30.8% |
| 1 | 0.0% | 3.4% | 96.6% | 0.0% | 16.0% |
| 1 | 15.0% | 8.0% | 92.0% | 0.0% | 26.0% |
| 1 | 30.0% | 18.3% | 81.7% | 0.0% | 38.6% |
| 1 | 50.0% | 43.6% | 56.4% | 0.0% | 47.8% |
| 1 | 70.0% | 78.2% | 21.8% | 0.0% | 34.7% |
| 1 | 90.0% | 97.9% | 2.0% | 0.1% | 7.5% |
| 1.5 | 0.0% | 3.5% | 96.5% | 0.0% | 10.3% |
| 1.5 | 15.0% | 10.2% | 89.8% | 0.0% | 20.6% |
| 1.5 | 30.0% | 25.3% | 74.8% | 0.0% | 33.1% |
| 1.5 | 50.0% | 60.2% | 39.9% | 0.0% | 38.5% |
| 1.5 | 70.0% | 91.4% | 8.6% | 0.0% | 17.7% |
| 1.5 | 90.0% | 99.8% | 0.2% | 0.0% | 1.1% |
| 3 | 0.0% | 3.1% | 96.9% | 0.0% | 2.8% |
| 3 | 15.0% | 13.6% | 86.4% | 0.0% | 10.0% |
| 3 | 30.0% | 40.5% | 59.5% | 0.0% | 18.4% |
| 3 | 50.0% | 86.2% | 13.8% | 0.0% | 14.9% |
| 3 | 70.0% | 99.7% | 0.3% | 0.0% | 1.4% |
| 3 | 90.0% | 100.0% | 0.0% | 0.0% | 0.0% |

### Previous rule, for comparison

| Close calls per day | True drop | Closed as fixed | Reopened | No verdict (too little data) | Check extended |
|---|---|---|---|---|---|
| 0.3 | 0.0% | 3.5% | 88.5% | 8.0% | 0.0% |
| 0.3 | 15.0% | 5.6% | 83.6% | 10.8% | 0.0% |
| 0.3 | 30.0% | 7.8% | 76.6% | 15.6% | 0.0% |
| 0.3 | 50.0% | 12.5% | 63.5% | 24.0% | 0.0% |
| 0.3 | 70.0% | 20.3% | 41.8% | 37.8% | 0.0% |
| 0.3 | 90.0% | 32.4% | 16.3% | 51.3% | 0.0% |
| 0.6 | 0.0% | 5.9% | 94.0% | 0.1% | 0.0% |
| 0.6 | 15.0% | 10.3% | 89.7% | 0.0% | 0.0% |
| 0.6 | 30.0% | 17.0% | 82.8% | 0.2% | 0.0% |
| 0.6 | 50.0% | 29.9% | 69.6% | 0.4% | 0.0% |
| 0.6 | 70.0% | 52.0% | 46.1% | 1.9% | 0.0% |
| 0.6 | 90.0% | 78.1% | 17.0% | 4.9% | 0.0% |
| 1 | 0.0% | 7.1% | 92.9% | 0.0% | 0.0% |
| 1 | 15.0% | 13.0% | 87.0% | 0.0% | 0.0% |
| 1 | 30.0% | 24.1% | 75.9% | 0.0% | 0.0% |
| 1 | 50.0% | 47.3% | 52.7% | 0.0% | 0.0% |
| 1 | 70.0% | 75.9% | 24.0% | 0.0% | 0.0% |
| 1 | 90.0% | 97.0% | 3.0% | 0.1% | 0.0% |
| 1.5 | 0.0% | 7.1% | 92.9% | 0.0% | 0.0% |
| 1.5 | 15.0% | 16.0% | 84.0% | 0.0% | 0.0% |
| 1.5 | 30.0% | 31.0% | 69.0% | 0.0% | 0.0% |
| 1.5 | 50.0% | 60.9% | 39.1% | 0.0% | 0.0% |
| 1.5 | 70.0% | 89.7% | 10.3% | 0.0% | 0.0% |
| 1.5 | 90.0% | 99.6% | 0.4% | 0.0% | 0.0% |
| 3 | 0.0% | 7.8% | 92.2% | 0.0% | 0.0% |
| 3 | 15.0% | 22.4% | 77.6% | 0.0% | 0.0% |
| 3 | 30.0% | 49.8% | 50.2% | 0.0% | 0.0% |
| 3 | 50.0% | 87.0% | 13.0% | 0.0% | 0.0% |
| 3 | 70.0% | 99.4% | 0.6% | 0.0% | 0.0% |
| 3 | 90.0% | 100.0% | 0.0% | 0.0% | 0.0% |

## Limits

- **Quiet zones cannot prove moderate fixes quickly.** At 0.3 close calls per day, half of all actions end with too little data, and a real 50% drop is confirmed in only 12% of cases. The app says "not enough data" or "no measurable drop", never "the fix did not work".
- **Small real drops sometimes pass.** A true 15% drop is closed as fixed in 3% to 14% of cases, because by chance it can look like more than 30%. The work item still shows the numbers.
- **The model is simple.** Close calls are assumed to arrive independently at a steady rate. Real sites have shifts, seasons and clusters (one bad day with many stops), which make chance swings larger than this study shows. Exposure hours per day are assumed to stay the same before and after the action.
- This is decision support for a safety team, not a functional safety system and not proof that an area is safe.

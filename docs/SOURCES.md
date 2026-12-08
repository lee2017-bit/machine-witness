# Sources for numbers used in the submission and video

Every number in the Devpost text and the video comes from this list. Each page was opened and the figure matched on 2026-11-24.

| # | Claim as used | Source | Exact wording / value |
|---|---|---|---|
| 1 | 73 U.S. workers died in forklift incidents in 2022 | BLS Census of Fatal Occupational Injuries, series FWU00X8621XX8SN00 ("Forklift, order picker, platform truck--powered", fatalities by primary source), https://data.bls.gov/timeseries/FWU00X8621XX8SN00 | 2018: 85, 2019: 79, 2020: 78, 2021: 70, 2022: 73. The series ends at 2022. |
| 2 | Warehouse workers are injured at twice the private-industry rate (4.4 vs 2.2 per 100 full-time workers, 2025) | BLS, "Employer-Reported Workplace Injuries and Illnesses, 2025", released 2026-11-18, https://www.bls.gov/news.release/osh.nr0.htm | "The rate of injuries fell to 4.4 cases per 100 FTE workers, down from 4.6 in 2024." (warehousing and storage); "Injuries occurred at a rate of 2.2 cases per 100 FTE workers." (private industry) |
| 3 | Employers report only about half of the injuries they are required to report | UK Health and Safety Executive, "Non-fatal injuries at work in Great Britain", updated 2026-10-13, https://www.hse.gov.uk/statistics/causinj/overview.htm | "the level of overall employer reporting of RIDDOR defined non-fatal injuries to employees is estimated at around a half." |
| 4 | OSHA encourages investigating close calls | OSHA, "Incident Investigation", https://www.osha.gov/incident-investigation | "OSHA strongly encourages employers to investigate all incidents in which a worker was hurt, as well as close calls (sometimes called "near misses")…" |
| 5 | OSHA recommends anonymous reporting | OSHA, "Worker Participation", https://www.osha.gov/safety-management/worker-participation | "Include an option for anonymous reporting to reduce fear of reprisal." |
| 6 | ISO 45001 asks organisations to review whether corrective actions worked | ISO 45001:2018, clause 10.2 ("review the effectiveness of any action taken, including corrective action") | Quoted from the standard's text; cite the clause, not a percentage. |
| 7 | Fix check: no-effect fixes closed as "worked" at most 3.5% (first rule 7.8%); 90% drops confirmed at least 83.6% (first rule 78.1%) at 0.6+ close calls a day; wrongly reopened at most 11.6% (17.0%); 300,000 simulated fixes | Own study, `docs/VERIFICATION_STUDY.md`, reproducible with `node tools/study/verification-study.mjs 10000 --md` (seeded) | Worst cases over 0.3, 0.6, 1, 1.5 and 3 close calls a day, 10,000 actions per row, 30 rows per rule. |
| 8 | Demo: 8 of 17 person reports match a machine event; machines 66, people 17; B7 machines 15, people 1 | Fictional demo data, `src/domain/simulate.js` (seeded), shown on the Witness board | Matching rule: within 6 m, up to 2 hours before the report or 15 minutes after (`src/domain/corroborate.js`). |
| 9 | Teamwork Graph connector: first sync accepted 10 of 10 zone logs | Forge development log on the demo site, 2026-12-08 06:04 UTC: `graph connector CREATED {"sent":10,"accepted":10,"rejected":0,"success":true}` | Admin screenshot of the CONNECTED status is in the video (Teamwork Graph scene). |

## Do not use

- "85 deaths and 34,900 serious forklift injuries per year": from OSHA's 1995 proposed rule (60 FR 13782), based on 1981–1990 data.
- "101 fatalities and 94,570 injuries a year": OSHA's 1998 final rule, 1990s data.
- NSC Injury Facts cost figures: nsc.org could not be opened from here; check in a browser before using.
- Dividing HSE's survey count by RIDDOR reports: the two cover different severities.
- Heinrich's 1:29:300 as a fact. It is a 1931 rule of thumb whose original data is lost; the video and Devpost text use it only as an illustration and say so (H. W. Heinrich, *Industrial Accident Prevention*, 1931; background: https://en.wikipedia.org/wiki/Accident_triangle).

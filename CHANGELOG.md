# Changelog

How the Sauti membership model developed. Versions before 1.0 were built and reviewed outside this repository and are recorded here so that the full line of development is visible. From 1.0 onward each change has its own commit.

## 2.0 (27 December 2026)
Changes after an investor review drawing on Ambulex Solutions, Nairobi, and Sauti's own market and regulatory research.
- Product described as a membership in Sauti's emergency dispatch network, with up to four ambulance trips a year included. No insurance wording anywhere on the page. Members are told plainly when a trip is not included. A written legal opinion on how the Insurance Regulatory Authority would treat the membership comes before launch.
- Yearly plan as the main offer: Shs 44,400 a year, with Shs 3,700 a month for those who cannot pay at once. Yearly payers leave only at renewal and have no failed monthly payments.
- Clinician line: unlimited calls to a nurse or clinician, costed per call, which gives members a reason to stay in a year without an emergency.
- New channel: companies buy the yearly plan for their staff, with a volume discount, higher expected use for risky sectors, a sales cost per contract and yearly renewal. Contracts start in month 1.
- New channel: sponsored households, paid by churches, companies and Ugandans abroad, counted apart from paying members because they say nothing about willingness to pay.
- Open commission per sign-up for VHTs, LC1 chairpersons, SACCOs and churches, agreed with the district.
- Motorbike first responders reach the patient first on a share of calls, are paid per response, and avoid some ambulance trips.
- Base case lowered: gatherings sign-up rate 5% (was 8%), telco channel only in the aggressive case, large cities open from month 25. Investors who know Ambulex's scale will judge the base case against it.
- Unit economics, Kampala breakdown, operations, yearly results and monthly figures show the new channels and costs. Five new verification checks.

## 1.9 (15 December 2026)
Changes after a code-level audit of src/engine.js.
- Break-even defined strictly: the first of six consecutive months with a positive operating result. The first positive month and the first of three in a row are also reported.
- Sign-up allocation: saturation made explicit. Gross sign-ups are scaled by the share of the eligible pool not yet signed, and what remains is shared among open tiers by their remaining headroom, with shares summing to one. Results unchanged; the behaviour is now intended and documented rather than implicit.
- Ambulance capacity enforced: each tier holds a share of the standard ambulances, growing slowly, of which only part are free, sized for the busiest hour. Trips beyond that go to backup at a higher cost, count as late, and raise leaving the following month.
- Operational stress factor in the thousand runs: heavier use, dearer trips, fewer free ambulances, busier peaks, costlier backup and more failed payments move together.
- The spread chart is labelled a ranking by squared rank correlation, not a formal variance decomposition.

## 1.8 (15 December 2026)
Changes after a third review, of RESULTS.md.
- Case roles stated: conservative is the downside, base the planning case, aggressive an upside and not a forecast.
- How much to raise: the single case, the typical run and the 80th and 90th percentile side by side, with why they differ.
- Contribution per account (revenue less ambulance trips and finding members) separated from operating result (after every company cost). Fees are netted from revenue and the membership has no refunds.
- Acquisition feasibility: gatherings held and new members by channel each month.

## 1.7 (15 December 2026)
- Greater Kampala breakdown also shows utilization and cost per person covered.
- Market funnel separates access (mobile money wallet), ability to pay and willingness to pay.
- Results readable without running the page: RESULTS.md and monthly CSV files for each case, and the base-case figures written into the page itself.
- Validation table: what each of the four tests has actually shown, with its status. Only verification is complete. The Hospital Sente comparison is labelled a consistency check, not external validation, because the telco rate was set from that same figure. Face validity started with one written review. Calibration awaits the Kampala pre-sale.

## 1.7 (15 December 2026)
- Proof first in greater Kampala: the case run with every other tier closed, and the monthly cost of serving one paying account broken into ambulance trips, dispatch, finding members and overheads.

## 1.6 (15 December 2026)
Changes after an external review of the model.
- Ambulance capacity: only the 276 standard ambulances count, only part of them are free at any moment, and demand is checked at the busiest hour of the day.
- Utilization tested in four settings: low, expected, adverse selection and heavy use.
- Trip cost: night and weekend surcharge, and a share of trips that become long transfers. To be replaced by operator quotations.
- Tiers open only when the tier before them reaches a set number of paying accounts, not just at a planned month.
- Valuation section separates modelled future value from the price investors pay today and the evidence held today.
- The precision of the runs is described as sampling error only.
- Results show people covered next to paying accounts.
- Central question reframed around membership density, emergency use, retention and ambulance capacity.
- Regulatory classification flagged as outside the model and needing legal assessment before launch.

## 1.5 (15 December 2026)
- Price sensitivity: sign-up rates were judged at Shs 3,700 and now move with price (elasticity 0.6, range 0.3 to 1.0), so a dearer plan wins fewer members.
- Members call 1.3 times more than the general population once the trip is prepaid (range 1.0 to 1.8).
- Ambulance check: ambulances kept busy against the 454 standard and non-standard ambulances in Uganda.
- Investor view: annual revenue, value at a revenue multiple, the pre-seed investors' share after the follow-on round, and comparison with the valuation the pre-seed price implies.

## 1.4 (14 December 2026)
- Title changed to "Proposed financial model".

## 1.3 (14 December 2026)
- Sauti contracts existing ambulances and pays per trip: retainers and regional hubs removed. Dispatch stays central in Kampala.
- Funding in stages: a pre-seed at launch and a follow-on round in a set month. The thousand runs now report how often the pre-seed lasts until that round.
- Reinvestment limited by how many field teams can be hired in a month.

## 1.2 (14 December 2026)
- Named cities replaced by four tiers opening in sequence: greater Kampala, large cities, towns with a hospital, rural Uganda.
- No ceiling on membership. The market runs from all adults with an active mobile money wallet, MTN and Airtel together (Bank of Uganda: 24.5 million unique customers).
- Telco channel signs a share of active wallet holders in the open tiers each month, so it grows with the footprint.
- Spouses pay their own plans. A household account covers the payer and about 2.5 dependants.
- Rural trips priced by distance to the nearest capable facility (about Shs 230,000) instead of long transfers to Kampala.
- Churn for members won at gatherings set at 4.5% a month.
- Surplus cash above a reserve reinvested in field teams.

## 1.1 (14 December 2026)
- Public link fixed: GitHub Pages addresses are case-sensitive.

## 1.0 (14 December 2026)
- First version in this repository. A five-year model with a market funnel (TAM, SAM, SOM), a city rollout from greater Kampala, three channels (gatherings, referrals, telco), a household plan, a thousand correlated probabilistic runs, verification checks, an external check against Airtel's Hospital Sente, shareable scenario links and an Excel export.

## Before this repository

### 0.7 (14 December 2026)
- Market section added: greater Kampala defined as Kampala, Wakiso and Mukono (about 6 million people at the 2024 census), where the member numbers come from, why membership levels off at sign-ups divided by churn, and why a faster sales pace needs less cash.

### 0.6 (14 December 2026)
- Wording rewritten in Sauti's own voice. The headline aligned with the base case, with the range of the runs beside it.

### 0.5 (14 December 2026)
- Excel workbook restyled to match the report and linked from the page for download.

### 0.4 (14 December 2026)
- Excel workbook with live formulas (Kampala model): assumptions, 48 monthly rows, summary and sources.

### 0.3 (14 December 2026)
- Calculator replaced by a report: one-paragraph case with editable figures, a thousand-run Monte Carlo with a cash fan chart, a driver tree, a sensitivity ranking, a price and churn grid, graded assumptions and sources.

### 0.2 (13 December 2026)
- The single risk case, which was exaggerated, replaced by a realistic downside and a separate stress test.

### 0.1 (13 December 2026)
- First calculator for a Kampala membership at about Shs 3,700 a month: presets, cohort model with early churn, break-even, funding need and a yearly table.

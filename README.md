# Sauti membership model and simulations

A five-year financial model of a prepaid ambulance membership in Uganda, paid through mobile money and run by Sauti Dispatch Limited.

**Open the model:** https://hillary-arch.github.io/Sauti-membership-model-and-simulations-/

## What it does

Members pay a small monthly fee for an individual or household plan. When an emergency happens, Sauti triages the call and sends a contracted ambulance to the nearest capable hospital. The model follows that business month by month for 60 months and answers three questions: when the service covers its costs, how much money it needs first and how likely that is across the uncertainty in our assumptions.

- **Market funnel** from the 2024 census down to the cities served (TAM, SAM, SOM), with no ceiling on how many join.
- **Tiered rollout** from greater Kampala (Kampala, Wakiso, Mukono) to the large cities, the towns and rural Uganda, with trips priced by distance to the nearest facility.
- **Staged funding**: a pre-seed at launch and a follow-on round in a set month.
- **Reinvestment** of cash above a reserve into more field teams, limited by how many can be hired in a month.
- **Three channels**: community gatherings, referrals and an optional mobile money operator channel.
- **Household plan** covering dependants, with their own ambulance use.
- **A thousand probabilistic runs** with correlated inputs, a cash fan chart and the inputs that drive the spread.
- **Conservative, base and aggressive cases**, each shareable as a link that carries every change.
- **Price sensitivity** of sign-ups, so a dearer plan wins fewer members.
- **Member usage uplift**: members call somewhat more than the general population once the trip is prepaid.
- **Ambulance capacity** enforced at the busiest hour against the 276 standard ambulances in Uganda, with backup trips counted as late.
- **Investor view** of revenue, valuation and the pre-seed stake after the follow-on round.
- **Excel export** of whatever case is on screen.

Every input carries its value, the range used in the runs, an evidence grade and a source.

## Files

| File | Contents |
|---|---|
| `src/engine.js` | The model: inputs, cohort engine, market funnel, probabilistic runs, verification checks. No DOM, runs in Node or the browser. |
| `src/page.js` | The page: tables, charts, scenario links, Excel export. |
| `index.html` | Layout, text and sources. |
| `tests/verify.js` | Runs the verification checks and prints the three cases. |
| `scripts/snapshot.js` | Writes every result to `RESULTS.md` and `results/*.csv`, and the base-case figures into the page, so the outputs can be checked without a browser. |
| `RESULTS.md` | The three cases, the thousand runs, yearly tables and the greater Kampala breakdown, as plain text. |
| `CHANGELOG.md` | Every version of the model and what changed. |

## Check it yourself

```
node tests/verify.js
```

The checks confirm that the model is deterministic, that members add up to everyone who joined when nobody leaves, that no tier exceeds a ceiling when one is set, that a zero price only loses money, that monthly results reconcile to the total, that closed tiers have no members, that reinvestment can be switched off and never exceeds the hiring limit, and that the probabilistic runs reproduce from the same seed.

## Method and validation

The approach follows the ISPOR-SMDM good practice for model transparency and validation (Eddy et al., Value in Health 2012). Verification is complete. A comparison with a published Ugandan mobile money health product is included as a consistency check, not as independent validation. Face validity by an ambulance operator and investors, and calibration against the Kampala pre-sale, are scheduled and will be recorded on the page.

The model is a tool for reasoning about the next five years under stated assumptions. It is not a forecast.

© 2026 Sauti Dispatch Limited.

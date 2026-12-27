/*
 * Sauti membership model: engine
 * A 60-month cohort model of a membership in Sauti's emergency dispatch network,
 * with ambulance trips included up to a yearly limit. It is sold through
 * gatherings, referrals, companies buying for their staff, sponsors and
 * (optionally) a mobile money operator, rolled out across greater Kampala and
 * then other Ugandan cities. Version 2.0.
 *
 * Pure functions, no DOM. Runs in the browser (window.SautiModel) and in Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SautiModel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const T = 60; // months

  /* ---------------------------------------------------------------- areas */
  // Population: 2024 census (UBOS). Availability: 0 to 1, Sauti's estimate of how
  // readily ambulances can be contracted in that city (1 = greater Kampala).
  // Four tiers that open in sequence. Population: 2024 census (UBOS); tiers 2 to 4 are Sauti's split of it.
  // Existing partner ambulances are used and paid per trip; dispatch is central in Kampala.
  // minAmb: partner ambulances under contract in the tier (only matters if a retainer is set).
  // fleet: share of Uganda's standard ambulances that operate in the tier (Sauti's estimate)
  const AREAS = [
    { id: 'tier1', fleet: 0.5, name: 'Tier 1: Greater Kampala (Kampala, Wakiso, Mukono)', pop: 6030000, trip: 150000, minAmb: 10 },
    { id: 'tier2', fleet: 0.15, name: 'Tier 2: Large cities (Jinja, Mbarara, Masaka, Mbale, Arua, Gulu, Hoima, Lira and others)', pop: 2600000, trip: 170000, minAmb: 20 },
    { id: 'tier3', fleet: 0.15, name: 'Tier 3: Municipalities and towns with a hospital', pop: 5000000, trip: 190000, minAmb: 40 },
    { id: 'tier4', fleet: 0.2, name: 'Tier 4: Rural Uganda', pop: 32275417, trip: 230000, minAmb: 120 },
  ];

  /* --------------------------------------------------------------- inputs */
  // [key, label, base, low, high, grade, source, step, group]
  // low/high are the range used in the probabilistic runs. Equal = held fixed.
  const INPUTS = [
    // market
    ['adult', 'Adults aged 18 and over (% of population)', 50, 50, 50, 'Published', 's8', 1, 'Market'],
    ['momo', 'Adults with an active mobile money wallet, MTN and Airtel together (%)', 80, 70, 95, 'Published', 's5', 1, 'Market'],
    ['income', 'Of those, able to pay a monthly plan (%)', 85, 70, 95, 'Estimate', '', 1, 'Market'],
    ['willing', 'Of those able to pay, willing to pay for an ambulance membership at this price (%)', 40, 25, 60, 'Estimate', 's4', 5, 'Market'],
    ['maxPen', 'Ceiling on the share of eligible adults who join (%), 100 = none', 100, 100, 100, 'Decision', '', 1, 'Market'],
    ['natPop', 'Population of Uganda', 45905417, 45905417, 45905417, 'Published', 's8', 1, 'Market'],
    // product
    ['price', 'Individual plan per month (Shs)', 3700, 3700, 3700, 'Published', 's4', 100, 'Product'],
    ['hhPrice', 'Household plan per month (Shs)', 9000, 9000, 9000, 'Estimate', 's4', 500, 'Product'],
    ['elas', 'Price sensitivity of sign-ups (1 = a 10% higher price brings 10% fewer)', 0.6, 0.3, 1, 'Estimate', 's4', 0.1, 'Product'],
    ['hhShare', 'Accounts on the household plan (%)', 30, 15, 45, 'Estimate', '', 1, 'Product'],
    ['hhLives', 'People covered by a household account, payer included (spouses pay their own)', 3.5, 2.5, 4.5, 'Estimate', 's8', 0.5, 'Product'],
    ['fx', 'Exchange rate (Shs per $)', 3800, 3800, 3800, 'Published', '', 50, 'Product'],
    ['vat', 'VAT on membership (%)', 0, 0, 0, 'Quoted', 's7', 18, 'Product'],
    ['momoFee', 'Mobile money collection fee (%)', 2, 1, 3, 'Quoted', 's10', 0.5, 'Product'],
    ['failed', 'Payments that fail in a month, retried while the member stays (%)', 6, 3, 12, 'Estimate', 's10', 1, 'Product'],
    ['annual', 'Accounts that pay once a year instead of monthly (%)', 60, 40, 80, 'Estimate', 's14', 5, 'Product'],
    ['annMonths', 'Yearly plan price, in months of the monthly price (12 = Shs 44,400 for an individual)', 12, 12, 12, 'Decision', 's14', 1, 'Product'],
    ['renew', 'Yearly payers who renew at the end of the year (%)', 65, 50, 80, 'Published', 's6', 1, 'Product'],
    ['tripCap', 'Ambulance trips included per account a year, further trips sent and settled afterwards', 4, 4, 4, 'Decision', 's14', 1, 'Product'],
    // usage and trips
    ['uAdult', 'Trips per 1,000 paying adults a year, set well above recorded rates on purpose', 16, 8, 30, 'Estimate', 's2', 1, 'Usage'],
    ['uDep', 'Trips per 1,000 dependants a year (children, mothers, elderly)', 22, 10, 40, 'Estimate', 's3', 1, 'Usage'],
    ['useMult', 'Members call more than the general population (times)', 1.3, 1, 2.5, 'Estimate', 's2', 0.1, 'Usage'],
    ['tripMult', 'Trip cost multiplier on the tier figures', 1, 0.75, 1.35, 'Published', 's1', 0.05, 'Usage'],
    ['night', 'Trips at night or weekends (%)', 45, 35, 55, 'Estimate', '', 5, 'Usage'],
    ['nightX', 'Night and weekend surcharge (%)', 20, 0, 40, 'Estimate', '', 5, 'Usage'],
    ['xfer', 'Trips that become long transfers to a higher-level hospital (%)', 5, 2, 10, 'Estimate', 's1', 1, 'Usage'],
    ['xferX', 'Cost of a long transfer, times a normal trip', 4, 3, 6, 'Published', 's1', 0.5, 'Usage'],
    ['co', 'Call-outs without transport (% of trips)', 20, 10, 30, 'Estimate', '', 1, 'Usage'],
    ['coc', 'Call-out cost (% of a trip)', 40, 30, 60, 'Estimate', '', 5, 'Usage'],
    ['ambUG', 'Standard ambulances in Uganda that could be contracted', 276, 276, 276, 'Published', 's12', 1, 'Usage'],
    ['ambAvail', 'Share of those free to take a Sauti call at any moment (%)', 40, 25, 60, 'Estimate', '', 5, 'Usage'],
    ['peak', 'Calls at the busiest hour, times the hourly average', 2.5, 2, 3.5, 'Estimate', '', 0.5, 'Usage'],
    ['fleetGrow', 'Growth in ambulances that could be contracted, per year (%)', 10, 0, 20, 'Estimate', '', 1, 'Usage'],
    ['surgeX', 'Cost of a backup trip when contracted partners are full, times a normal trip', 1.5, 1.2, 2.5, 'Estimate', '', 0.1, 'Usage'],
    ['latePen', 'Rise in leaving for each share of trips that miss the response target (1 = 20% late raises churn by 20%)', 1, 0.5, 2, 'Estimate', '', 0.1, 'Usage'],
    ['tpa', 'Trips one ambulance handles per day', 6, 6, 6, 'Estimate', '', 1, 'Usage'],
    ['retainer', 'Monthly retainer per partner ambulance ($), 0 when paid per trip only', 0, 0, 0, 'Decision', '', 25, 'Usage'],
    // first responders on motorbikes
    ['frOn', 'First responders on motorbikes reach the patient first (1 = yes)', 1, 1, 1, 'Decision', 's15', 1, 'Responders'],
    ['frShare', 'Calls where a responder arrives first (%)', 40, 20, 60, 'Estimate', 's15', 5, 'Responders'],
    ['frAvoid', 'Of those, calls that need no ambulance after the responder stabilises the patient (%)', 15, 5, 30, 'Estimate', 's15', 1, 'Responders'],
    ['frPay', 'Pay per response (Shs)', 20000, 20000, 20000, 'Decision', '', 1000, 'Responders'],
    // clinician line
    ['nurseOn', 'Unlimited calls to a nurse or clinician included (1 = yes)', 1, 1, 1, 'Decision', 's14', 1, 'Clinician line'],
    ['nurse', 'Calls to the clinician line per 1,000 accounts a month', 40, 20, 80, 'Estimate', 's14', 5, 'Clinician line'],
    ['nurseCost', 'Cost of one clinician call: clinician time and minutes ($)', 0.6, 0.4, 1, 'Estimate', '', 0.1, 'Clinician line'],
    ['nurseRet', 'Fall in leaving because members use the service in a year without an emergency (%)', 10, 0, 20, 'Estimate', 's14', 1, 'Clinician line'],
    // gatherings channel
    ['t1', 'Field teams in month 1', 4, 4, 4, 'Decision', '', 1, 'Gatherings'],
    ['t6', 'Field teams by month 6', 10, 10, 10, 'Decision', '', 1, 'Gatherings'],
    ['t12', 'Field teams by month 12', 20, 20, 20, 'Decision', '', 1, 'Gatherings'],
    ['t24', 'Field teams by month 24', 30, 30, 30, 'Decision', '', 1, 'Gatherings'],
    ['t60', 'Field teams by month 60', 40, 40, 40, 'Decision', '', 1, 'Gatherings'],
    ['gpw', 'Gatherings per team per week', 5, 3, 7, 'Estimate', '', 1, 'Gatherings'],
    ['attend', 'People reached per gathering', 200, 100, 350, 'Estimate', '', 10, 'Gatherings'],
    ['conv', 'Share who sign up (%)', 5, 2, 12, 'Estimate', 's9', 0.5, 'Gatherings'],
    ['gCost', 'Cost of a gathering: transport, host, materials ($)', 20, 10, 40, 'Estimate', '', 5, 'Gatherings'],
    ['comm', 'Commission per sign-up to a VHT, LC1 chair, SACCO or church, agreed openly with the district ($)', 0.5, 0.5, 0.5, 'Decision', 's14', 0.1, 'Gatherings'],
    ['teamCost', 'Monthly cost of a field team of three ($)', 900, 750, 1200, 'Estimate', '', 50, 'Gatherings'],
    ['chG', 'Members leaving per month, gatherings (%)', 4.5, 3, 7, 'Published', 's6', 0.5, 'Gatherings'],
    // referrals
    ['refRate', 'Members who bring in a new member each month (%)', 1, 0.3, 2, 'Estimate', '', 0.1, 'Referrals'],
    ['refCost', 'Reward per referred member ($)', 0.5, 0.5, 0.5, 'Decision', '', 0.1, 'Referrals'],
    ['chR', 'Members leaving per month, referrals (%)', 4, 3, 6, 'Estimate', 's6', 0.5, 'Referrals'],
    // companies buying memberships for their staff
    ['coOn', 'Companies channel on (1 = yes)', 1, 1, 1, 'Decision', 's14', 1, 'Companies'],
    ['coStart', 'First company contracts in month', 1, 1, 1, 'Decision', 's14', 1, 'Companies'],
    ['coDeals', 'New company contracts a month', 2, 1, 4, 'Estimate', 's14', 0.5, 'Companies'],
    ['coStaff', 'Staff per contract', 150, 50, 400, 'Estimate', '', 10, 'Companies'],
    ['coDisc', 'Volume discount on the yearly plan (%)', 10, 10, 10, 'Decision', '', 1, 'Companies'],
    ['coRisk', 'Ambulance use by staff, times an individual member (higher in construction and factories)', 1.25, 1, 1.6, 'Estimate', '', 0.05, 'Companies'],
    ['coSale', 'Sales cost per contract ($)', 300, 150, 600, 'Estimate', '', 50, 'Companies'],
    ['coRenew', 'Company contracts renewed each year (%)', 80, 65, 90, 'Estimate', '', 1, 'Companies'],
    // sponsored households, counted apart because they say nothing about willingness to pay
    ['spon', 'Households sponsored a month by churches, companies and Ugandans abroad', 100, 0, 300, 'Estimate', 's14', 10, 'Sponsors'],
    ['sponCost', 'Cost of finding and registering a sponsored household ($)', 0.5, 0.25, 1, 'Estimate', '', 0.25, 'Sponsors'],
    ['sponRenew', 'Sponsorships renewed each year (%)', 50, 30, 70, 'Estimate', '', 1, 'Sponsors'],
    // telco channel
    ['tOn', 'Telco channel on (1 = yes)', 0, 0, 0, 'Decision', '', 1, 'Telco'],
    ['tStart', 'Telco channel starts in month', 12, 12, 12, 'Decision', '', 1, 'Telco'],
    ['tRamp', 'Months for the telco channel to reach full volume', 6, 3, 9, 'Estimate', '', 1, 'Telco'],
    ['tRate', 'Active wallet holders in open tiers who sign up each month (%)', 0.5, 0.2, 1, 'Published', 's11', 0.05, 'Telco'],
    ['tShare', 'Telco share of telco-channel revenue (%)', 30, 20, 40, 'Estimate', '', 1, 'Telco'],
    ['tCac', 'Marketing cost per telco sign-up ($)', 0.5, 0.25, 1, 'Estimate', '', 0.25, 'Telco'],
    ['chT', 'Members leaving per month, telco (%)', 5.5, 4, 8, 'Estimate', 's6', 0.5, 'Telco'],
    ['early', 'Early leaving, months 1 to 3 (times the steady rate)', 2, 1.5, 3, 'Estimate', '', 0.5, 'Retention'],
    // operations
    ['seat', 'Calls a day one dispatch seat handles', 30, 30, 30, 'Estimate', '', 1, 'Operations'],
    ['dps', 'Dispatchers per seat, around the clock', 5, 5, 5, 'Estimate', '', 1, 'Operations'],
    ['cps', 'Triage clinicians per seat', 3, 3, 3, 'Estimate', '', 1, 'Operations'],
    ['dSal', 'Dispatcher pay per month ($)', 350, 300, 450, 'Estimate', '', 25, 'Operations'],
    ['cSal', 'Triage clinician pay per month ($)', 600, 500, 800, 'Estimate', '', 25, 'Operations'],
    ['mps', 'Accounts per support agent', 15000, 10000, 20000, 'Estimate', '', 1000, 'Operations'],
    ['sSal', 'Support agent pay per month ($)', 300, 250, 400, 'Estimate', '', 25, 'Operations'],
    ['core', 'Core team per month at launch ($)', 11000, 9500, 14000, 'Estimate', '', 500, 'Operations'],
    ['coreStep', 'Added management per 100,000 accounts per month ($)', 3000, 2000, 5000, 'Estimate', '', 500, 'Operations'],
    ['tech', 'Technology base per month ($)', 2000, 1500, 3000, 'Estimate', '', 100, 'Operations'],
    ['techM', 'Technology per account per month ($)', 0.004, 0.003, 0.006, 'Estimate', '', 0.001, 'Operations'],
    ['ovh', 'Office, legal, compliance, brand per month ($)', 4500, 3500, 6500, 'Estimate', '', 100, 'Operations'],
    ['gate', 'A tier opens only once the tier before it has this many paying accounts', 20000, 20000, 20000, 'Decision', '', 5000, 'Operations'],
    ['cityLaunch', 'One-off cost of opening a tier: partner contracts, local launch ($)', 15000, 8000, 30000, 'Estimate', '', 1000, 'Operations'],
    ['cityOps', 'Partner and field coordinator per open tier, per month ($)', 800, 600, 1200, 'Estimate', '', 50, 'Operations'],
    // finance
    ['maxHire', 'Most field teams that can be added in a month', 10, 10, 10, 'Decision', '', 1, 'Finance'],
    ['r2On', 'Follow-on round (1 = yes)', 1, 1, 1, 'Decision', '', 1, 'Finance'],
    ['r2Month', 'Follow-on round arrives in month', 15, 15, 15, 'Decision', '', 1, 'Finance'],
    ['r2Amt', 'Follow-on round ($)', 1000000, 1000000, 1000000, 'Decision', '', 50000, 'Finance'],
    ['reinv', 'Reinvest surplus cash in field teams (1 = yes)', 1, 1, 1, 'Decision', '', 1, 'Finance'],
    ['buffer', 'Cash kept in reserve, in months of running costs', 6, 6, 6, 'Decision', '', 1, 'Finance'],
    ['reinvPace', 'Share of the surplus above the reserve spent each month (%)', 10, 10, 10, 'Decision', '', 1, 'Finance'],
    ['seedStake', 'Share of the company sold in the pre-seed (%)', 5, 5, 5, 'Decision', '', 0.5, 'Finance'],
    ['multiple', 'Valuation as a multiple of annual revenue', 3, 2, 5, 'Estimate', '', 0.5, 'Finance'],
    ['tax', 'Corporate income tax (%)', 30, 30, 30, 'Quoted', '', 1, 'Finance'],
    ['fund', 'Pre-seed round ($)', 315000, 315000, 315000, 'Quoted', '', 5000, 'Finance'],
  ];

  const BASE = {};
  INPUTS.forEach(r => { BASE[r[0]] = r[2]; });
  // opening month per area (0 = not opened in the 60 months); Kampala opens at 1
  // opening month per tier (0 = not opened in the 60 months)
  const BASE_OPEN = { tier1: 1, tier2: 25, tier3: 37, tier4: 49 };

  const SCENARIOS = {
    conservative: {
      label: 'Conservative',
      v: { t1: 3, t6: 6, t12: 10, t24: 15, t60: 20, conv: 3, tOn: 0, hhShare: 25, chG: 6, chR: 5, reinv: 0, r2Month: 18, r2Amt: 500000, coDeals: 1, spon: 50, annual: 45, renew: 55 },
      open: { tier1: 1, tier2: 37, tier3: 0, tier4: 0 },
    },
    base: { label: 'Base', v: {}, open: Object.assign({}, BASE_OPEN) },
    aggressive: {
      label: 'Aggressive',
      v: { t1: 6, t6: 20, t12: 45, t24: 70, t60: 90, conv: 8, tOn: 1, tStart: 9, tRamp: 6, tRate: 0.5, refRate: 1.5, r2Month: 12, r2Amt: 1500000, maxHire: 15, coDeals: 4, spon: 200, annual: 70, renew: 72 },
      open: { tier1: 1, tier2: 13, tier3: 25, tier4: 37 },
    },
  };

  function scenario(name) {
    const s = SCENARIOS[name] || SCENARIOS.base;
    return { v: Object.assign({}, BASE, s.v), open: Object.assign({}, BASE_OPEN, s.open) };
  }

  /* ------------------------------------------------------------- helpers */
  function teamsAt(v, t) {
    const pts = [[1, v.t1], [6, v.t6], [12, v.t12], [24, v.t24], [60, v.t60]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, ya] = pts[i], [b, yb] = pts[i + 1];
      if (t <= b) return Math.round(ya + (yb - ya) * (t - a) / (b - a));
    }
    return v.t60;
  }
  function telcoAt(v, t, walletsOpen) {
    if (!v.tOn || t < v.tStart) return 0;
    const k = Math.min(1, (t - v.tStart + 1) / Math.max(1, v.tRamp));
    return walletsOpen * v.tRate / 100 * k;
  }
  function raised(v, t) { return v.fund + (v.r2On && t >= v.r2Month ? v.r2Amt : 0); }
  function eligible(v, pop) { return pop * v.adult / 100 * v.momo / 100 * v.income / 100; }

  /* --------------------------------------------------------------- engine */
  // Each area tracks five channels; each channel tracks cohorts by age
  // (joined this month, 1, 2, 3 months, older) so early leaving can differ.
  // Channels: 0 gatherings, 1 referrals, 2 telco, 3 companies (staff memberships), 4 sponsored households.
  const CHN = ['Gatherings', 'Referrals', 'Telco', 'Companies', 'Sponsored'];
  function channels(v) {
    const a = v.annual / 100;
    const yearly = r => 1 - Math.pow(Math.max(0.0001, Math.min(1, r / 100)), 1 / 12); // yearly renewal as a monthly leaving rate
    const annM = yearly(v.renew);
    const ret = v.nurseOn ? 1 - v.nurseRet / 100 : 1; // a clinician line gives members a reason to stay
    // monthly payers leave at the channel rate (higher in the first three months); yearly payers only at renewal
    const mix = c => ({ rate: ((1 - a) * c / 100 + a * annM) * ret, early: ((1 - a) * Math.min(0.95, c / 100 * v.early) + a * annM) * ret });
    const hhYr = v.hhPrice * v.annMonths, inYr = v.price * v.annMonths;
    const netMonthly = ((1 - v.hhShare / 100) * v.price + v.hhShare / 100 * v.hhPrice) / v.fx / (1 + v.vat / 100) * (1 - v.momoFee / 100 - v.failed / 100);
    const netYearly = ((1 - v.hhShare / 100) * inYr + v.hhShare / 100 * hhYr) / 12 / v.fx / (1 + v.vat / 100) * (1 - v.momoFee / 100);
    const net = (1 - a) * netMonthly + a * netYearly;
    const lives = (1 - v.hhShare / 100) + v.hhShare / 100 * v.hhLives;
    const capYr = x => Math.min(x, v.tripCap); // included trips; above the limit trips are still sent and settled afterwards
    const hhTrips = (v.uAdult + (v.hhLives - 1) * v.uDep) / 1000 * v.useMult;
    const trips = ((1 - v.hhShare / 100) * v.uAdult / 1000 * v.useMult + v.hhShare / 100 * hhTrips);
    const coM = yearly(v.coRenew) * ret, spM = yearly(v.sponRenew) * ret;
    return [
      Object.assign(mix(v.chG), { net, lives, trips: capYr(trips), sat: true }),
      Object.assign(mix(v.chR), { net, lives, trips: capYr(trips), sat: true }),
      Object.assign(mix(v.chT), { net: net * (1 - v.tShare / 100), lives, trips: capYr(trips), sat: true }),
      { rate: coM, early: coM, net: inYr * (1 - v.coDisc / 100) / 12 / v.fx / (1 + v.vat / 100), lives: 1, trips: capYr(v.uAdult / 1000 * v.useMult * v.coRisk), sat: false },
      { rate: spM, early: spM, net: hhYr / 12 / v.fx / (1 + v.vat / 100) * (1 - v.momoFee / 100), lives: v.hhLives, trips: capYr(hhTrips), sat: false },
    ];
  }
  function run(v, open, opts) {
    opts = opts || {};
    const keep = opts.keep !== false;
    const areas = AREAS;
    const A = areas.length, CH = 5;
    const CHS = channels(v);
    const chRate = CHS.map(c => Math.min(0.95, c.rate));
    const chEarly = CHS.map(c => Math.min(0.95, c.early));
    const caps = areas.map(a => eligible(v, a.pop) * v.maxPen / 100);
    // state[a][c] = [y0, y1, y2, y3, old]
    const S = areas.map(() => CHS.map(() => [0, 0, 0, 0, 0]));
    const net = CHS[0].net;
    const livesPerAcct = CHS[0].lives;
    const tripsPerAcctYr = CHS[0].trips;
    // sign-up rates were judged at Shs 3,700; other prices move them by the price sensitivity
    const priceMult = Math.pow(3700 / Math.max(1, v.price), v.elas);
    const avoid = v.frOn ? 1 - v.frShare / 100 * v.frAvoid / 100 : 1; // responders stabilise some patients who then need no ambulance
    const R = keep ? [] : null;
    const preList = [];
    let lateFrac = 0;
    let cum = 0, low = 0, carry = 0, be = null, prevTotal = 0, peakNeedMonth = 0, prevCost = 0, prevTeams = v.t1, seedOut = null, lowRaised = Infinity;
    let totals = { rev: 0 };
    const accts = new Array(A).fill(0);

    // a tier opens at its planned month, or later if the tier before it has not yet reached the readiness threshold
    const planned = open; open = {}; areas.forEach(a => { open[a.id] = 0; });
    for (let t = 1; t <= T; t++) {
      for (let a = 0; a < A; a++) {
        const id = areas[a].id;
        if (open[id] || !planned[id] || t < planned[id]) continue;
        if (a === 0 || (open[areas[a - 1].id] && accts[a - 1] >= v.gate)) open[id] = t;
      }
      // 1. age existing cohorts; late ambulances last month push leaving up
      const pen = 1 + v.latePen * lateFrac;
      for (let a = 0; a < A; a++) for (let c = 0; c < CH; c++) {
        const s = S[a][c], rc = Math.min(0.95, chRate[c] * pen), re = Math.min(0.95, chEarly[c] * pen);
        const old = (s[3] + s[4]) * (1 - rc);
        s[3] = s[2] * (1 - re);
        s[2] = s[1] * (1 - re);
        s[1] = s[0] * (1 - re);
        s[4] = old; s[0] = 0;
      }
      // households counted for saturation: the channels that draw on the general eligible pool
      for (let a = 0; a < A; a++) { let m = 0; for (let c = 0; c < CH; c++) if (CHS[c].sat) for (let k = 0; k < 5; k++) m += S[a][c][k]; accts[a] = m; }
      // 2. gross sign-ups by channel
      // reinvestment: surplus above the reserve funds extra field teams this month
      const perTeam = v.teamCost + v.gpw * 52 / 12 * v.gCost;
      const surplus = raised(v, t) + cum - v.buffer * prevCost;
      const plan = teamsAt(v, t);
      let extra = v.reinv && t > 1 && surplus > 0 ? Math.floor(surplus * v.reinvPace / 100 / perTeam) : 0;
      extra = Math.max(0, Math.min(extra, prevTeams + v.maxHire - plan));
      const teams = plan + extra;
      prevTeams = teams;
      let walletsOpen = 0;
      for (let a = 0; a < A; a++) { const om = open[areas[a].id]; if (om && t >= om) walletsOpen += areas[a].pop * v.adult / 100 * v.momo / 100; }
      const gGross = teams * v.gpw * 52 / 12 * v.attend * v.conv / 100 * priceMult;
      const rGross = prevTotal * v.refRate / 100;
      const tGross = telcoAt(v, t, walletsOpen) * priceMult;
      const deals = v.coOn && t >= v.coStart ? v.coDeals : 0;
      const cGross = deals * v.coStaff;
      const sGross = v.spon;
      const gross = [gGross, rGross, tGross];
      // 3. saturation and allocation. Deliberate: as members take up more of the eligible pool in the open tiers,
      // the next sign-up gets harder to find, so gross sign-ups are scaled by the share of that pool still unsigned.
      // What remains is then shared among the open tiers in proportion to each tier's remaining headroom.
      // Company staff and sponsored households are contracted in greater Kampala and are not scaled.
      let capOpen = 0, headOpen = 0; const head = new Array(A).fill(0); let openCount = 0;
      for (let a = 0; a < A; a++) {
        const om = open[areas[a].id];
        if (om && t >= om) { capOpen += caps[a]; head[a] = Math.max(0, caps[a] - accts[a]); headOpen += head[a]; openCount++; }
      }
      const saturation = capOpen ? headOpen / capOpen : 0; // share of the eligible pool not yet signed
      const newBy = [0, 0, 0, 0, 0];
      for (let a = 0; a < A; a++) {
        if (!head[a]) continue;
        const share = head[a] / headOpen; // shares across tiers sum to one
        for (let c = 0; c < 3; c++) { const n = gross[c] * saturation * share; S[a][c][0] += n; newBy[c] += n; }
      }
      S[0][3][0] += cGross; newBy[3] = cGross;
      S[0][4][0] += sGross; newBy[4] = sGross;
      // 4. members after joining
      const acctCh = [0, 0, 0, 0, 0];
      let total = 0, lives = 0, rev = 0;
      const tripsA = new Array(A).fill(0);
      for (let a = 0; a < A; a++) {
        let m = 0;
        for (let c = 0; c < CH; c++) {
          const x = S[a][c].reduce((p, q) => p + q, 0);
          acctCh[c] += x; m += x; lives += x * CHS[c].lives; rev += x * CHS[c].net; tripsA[a] += x * CHS[c].trips / 12;
        }
        accts[a] = m; total += m;
      }
      // 6. trips and ambulances by area
      let trips = 0, tripCost = 0, amb = 0, retain = 0, late = 0, surgeC = 0, callsAll = 0;
      for (let a = 0; a < A; a++) {
        const om = open[areas[a].id];
        if (!om || t < om) continue;
        callsAll += tripsA[a];
        const tr = tripsA[a] * avoid;
        trips += tr;
        const tripShs = v['trip_' + areas[a].id] !== undefined ? v['trip_' + areas[a].id] : areas[a].trip;
        // one average trip: base price, raised by night and weekend surcharges and by the share that become long transfers
        const tripUSD = tripShs * v.tripMult / v.fx * (1 + v.night / 100 * v.nightX / 100) * (1 + v.xfer / 100 * (v.xferX - 1));
        // capacity: contracted partners in the tier, free share, trips per day, sized for the busiest hour
        const fleet = v.ambUG * areas[a].fleet * Math.pow(1 + v.fleetGrow / 100, (t - 1) / 12) * v.ambAvail / 100;
        const capTr = fleet * v.tpa * 365 / 12 / v.peak;
        const over = Math.max(0, tr - capTr); // trips beyond contracted capacity go to backup, late and dearer
        late += over;
        const unit = tripUSD * (1 + v.co / 100 * v.coc / 100);
        tripCost += (tr - over) * unit + over * unit * v.surgeX;
        surgeC += over * unit * (v.surgeX - 1);
        const cpdA = tr * (1 + v.co / 100) * 12 / 365;
        const n = Math.max(areas[a].minAmb, Math.ceil(cpdA / v.tpa));
        amb += n; retain += n * v.retainer;
      }
      lateFrac = trips ? late / trips : 0;
      // every emergency call is answered and triaged, including those a responder resolves
      const calls = callsAll * (1 + v.co / 100);
      const cpd = calls * 12 / 365;
      const frResp = v.frOn ? calls * v.frShare / 100 : 0;
      const frC = frResp * v.frPay / v.fx;
      const nurseCalls = v.nurseOn ? total * v.nurse / 1000 : 0;
      const nurseC = nurseCalls * v.nurseCost;
      const seats = Math.max(1, Math.ceil(cpd / v.seat));
      const disp = seats * v.dps, clin = seats * v.cps, sup = Math.max(1, Math.ceil(total / v.mps));
      const coreC = v.core + v.coreStep * total / 100000;
      const team = coreC + disp * v.dSal + clin * v.cSal + sup * v.sSal;
      const techC = v.tech + v.techM * total;
      let cityC = 0;
      for (let a = 0; a < A; a++) {
        const om = open[areas[a].id];
        if (!om) continue;
        if (t === om) cityC += v.cityLaunch;
        if (t >= om) cityC += v.cityOps;
      }
      const fieldC = teams * v.teamCost + teams * v.gpw * 52 / 12 * v.gCost;
      const acqC = fieldC + newBy[0] * v.comm + newBy[1] * v.refCost + newBy[2] * v.tCac + deals * v.coSale + newBy[4] * v.sponCost;
      const careC = frC + nurseC;
      const pre = rev - tripCost - retain - team - techC - v.ovh - cityC - acqC - careC;
      prevCost = tripCost + retain + team + techC + v.ovh + cityC + acqC + careC;
      let tx = 0;
      if (pre > 0) { const tb = Math.max(0, pre - carry); tx = tb * v.tax / 100; }
      carry = Math.max(0, carry - pre);
      const p = pre - tx;
      cum += p; if (cum < low) { low = cum; peakNeedMonth = t; }
      if (seedOut === null && v.fund + cum < 0) seedOut = t;
      lowRaised = Math.min(lowRaised, raised(v, t) + cum);
      preList.push(pre);
      totals.rev += rev;
      prevTotal = acctCh[0] + acctCh[1] + acctCh[2] + acctCh[3];
      if (keep) R.push({
        t, saturation, teams, extra, gross: gGross + rGross + tGross, newG: newBy[0], newR: newBy[1], newT: newBy[2], newC: newBy[3], newS: newBy[4], deals,
        accts: total, aG: acctCh[0], aR: acctCh[1], aT: acctCh[2], aC: acctCh[3], aS: acctCh[4], paying: total - acctCh[4], lives, open: openCount,
        rev, revS: acctCh[4] * CHS[4].net, trips, late, lateFrac, surgeC, cpd, frResp, frC, nurseCalls, nurseC, careC, tripCost, retain, amb, seats, disp, clin, sup, team, techC, ovh: v.ovh, cityC, fieldC, acqC,
        pre, tx, p, cum, cash: raised(v, t) + cum, byArea: accts.slice(),
      });
    }
    // break-even milestones: the first month of k consecutive months with a positive operating result (from month 4)
    const run = k => { for (let t = 4; t <= T - k + 1; t++) { let ok = true; for (let j = 0; j < k; j++) if (!(preList[t - 1 + j] > 0)) { ok = false; break; } if (ok) return t; } return null; };
    const be1 = run(1), be3 = run(3), be6 = run(6);
    be = be6; // headline: six consecutive positive months
    return { be1, be3, be6, opened: Object.assign({}, open), priceMult, R, be, need: -low, needMonth: peakNeedMonth, seedOut, lowRaised, cum, net, livesPerAcct, tripsPerAcctYr, caps, CHS, avoid };
  }

  /* --------------------------------------------------------------- market */
  function market(v, open, res) {
    const nat = v.natPop;
    const payersNat = eligible(v, nat);
    const livesNat = nat * v.momo / 100;
    const inModel = AREAS.filter(a => open[a.id]);
    const popSAM = inModel.reduce((s, a) => s + a.pop, 0);
    const payersSAM = eligible(v, popSAM);
    const livesSAM = popSAM * v.momo / 100;
    const ceiling = payersSAM * v.maxPen / 100;
    const last = res && res.R ? res.R[T - 1] : null;
    return { nat, payersNat, livesNat, popSAM, payersSAM, livesSAM, ceiling, somAccts: last ? last.accts : null, somLives: last ? last.lives : null };
  }

  /* ---------------------------------------------------------- uncertainty */
  // Seeded generator so a set of runs can be reproduced.
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function normal(r) { let u = 0, w = 0; while (u === 0) u = r(); while (w === 0) w = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * w); }
  function ncdf(x) { // Abramowitz and Stegun 7.1.26
    const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2);
    return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
  }
  function tri(a, b, c, u) {
    if (c <= a) return b;
    const f = (b - a) / (c - a);
    return u < f ? a + Math.sqrt(u * (c - a) * (b - a)) : c - Math.sqrt((1 - u) * (c - a) * (c - b));
  }
  // Inputs drawn in the runs (decisions such as price, team plan, opening months stay fixed).
  const UNCERTAIN = INPUTS.filter(r => r[3] !== r[4] && r[5] !== 'Decision').map(r => r[0]);
  // inputs of a switched-off channel are not varied
  const OFF = { tOn: ['tRamp', 'tRate', 'tShare', 'tCac', 'chT'], coOn: ['coDeals', 'coStaff', 'coRisk', 'coSale', 'coRenew'], frOn: ['frShare', 'frAvoid'], nurseOn: ['nurse', 'nurseCost', 'nurseRet'] };
  function activeUncertain(v) { return UNCERTAIN.filter(k => !Object.keys(OFF).some(sw => !v[sw] && OFF[sw].includes(k))); }
  // Linked inputs: a stronger product shows up as both more sign-ups and fewer leavers.
  // Gaussian copula with correlation rho between the shared "fit" factor and each linked input.
  const LINKED = { conv: +1, tRate: +1, chG: -1, chR: -1, chT: -1, refRate: +1, renew: +1, coDeals: +1 };
  // Operational stress: heavier use, dearer trips, fewer free ambulances, busier peaks and costlier backup tend to come together.
  const STRESS = { useMult: +1, tripMult: +1, ambAvail: -1, peak: +1, surgeX: +1, failed: +1 };

  function simulate(v, open, n, seed, rho) {
    n = n || 1000; rho = rho === undefined ? 0.5 : rho;
    const r = rng(seed || 20261214);
    const keys = activeUncertain(v);
    const lo = {}, hi = {};
    INPUTS.forEach(x => { lo[x[0]] = Math.min(x[3], v[x[0]]); hi[x[0]] = Math.max(x[4], v[x[0]]); });
    const draws = keys.map(() => new Float64Array(n));
    const out = { be: new Float64Array(n), need: new Float64Array(n), a24: new Float64Array(n), a60: new Float64Array(n), seedOut: new Float64Array(n), lowRaised: new Float64Array(n), cash: [] };
    for (let i = 0; i < n; i++) {
      const fit = normal(r), stress = normal(r);
      const w = Object.assign({}, v);
      keys.forEach((k, j) => {
        let z = normal(r);
        if (LINKED[k]) z = LINKED[k] * (rho * fit) + Math.sqrt(1 - rho * rho) * z;
        else if (STRESS[k]) z = STRESS[k] * (rho * stress) + Math.sqrt(1 - rho * rho) * z;
        const u = ncdf(z);
        w[k] = tri(lo[k], v[k], hi[k], u);
        draws[j][i] = w[k];
      });
      const s = run(w, open, { keep: true });
      out.be[i] = s.be || 99; out.need[i] = s.need;
      out.a24[i] = s.R[23].accts; out.a60[i] = s.R[T - 1].accts; out.seedOut[i] = s.seedOut || 99; out.lowRaised[i] = s.lowRaised;
      out.cash.push(s.R.map(x => x.cash));
    }
    out.keys = keys; out.draws = draws; out.n = n;
    return out;
  }
  function quantile(arr, p) { const a = Array.from(arr).sort((x, y) => x - y); return a[Math.floor(p * (a.length - 1))]; }
  function ranks(a) { const idx = Array.from(a, (x, i) => i).sort((i, j) => a[i] - a[j]); const r = new Float64Array(a.length); idx.forEach((k, i) => { r[k] = i; }); return r; }
  function spearman(x, y) {
    const rx = ranks(x), ry = ranks(y), n = x.length; let mx = 0, my = 0;
    for (let i = 0; i < n; i++) { mx += rx[i]; my += ry[i]; } mx /= n; my /= n;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { const dx = rx[i] - mx, dy = ry[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
  }
  // Share of the spread in an outcome that each input accounts for (squared rank correlation, normalised).
  function drivers(sim, outcome) {
    const y = sim[outcome];
    const rs = sim.keys.map((k, j) => ({ k, r: spearman(sim.draws[j], y) }));
    const tot = rs.reduce((s, x) => s + x.r * x.r, 0) || 1;
    return rs.map(x => ({ k: x.k, r: x.r, share: x.r * x.r / tot })).sort((a, b) => b.share - a.share);
  }

  /* ---------------------------------------------------------- verification */
  function verify() {
    const tests = [];
    const ok = (name, pass, detail) => tests.push({ name, pass: !!pass, detail });
    const b = scenario('base');
    // 1 determinism
    const r1 = run(b.v, b.open), r2 = run(b.v, b.open);
    ok('The same inputs always give the same result', r1.cum === r2.cum && r1.be === r2.be);
    // 2 conservation with no churn and no ceiling
    {
      const v = Object.assign({}, b.v, { chG: 0, chR: 0, chT: 0, renew: 100, coRenew: 100, sponRenew: 100, maxPen: 100000, refRate: 0, reinv: 0 });
      const r = run(v, b.open); const joined = r.R.reduce((s, x) => s + x.newG + x.newR + x.newT + x.newC + x.newS, 0);
      ok('With no leaving and no ceiling, members equal everyone who joined', Math.abs(joined - r.R[T - 1].accts) < 1e-6 * joined, `${Math.round(joined)} joined, ${Math.round(r.R[T - 1].accts)} members`);
    }
    // 3 ceiling respected
    {
      const v = Object.assign({}, b.v, { t1: 200, t6: 200, t12: 200, t24: 200, t60: 200, conv: 20, maxPen: 20 });
      const r = run(v, b.open); let breach = 0;
      r.R.forEach(x => x.byArea.forEach((m, a) => { if (m - (a === 0 ? x.aC + x.aS : 0) > r.caps[a] * 1.000001) breach++; }));
      ok('With a ceiling set, no tier ever exceeds it, even with 200 teams', breach === 0);
    }
    // 4 zero price means no revenue
    {
      const v = Object.assign({}, b.v, { price: 0, hhPrice: 0 });  // yearly, company and sponsored prices follow the monthly prices
      const r = run(v, b.open); let rising = false; for (let i = 1; i < T; i++) if (r.R[i].cum > r.R[i - 1].cum + 1e-9) rising = true;
      ok('At a price of zero, cash only ever falls', !rising);
    }
    // 5 monthly totals reconcile
    {
      const sumP = r1.R.reduce((s, x) => s + x.p, 0);
      ok('Monthly results add up to the cumulative result', Math.abs(sumP - r1.cum) < 1e-6);
    }
    // 6 nothing happens in closed cities
    {
      const r = run(b.v, b.open); const idx = AREAS.findIndex(a => a.id === 'tier4');
      ok('No members in a tier before it opens', r.R.slice(0, b.open.tier4 - 1).every(x => x.byArea[idx] === 0));
    }
    // 7 telco off means no telco members
    { const r = run(Object.assign({}, b.v, { tOn: 0 }), b.open); ok('With the telco channel off, there are no telco members', r.R.every(x => x.aT === 0)); }
    { const r = run(Object.assign({}, b.v, { coOn: 0, spon: 0 }), b.open); ok('With companies and sponsors off, there are no company or sponsored accounts', r.R.every(x => x.aC === 0 && x.aS === 0)); }
    { const r = run(b.v, b.open); ok('Sponsored households are kept apart from paying accounts', r.R.every(x => Math.abs(x.paying + x.aS - x.accts) < 1e-6)); }
    { const on = run(b.v, b.open), off = run(Object.assign({}, b.v, { frOn: 0 }), b.open); ok('First responders avoid some ambulance trips and add their own pay', on.R[23].trips < off.R[23].trips && on.R[23].frC > 0 && off.R[23].frC === 0); }
    { const hi = run(Object.assign({}, b.v, { annual: 80 }), b.open), lo = run(Object.assign({}, b.v, { annual: 20 }), b.open); ok('More yearly payers means fewer members leaving', hi.R[35].accts > lo.R[35].accts); }
    { const r = run(Object.assign({}, b.v, { reinv: 0 }), b.open); ok('With reinvestment off, no extra teams are hired', r.R.every(x => x.extra === 0)); }
    { const a = scenario('aggressive'); const r = run(a.v, a.open); let bad = 0; for (let i = 1; i < T; i++) if (r.R[i].extra > 0 && r.R[i].teams - r.R[i - 1].teams > a.v.maxHire) bad++; ok('Reinvestment never adds more teams in a month than the hiring limit', bad === 0); }
    // 8 monotonic in price (more price, more cash, all else equal)
    {
      const lo = run(Object.assign({}, b.v, { price: 3000, elas: 0 }), b.open).cum, hi = run(Object.assign({}, b.v, { price: 4500, elas: 0 }), b.open).cum;
      ok('With sign-ups held fixed, a higher price gives more cash', hi > lo);
    }
    { const lo = run(Object.assign({}, b.v, { price: 3000, elas: 1 }), b.open).R[23].accts, hi = run(Object.assign({}, b.v, { price: 4500, elas: 1 }), b.open).R[23].accts; ok('With price sensitivity on, a higher price brings fewer members', hi < lo); }
    { const r = run(b.v, b.open); ok('Break-even milestones come in order: first positive month, then three, then six in a row', r.be1 && r.be3 && r.be6 && r.be1 <= r.be3 && r.be3 <= r.be6 && r.be === r.be6); }
    { const r = run(b.v, b.open); const bad = r.R.filter(x => Math.abs((x.newG + x.newR + x.newT) - x.gross * x.saturation) > 1e-6 * (x.gross + 1)).length; ok('All gross sign-ups are kept except the share removed by saturation', bad === 0); }
    { const big = run(Object.assign({}, b.v, { ambUG: 1e7 }), b.open), small = run(Object.assign({}, b.v, { ambUG: 5 }), b.open);
      ok('With unlimited ambulances no trip is late; with very few, trips are late and cost more', big.R.every(x => x.late === 0) && small.R.some(x => x.late > 0) && small.R[T - 1].tripCost / small.R[T - 1].trips > big.R[T - 1].tripCost / big.R[T - 1].trips); }
    // 9 seeded runs reproduce
    {
      const a = simulate(b.v, b.open, 50, 7), c = simulate(b.v, b.open, 50, 7);
      ok('The probabilistic runs reproduce exactly from the same seed', a.need.every((x, i) => x === c.need[i]));
    }
    return tests;
  }

  // External check: the telco channel alone, at Hospital Sente's reported pace.
  function externalCheck() {
    // Hospital Sente: about 92,500 sign-ups a month from Airtel Money's base. Express that pace as a share of
    // all wallets in the country and run the telco channel alone with every tier open.
    const open = { tier1: 1, tier2: 1, tier3: 1, tier4: 1 };
    const wallets = AREAS.reduce((s, a) => s + a.pop, 0) * BASE.adult / 100 * BASE.momo / 100;
    const v = Object.assign({}, BASE, { t1: 0, t6: 0, t12: 0, t24: 0, t60: 0, refRate: 0, reinv: 0, cityLaunch: 0, cityOps: 0, tOn: 1, tStart: 1, tRamp: 1, tRate: 92500 / wallets * 100, price: 1000, hhShare: 0, elas: 0, gate: 0, night: 0, xfer: 0, coOn: 0, spon: 0, annual: 0, nurseOn: 0 });
    const r = run(v, open);
    const joined4 = r.R.slice(0, 4).reduce((s, x) => s + x.newT, 0);
    return { joined4, members4: r.R[3].accts };
  }

  return { CHN, channels, activeUncertain, raised, T, AREAS, INPUTS, BASE, BASE_OPEN, SCENARIOS, scenario, run, market, simulate, quantile, drivers, verify, externalCheck, teamsAt, telcoAt, eligible, UNCERTAIN };
});

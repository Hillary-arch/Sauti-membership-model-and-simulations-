/* Sauti membership model: page. Reads and writes the DOM, calls the engine. */
(function () {
  'use strict';
  const M = window.SautiModel;
  const $ = id => document.getElementById(id);
  const PUBLIC_URL = 'https://hillary-arch.github.io/Sauti-membership-model-and-simulations-/';
  const T = M.T;

  /* ------------------------------------------------------------ state */
  let SC = 'base';
  let V = {}, OPEN = {};
  function load(name) { SC = name; const s = M.scenario(name); V = s.v; OPEN = s.open; }
  load('base');

  // scenario link: #c=<base64 of {s, v, o}> holding only what differs from the named case
  function encode() {
    const ref = M.scenario(SC), dv = {}, dov = {};
    Object.keys(V).forEach(k => { if (V[k] !== ref.v[k]) dv[k] = V[k]; });
    Object.keys(OPEN).forEach(k => { if (OPEN[k] !== ref.open[k]) dov[k] = OPEN[k]; });
    const json = JSON.stringify({ s: SC, v: dv, o: dov });
    return btoa(unescape(encodeURIComponent(json))).replace(/=+$/, '');
  }
  function decode(h) {
    try {
      const m = /c=([A-Za-z0-9+/_-]+)/.exec(h || ''); if (!m) return false;
      const o = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
      if (!o || !M.SCENARIOS[o.s]) return false;
      load(o.s);
      const num = x => typeof x === 'number' && isFinite(x);
      Object.keys(o.v || {}).forEach(k => { if (k in V || /^trip_/.test(k)) { if (num(o.v[k])) V[k] = o.v[k]; } });
      Object.keys(o.o || {}).forEach(k => { if (k in OPEN && num(o.o[k])) OPEN[k] = o.o[k]; });
      return true;
    } catch (e) { return false; }
  }
  decode(location.hash);

  /* ------------------------------------------------------------ format */
  const usd = n => { const a = Math.abs(n), s = n < 0 ? '−' : ''; return a >= 1e6 ? s + '$' + (a / 1e6).toFixed(1) + 'M' : a >= 1e4 ? s + '$' + Math.round(a / 1e3) + 'k' : a >= 1e3 ? s + '$' + (a / 1e3).toFixed(1) + 'k' : s + '$' + Math.round(a); };
  const int = n => Math.round(n).toLocaleString('en-US');
  const rnd = n => { const a = Math.abs(n), r = a >= 1e5 ? Math.round(n / 1e4) * 1e4 : a >= 1e4 ? Math.round(n / 1e3) * 1e3 : Math.round(n / 100) * 100; return r.toLocaleString('en-US'); };
  const big = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + ' million' : rnd(n);
  const kf = v => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'k' : String(Math.round(v));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LABEL = {}; M.INPUTS.forEach(r => { LABEL[r[0]] = r[1]; });
  const LO = {}, HI = {}; M.INPUTS.forEach(r => { LO[r[0]] = r[3]; HI[r[0]] = r[4]; });
  const month = b => b ? 'month ' + b : 'no month within the five years';

  /* ------------------------------------------------------ assumptions table */
  const gradeTag = g => `<span class="gr ${g === 'Quoted' || g === 'Decision' ? 'q' : g === 'Estimate' ? 'e' : ''}">${g}</span>`;
  const rangeTxt = (lo, hi) => lo === hi ? '<span class="note">held fixed</span>' : (Math.abs(lo) >= 100 ? int(lo) + ' to ' + int(hi) : lo + ' to ' + hi);
  (function buildAss() {
    let h = '<thead><tr><th>Input</th><th>Value</th><th>Range in the runs</th><th>Evidence</th></tr></thead><tbody>', g = '';
    M.INPUTS.forEach(([k, l, b, lo, hi, gr, s, st, grp]) => {
      if (grp !== g) { g = grp; h += `<tr class="grp"><td colspan="4">${grp}</td></tr>`; }
      h += `<tr><td>${l}</td><td><input data-a="${k}" type="number" step="${st}" inputmode="decimal" aria-label="${esc(l)}"></td><td>${rangeTxt(lo, hi)}</td><td>${gradeTag(gr)}${s ? ` <a class="note" href="#${s}">source ${s.slice(1)}</a>` : ''}</td></tr>`;
    });
    $('ass').innerHTML = h + '</tbody>';
  })();

  function sync() {
    document.querySelectorAll('[data-a]').forEach(el => { if (document.activeElement !== el) el.value = V[el.dataset.a]; });
    document.querySelectorAll('.inl[data-k]').forEach(el => { if (document.activeElement !== el) { const x = V[el.dataset.k]; el.value = Math.abs(x) >= 1000 ? int(x) : x; } });
    document.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === SC)));
  }

  /* ------------------------------------------------------------ charts */
  function frame(svg, H, mn, mx, fmt, L) {
    const raw = ((mx - mn) || 1) / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw);
    mn = Math.floor(mn / st) * st; mx = Math.ceil(mx / st) * st; const n = Math.round((mx - mn) / st);
    const W = svg.clientWidth || 640, Tp = 10, B = 24, y = v => Tp + (H - Tp - B) * (1 - (v - mn) / ((mx - mn) || 1)), x = i => L + (W - L - 8) * i / (T - 1);
    let s = ''; for (let i = 0; i <= n; i++) { const v = mn + st * i; s += `<line x1="${L}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`; }
    [12, 24, 36, 48, 60].forEach(m => s += `<text x="${x(m - 1)}" y="${H - 6}" text-anchor="end">month ${m}</text>`);
    return { s, x, y };
  }
  let FAN = null, RES = null;
  function drawFan() {
    if (!FAN) return; const { p10, p50, p90 } = FAN;
    let { s, x, y } = frame($('fan'), 250, Math.min(0, ...p10), Math.max(...p90), usd, 60);
    s += `<polygon fill="var(--s3)" points="${p90.map((v, i) => x(i) + ',' + y(v)).join(' ')} ${p10.map((v, i) => x(i) + ',' + y(v)).reverse().join(' ')}"/>`;
    s += `<line x1="${x(0)}" x2="${x(T - 1)}" y1="${y(0)}" y2="${y(0)}" stroke="var(--acc)"/>`;
    s += `<polyline fill="none" stroke="var(--ink)" stroke-width="2" points="${p50.map((v, i) => x(i) + ',' + y(v)).join(' ')}"/>`;
    $('fan').innerHTML = s;
  }
  function drawMem() {
    if (!RES) return; const R = RES.R, mx = Math.max(...R.map(d => Math.max(d.lives, d.accts))) * 1.05 || 1;
    let { s, x, y } = frame($('mem'), 240, 0, mx, kf, 52);
    const layers = [['aG', 'var(--s1)'], ['aR', 'var(--s2)'], ['aC', 'var(--s4)'], ['aS', 'var(--s5)'], ['aT', 'var(--s3)']];
    const base = R.map(() => 0);
    layers.forEach(([k, col]) => {
      const top = R.map((d, i) => base[i] + d[k]);
      s += `<polygon fill="${col}" points="${top.map((v, i) => x(i) + ',' + y(v)).join(' ')} ${base.map((v, i) => x(i) + ',' + y(v)).reverse().join(' ')}"/>`;
      top.forEach((v, i) => { base[i] = v; });
    });
    s += `<polyline fill="none" stroke="var(--acc)" stroke-width="2" stroke-dasharray="5 4" points="${R.map((d, i) => x(i) + ',' + y(d.lives)).join(' ')}"/>`;
    $('mem').innerHTML = s;
  }

  /* --------------------------------------------------------- sections */
  function funnel(res) {
    const mk = M.market(V, OPEN, res), avgNet = res.net, lpa = res.livesPerAcct;
    const rev = a => usd(a * avgNet * 12);
    const R = res.R, nat = mk.nat, adults = nat * V.adult / 100, wallet = adults * V.momo / 100, able = wallet * V.income / 100, willing = able * V.willing / 100;
    const shareSAM = mk.popSAM / nat;
    const rows = [
      ['Uganda, 2024 census', '', big(nat), ''],
      [`Adults aged 18 and over (${V.adult}%)`, big(adults), '', ''],
      [`Access: with an active mobile money wallet (${V.momo}%)`, big(wallet), '', ''],
      [`Ability: of those, able to keep up a monthly payment (${V.income}%)`, big(able), big(able * lpa), rev(able)],
      [`Willingness: of those, willing to pay for this membership at this price (${V.willing}%)`, big(willing), big(willing * lpa), rev(willing)],
      ['TAM: the willing, nationwide', big(willing), big(willing * lpa), rev(willing)],
      ['SAM: the willing in the tiers this case opens within five years', big(willing * shareSAM), big(willing * shareSAM * lpa), rev(willing * shareSAM)],
    ];
    if (V.maxPen < 100) rows.push([`Ceiling: the ${V.maxPen}% of them who would ever join`, big(mk.ceiling), big(mk.ceiling * lpa), rev(mk.ceiling)]);
    rows.push(['SOM: won by month 24', rnd(R[23].accts), rnd(R[23].lives), rev(R[23].accts)], ['SOM: won by month 60', rnd(R[T - 1].accts), rnd(R[T - 1].lives), rev(R[T - 1].accts)]);
    $('funnel').innerHTML = '<thead><tr><th></th><th>Paying adults</th><th>People included</th><th>Revenue a year</th></tr></thead><tbody>' +
      rows.map(r => `<tr${r[0].startsWith('TAM') || r[0].startsWith('SAM') ? ' class="tot"' : ''}><td style="white-space:normal">${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('') + '</tbody>';
  }
  function cities(res) {
    const last = res.R[T - 1];
    let h = '<thead><tr><th>Tier</th><th>Population</th><th>Adults able to pay</th><th>Opens in month</th><th>Trip cost (Shs)</th><th>Accounts by month 60</th></tr></thead><tbody>';
    M.AREAS.forEach((a, i) => {
      const trip = V['trip_' + a.id] !== undefined ? V['trip_' + a.id] : a.trip;
      h += `<tr><td style="white-space:normal">${a.name}</td><td>${int(a.pop)}</td><td>${int(M.eligible(V, a.pop))}</td>
        <td><input data-o="${a.id}" type="number" min="0" max="60" step="1" value="${OPEN[a.id] || 0}" aria-label="${esc(a.name)} opens in month"${i === 0 ? ' disabled' : ''}></td>
        <td><input class="trip" data-t="${a.id}" type="number" step="5000" value="${trip}" aria-label="${esc(a.name)} trip cost"></td>
        <td>${res.opened[a.id] ? (res.opened[a.id] > (OPEN[a.id] || 0) ? `opened month ${res.opened[a.id]}, ` : '') + rnd(last.byArea[i]) : '<span class="note">not opened</span>'}</td></tr>`;
    });
    $('cities').innerHTML = h + '</tbody>';
    $('cities').querySelectorAll('input[data-o]').forEach(el => el.addEventListener('change', () => { const n = Math.max(0, Math.min(60, Math.round(+el.value || 0))); OPEN[el.dataset.o] = n; refresh(); }));
    $('cities').querySelectorAll('input[data-t]').forEach(el => el.addEventListener('change', () => { const n = +el.value; if (n > 0) { V['trip_' + el.dataset.t] = n; refresh(); } }));
  }
  function cacGather(v) { const g = v.gpw * 52 / 12; const n = g * v.attend * v.conv / 100; return n ? (v.teamCost + g * v.gCost) / n : Infinity; }
  function engineText(res) {
    const R = res.R, m = R[23], z = R[T - 1];
    const perTeam = V.gpw * 52 / 12 * V.attend * V.conv / 100;
    let t = `At month 24 the case runs ${m.teams} field teams. Each holds about ${V.gpw} gatherings a week with about ${V.attend} people, of whom ${V.conv}% sign up. One team brings in about ${int(perTeam)} members a month, at about $${cacGather(V).toFixed(2)} per member including pay and gathering costs. Referrals add about ${int(m.newR)} a month at that point`;
    t += V.tOn ? `, and the telco channel, live from month ${V.tStart} and at full pace ${V.tRamp} months later, signs up ${V.tRate}% of the active wallet holders in the open tiers each month, about ${int(m.newT)} people at month 24, at about $${V.tCac.toFixed(2)} each, though the telco keeps ${V.tShare}% of what those members pay.` : `, while the telco channel is switched off in this case.`;
    t += V.coOn ? ` Companies buy the yearly plan for their staff from month ${V.coStart}: about ${V.coDeals} contracts a month of about ${int(V.coStaff)} staff each, at a ${V.coDisc}% volume discount, which gives about ${rnd(m.aC)} staff accounts at month 24.` : '';
    t += V.spon ? ` Churches, companies and Ugandans abroad sponsor about ${int(V.spon)} households a month. They are counted apart, about ${rnd(m.aS)} at month 24, because a sponsored household says nothing about willingness to pay.` : '';
    t += ` ${V.annual}% of accounts pay Shs ${int(V.price * V.annMonths)} once a year, which gives them one chance a year to lapse instead of twelve, and ${V.renew}% of those renew.`;
    t += V.reinv ? ` Cash above a reserve of ${V.buffer} months of running costs is spent on more field teams, ${V.reinvPace}% of the surplus each month, which by month 60 funds ${int(z.extra)} teams beyond the plan.` : ` Surplus cash is not reinvested in this case.`;
    $('engineP').textContent = t;
  }
  const TOR_KEYS = () => M.activeUncertain(V);
  function tornado(res) {
    const base = res.cum;
    const rows = TOR_KEYS().map(k => {
      const lo = M.run(Object.assign({}, V, { [k]: Math.min(LO[k], V[k]) }), OPEN, { keep: false }).cum;
      const hi = M.run(Object.assign({}, V, { [k]: Math.max(HI[k], V[k]) }), OPEN, { keep: false }).cum;
      return { k, lo, hi, sw: Math.abs(hi - lo) };
    }).sort((a, b) => b.sw - a.sw).slice(0, 12);
    const span = Math.max(...rows.map(r => Math.max(Math.abs(r.lo - base), Math.abs(r.hi - base)))) || 1, pos = v => 50 + 50 * (v - base) / span;
    const seg = (p, c) => `<i class="${c}" style="left:${Math.min(50, p)}%;width:${Math.abs(p - 50)}%"></i>`;
    $('torn').innerHTML = rows.map(r => `<div class="tr"><span>${esc(LABEL[r.k])}<br><span class="note">${LO[r.k]} to ${HI[r.k]}</span></span><div class="bar2">${seg(pos(r.lo), '')}${seg(pos(r.hi), 'hi')}<em></em></div><span>${usd(r.sw)}</span></div>`).join('');
  }
  function grid() {
    const P = [2500, 3000, 3700, 4500, 5000, 6000], C = [3, 4, 5, 6, 7, 8];
    let h = '<thead><tr><th>Churn a month</th>' + P.map(p => `<th>Shs ${int(p)}</th>`).join('') + '</tr></thead><tbody>';
    C.forEach(c => {
      h += `<tr><th>${c}%</th>` + P.map(p => {
        const f = c / V.chG;
        const w = Object.assign({}, V, { price: p, hhPrice: V.hhPrice * p / V.price, chG: c, chR: V.chR * f, chT: V.chT * f });
        const b = M.run(w, OPEN, { keep: false }).be;
        const cl = !b ? 'g4' : b <= 18 ? 'g1' : b <= 30 ? 'g2' : 'g3', cur = p === V.price && c === V.chG ? ' cur' : '';
        return `<td class="${cl}${cur}">${b ? 'm' + b : ''}</td>`;
      }).join('') + '</tr>';
    });
    $('grid').innerHTML = h + '</tbody>';
  }
  function usageTable() {
    const rows = [['Low', 1], ['Expected', V.useMult], ['Adverse selection', 2], ['Heavy', 2.5]];
    $('usage').innerHTML = '<thead><tr><th>Use by members</th><th>Times the population rate</th><th>Trips a month at month 24</th><th>First month covering costs</th><th>Cash needed</th><th>Cash after five years</th></tr></thead><tbody>' + rows.map(([l, m]) => {
      const r = M.run(Object.assign({}, V, { useMult: m }), OPEN);
      return `<tr><td>${l}</td><td>${m.toFixed(1)}</td><td>${int(r.R[23].trips)}</td><td>${r.be ? 'Month ' + r.be : 'Not in 60 months'}</td><td>${usd(r.need)}</td><td>${usd(r.R[T - 1].cash)}</td></tr>`;
    }).join('') + '</tbody>';
  }
  function kampala() {
    // greater Kampala on its own: every other tier closed, everything else as in the case on screen
    const only = {}; M.AREAS.forEach((a, i) => { only[a.id] = i === 0 ? 1 : 0; });
    const r = M.run(V, only), pk = [6, 12, 18, 24, 36].map(t => r.R[t - 1]);
    const per = (x, f) => { if (!x.accts) return '–'; const v = f(x) / x.accts; return (v < 0 ? '−$' : '$') + Math.abs(v).toFixed(2); };
    const rows = [
      ['Paying accounts', x => rnd(x.accts)],
      ['Revenue per account a month', x => per(x, y => y.rev)],
      ['Ambulance trips per account', x => per(x, y => y.tripCost + y.retain)],
      ['Dispatch, clinicians and support per account', x => per(x, y => y.team - (V.core + V.coreStep * y.accts / 100000))],
      ['Finding members per account', x => per(x, y => y.acqC)],
      ['Responders and clinician line per account', x => per(x, y => y.careC)],
      ['Management, technology and office per account', x => per(x, y => V.core + V.coreStep * y.accts / 100000 + y.techC + y.ovh + y.cityC)],
      ['Contribution per account a month: revenue less ambulance trips, responders, clinician line and finding members', x => per(x, y => y.rev - y.tripCost - y.retain - y.acqC - y.careC)],
      ['Operating result per account a month: after every cost of the company', x => per(x, y => y.pre)],
      ['People included per account', x => x.accts ? (x.lives / x.accts).toFixed(2) : '–'],
      ['Ambulance trips a year per 1,000 people included', x => x.lives ? (x.trips * 12 / x.lives * 1000).toFixed(1) : '–'],
      ['Ambulance cost per person included a month', x => x.lives ? '$' + ((x.tripCost + x.retain) / x.lives).toFixed(2) : '–'],
      ['All costs per person included a month', x => x.lives ? '$' + ((x.rev - x.pre) / x.lives).toFixed(2) : '–'],
    ];
    $('kla').innerHTML = '<thead><tr><th></th>' + pk.map(x => `<th>Month ${x.t}</th>`).join('') + '</tr></thead><tbody>' + rows.map(([l, f]) => `<tr${l.startsWith('Operating') ? ' class="tot"' : ''}><td>${l}</td>${pk.map(x => `<td>${f(x)}</td>`).join('')}</tr>`).join('') + '</tbody>';
    $('klaP').textContent = `On its own, greater Kampala ${r.be ? `covers all its costs from month ${r.be}` : 'does not cover its costs within five years'}, needs ${usd(r.need)} before then and holds about ${rnd(r.R[23].accts)} paying accounts by month 24. The figure to prove in the pilot is the contribution per account: revenue of about $${(r.R[23].rev / r.R[23].accts).toFixed(2)} a month against an ambulance cost of about $${((r.R[23].tripCost + r.R[23].retain) / r.R[23].accts).toFixed(2)} per account at month 24.`;
  }
  function ops(res) {
    const pk = [6, 12, 24, 36, 48, 60].map(t => res.R[t - 1]);
    const rows = [['Paying accounts', x => rnd(x.accts)], ['People included', x => rnd(x.lives)], ['Tiers open', x => x.open], ['Field teams, reinvestment included', x => x.teams], ['Gatherings held a month', x => int(x.teams * V.gpw * 52 / 12)], ['New members a month: gatherings', x => int(x.newG)], ['New members a month: referrals', x => int(x.newR)], ['New members a month: telco', x => int(x.newT)], ['New company contracts a month', x => x.deals], ['New staff accounts a month: companies', x => int(x.newC)], ['Sponsored households, counted apart', x => rnd(x.aS)], ['Responder call-outs a month', x => int(x.frResp)], ['Calls to the clinician line a month', x => int(x.nurseCalls)], ['Ambulance trips a month', x => int(x.trips)], ['Calls a day, with call-outs', x => x.cpd.toFixed(0)], ['Ambulances needed at the busiest hour', x => Math.ceil(x.cpd / V.tpa * V.peak)], ['Trips served on time by contracted partners', x => x.trips ? Math.round((1 - x.lateFrac) * 100) + '%' : '–'], ['Trips beyond partner capacity, sent to backup and late', x => int(x.late)], ['Extra cost of backup trips a month', x => usd(x.surgeC)], ['Dispatchers, around the clock', x => x.disp], ['Triage clinicians', x => x.clin], ['Support agents', x => x.sup], ['Running costs a month', x => usd(x.team + x.techC + x.ovh + x.cityC + x.retain + x.careC)]];
    $('ops').innerHTML = '<thead><tr><th></th>' + pk.map(x => `<th>Month ${x.t}</th>`).join('') + '</tr></thead><tbody>' + rows.map(([l, f]) => `<tr><td>${l}</td>${pk.map(x => `<td>${f(x)}</td>`).join('')}</tr>`).join('') + '</tbody>';
  }
  function funding(res) {
    const R = res.R, low = R.reduce((a, x) => x.cash < a.cash ? x : a, R[0]);
    const seedLow = R.reduce((a, x) => Math.min(a, V.fund + x.cum), Infinity);
    const before = V.r2On ? R.slice(0, V.r2Month - 1) : R;
    const lowB = before.reduce((a, x) => x.cash < a.cash ? x : a, before[0]);
    const atR2 = V.r2On ? R[V.r2Month - 2] : null;
    let txt = `Break-even is defined as the first of six consecutive months with a positive operating result and is reached with about ${res.be ? rnd(R[res.be - 1].accts) : '–'} paying accounts. The first positive month is ${month(res.be1)}, the first of three consecutive positive months ${month(res.be3)} and the first of six ${month(res.be6)}. Funding is staged. A pre-seed of $${int(V.fund)} covers the period from launch`;
    txt += V.r2On ? ` to a follow-on round of ${usd(V.r2Amt)} in month ${V.r2Month}, which funds growth. ` : `, with no further round in this case. `;
    txt += lowB.cash >= 0 ? `On the pre-seed alone, cash stays above ${usd(lowB.cash)}` : `On the pre-seed alone, cash runs out in month ${before.find(x => x.cash < 0).t}${V.r2On && before.find(x => x.cash < 0).t < V.r2Month ? ', before the next round. The pre-seed must be larger, early hiring slower or the round earlier' : ' and further funding is needed'}`;
    if (atR2) txt += `. At the round the service has about ${rnd(atR2.accts)} paying accounts and revenue of about ${usd(atR2.rev)} a month.`;
    else txt += '.';
    txt += ` Grant funding for the Mukono public programme is held in separate accounts and excluded here.`;
    $('fundp').textContent = txt;
    const ys = [1, 2, 3, 4, 5].map(y => { const a = R.slice((y - 1) * 12, y * 12), S = f => a.reduce((z, x) => z + x[f], 0); return [y, a[11].accts, a[11].lives, S('rev'), S('tripCost') + S('retain'), S('careC'), S('acqC'), S('team'), S('techC') + S('ovh'), S('cityC'), S('tx'), S('p'), a[11].cash]; });
    $('yr').innerHTML = '<thead><tr><th>Year</th><th>Accounts, year end</th><th>People included</th><th>Revenue</th><th>Ambulances</th><th>Responders and clinician line</th><th>Finding members</th><th>Team</th><th>Tech and overheads</th><th>Tier launches</th><th>Tax</th><th>Result after tax</th><th>Cash, year end</th></tr></thead><tbody>' +
      ys.map(y => `<tr><td>${y[0]}</td><td>${rnd(y[1])}</td><td>${rnd(y[2])}</td><td>${usd(y[3])}</td>${y.slice(4, 11).map(v => `<td>${v ? usd(-v) : '$0'}</td>`).join('')}<td>${usd(y[11])}</td><td>${usd(y[12])}</td></tr>`).join('') + '</tbody>';
  }
  function worth(res) {
    const R = res.R, pk = [12, 18, 24, 36, 60].map(t => R[t - 1]);
    const val = x => x.rev * 12 * V.multiple;
    let stakeAfter = V.seedStake / 100;
    if (V.r2On && V.r2Month <= T) { const pre = val(R[V.r2Month - 1]); stakeAfter = stakeAfter * pre / (pre + V.r2Amt); }
    const stake = x => (V.r2On && x.t >= V.r2Month ? stakeAfter : V.seedStake / 100);
    const rows = [
      ['Revenue a year at that month\'s rate', x => usd(x.rev * 12)],
      [`Value at ${V.multiple} times revenue`, x => usd(val(x))],
      [`Pre-seed investors' share${V.r2On ? ', after the follow-on round' : ''}`, x => (stake(x) * 100).toFixed(1) + '%'],
      ['Value of that share', x => usd(val(x) * stake(x))],
      [`Multiple on the $${int(V.fund)} pre-seed`, x => (val(x) * stake(x) / V.fund).toFixed(1) + '×'],
      [`Against the ${usd(V.fund / (V.seedStake / 100))} valuation the pre-seed price implies`, x => Math.round(val(x) / (V.fund / (V.seedStake / 100)) * 100) + '%'],
    ];
    $('worth').innerHTML = '<thead><tr><th></th>' + pk.map(x => `<th>Month ${x.t}</th>`).join('') + '</tr></thead><tbody>' + rows.map(([l, f]) => `<tr><td>${l}</td>${pk.map(x => `<td>${f(x)}</td>`).join('')}</tr>`).join('') + '</tbody>';
  }
  function unit(res) {
    const tripGK = (V.trip_tier1 !== undefined ? V.trip_tier1 : M.AREAS[0].trip) * V.tripMult / V.fx * (1 + V.night / 100 * V.nightX / 100) * (1 + V.xfer / 100 * (V.xferX - 1)) * (1 + V.co / 100 * V.coc / 100);
    const CH = res.CHS;
    const life = c => { const q = 1 - c.early, rc = c.rate; return rc > 0 ? 1 + q + q * q + q * q * q / rc : Infinity; };
    // responders and clinician line per account, from the calls each channel's accounts make
    const care = c => (V.frOn ? c.trips / 12 * (1 + V.co / 100) * V.frShare / 100 * V.frPay / V.fx : 0) + (V.nurseOn ? V.nurse / 1000 * V.nurseCost : 0);
    const cost = c => c.trips / 12 * tripGK * res.avoid + care(c);
    const cac = [cacGather(V) + V.comm, V.refCost, V.tCac, V.coSale / Math.max(1, V.coStaff), V.sponCost];
    const ch = M.CHN.map((n, i) => [n, CH[i], cac[i]]).filter((x, i) => (i !== 2 || V.tOn) && (i !== 3 || V.coOn) && (i !== 4 || V.spon));
    const rows = [
      ['Revenue per account per month', c => '$' + c[1].net.toFixed(2)],
      ['Ambulance, responder and clinician cost per account per month, Kampala', c => '$' + cost(c[1]).toFixed(2)],
      ['Margin per account per month', c => '$' + (c[1].net - cost(c[1])).toFixed(2)],
      ['Average membership, months', c => life(c[1]).toFixed(0)],
      ['Margin over a membership', c => '$' + ((c[1].net - cost(c[1])) * life(c[1])).toFixed(2)],
      ['Cost to win an account', c => '$' + c[2].toFixed(2)],
      ['Margin per $1 spent winning it', c => ((c[1].net - cost(c[1])) * life(c[1]) / c[2]).toFixed(1)],
      ['Months to earn back that cost', c => (c[2] / (c[1].net - cost(c[1]))).toFixed(1)],
    ];
    $('unit').innerHTML = '<thead><tr><th></th>' + ch.map(c => `<th>${c[0]}</th>`).join('') + '</tr></thead><tbody>' + rows.map(([l, f]) => `<tr><td>${l}</td>${ch.map(c => `<td>${f(c)}</td>`).join('')}</tr>`).join('') + '</tbody>';
  }
  const MONCOLS = [['Month', 't'], ['Tiers open', 'open'], ['Field teams', 'teams'], ['Of which from reinvestment', 'extra'], ['New, gatherings', 'newG'], ['New, referrals', 'newR'], ['New, telco', 'newT'], ['New, company staff', 'newC'], ['New, sponsored', 'newS'], ['Accounts', 'accts'], ['Of which sponsored', 'aS'], ['People included', 'lives'], ['Revenue $', 'rev'], ['Ambulance trips $', 'tripCost'], ['Ambulance retainers $', 'retain'], ['Responders and clinician line $', 'careC'], ['Finding members $', 'acqC'], ['Team $', 'team'], ['Technology $', 'techC'], ['Overheads $', 'ovh'], ['Tier launches $', 'cityC'], ['Tax $', 'tx'], ['Result $', 'p'], ['Cash $', 'cash']];
  function monthly(res) {
    $('mon').innerHTML = '<thead><tr>' + MONCOLS.map(c => `<th>${c[0]}</th>`).join('') + '</tr></thead><tbody>' + res.R.map(x => '<tr>' + MONCOLS.map(c => `<td>${int(x[c[1]])}</td>`).join('') + '</tr>').join('') + '</tbody>';
  }

  /* ---------------------------------------------------------- runs */
  let mcT = null, SIM = null;
  function mc() {
    const sim = M.simulate(V, OPEN, 1000, 20261214, 0.5); SIM = sim;
    const q = (a, p) => M.quantile(a, p);
    const p10 = [], p50 = [], p90 = [];
    for (let t = 0; t < T; t++) { const col = sim.cash.map(c => c[t]); p10.push(q(col, .1)); p50.push(q(col, .5)); p90.push(q(col, .9)); }
    FAN = { p10, p50, p90 }; drawFan();
    const seedOK = V.r2On ? Array.from(sim.seedOut).filter(x => x >= V.r2Month).length / sim.n : Array.from(sim.need).filter(x => x <= V.fund).length / sim.n, in24 = Array.from(sim.be).filter(b => b <= 24).length / sim.n;
    const bl = b => b >= 99 ? 'beyond month 60' : 'month ' + b, base = RES.be;
    $('concl').innerHTML = `<div><b>${base ? 'Month ' + base : 'None in 60'}</b><span>is the start of the first six months in a row in which membership income covers every cost of running the service in this case. Across a thousand runs with the uncertain inputs varied, four in every five land between ${bl(q(sim.be, .1))} and ${bl(q(sim.be, .9))}, and ${Math.round(in24 * 100)}% do so within two years.</span></div>
      <div><b>${Math.round(seedOK * 100)}%</b><span>of runs ${V.r2On ? `keep the $${int(V.fund)} pre-seed going until the follow-on round in month ${V.r2Month}, and every run that gets there is carried by it` : `reach break-even on the $${int(V.fund)} pre-seed`}. The typical run needs about ${usd(q(sim.need, .5))} before it covers its costs, and a pre-seed of ${usd(q(sim.need, .8))} would carry four runs in five.</span></div>
      <div><b>${kf(q(sim.a24, .5))}</b><span>accounts at month 24 in the typical run, including about ${kf(q(sim.a24, .5) * RES.livesPerAcct)} people once household dependants are counted, with four in five between ${kf(q(sim.a24, .1))} and ${kf(q(sim.a24, .9))} accounts. By month 60 the typical run holds ${kf(q(sim.a60, .5))} accounts. Ambulance use is counted for every person on an account, dependants included.</span></div>`;
    $('mcnote').textContent = `Each run recalculates the full five-year model with every uncertain input drawn from its range in the assumptions table. Case: ${M.SCENARIOS[SC].label.toLowerCase()}${V.tOn ? ', telco channel included' : ''}.`;
    const fmtNeed = p => usd(q(sim.need, p));
      $('raise').innerHTML = '<thead><tr><th>Cash needed before the business covers its costs</th><th>Amount</th><th>Share of runs it carries</th></tr></thead><tbody>' + [
        ['Single case on screen, every input at its most likely value', usd(RES.need), Math.round(Array.from(sim.need).filter(x => x <= RES.need).length / sim.n * 100) + '%'],
        ['Typical run (median)', fmtNeed(.5), '50%'],
        ['Four runs in five (80th percentile), the stress-tested figure to raise on', fmtNeed(.8), '80%'],
        ['Nine runs in ten (90th percentile)', fmtNeed(.9), '90%'],
      ].map(r => `<tr><td style="white-space:normal">${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('') + '</tbody>';
    const dv = M.drivers(sim, 'need').slice(0, 10), mx = dv[0] ? dv[0].share : 1;
    $('drv').innerHTML = dv.map(d => `<div class="tr"><span>${esc(LABEL[d.k])}</span><div class="bar2 one"><i style="width:${d.share / mx * 100}%"></i></div><span>${Math.round(d.share * 100)}%</span></div>`).join('');
  }

  /* -------------------------------------------------------- refresh */
  function refresh() {
    sync();
    RES = M.run(V, OPEN);
    const R = RES.R;
    $('o_be').textContent = month(RES.be);
    $('o_need').textContent = 'about ' + usd(RES.need);
    $('o_a24').textContent = 'about ' + rnd(R[23].accts); $('o_l24').textContent = 'about ' + rnd(R[23].lives);
    $('o_a60').textContent = 'about ' + rnd(R[T - 1].accts); $('o_l60').textContent = 'about ' + rnd(R[T - 1].lives);
    $('o_telco').textContent = (V.coOn ? `Company staff make up ${Math.round(R[23].aC / R[23].accts * 100)}% of accounts at month 24. ` : '') + (V.tOn ? `The telco channel goes live in month ${V.tStart} and accounts for ${Math.round(R[23].aT / R[23].accts * 100)}% of accounts at month 24.` : '');
    funnel(RES); cities(RES); engineText(RES); drawMem(); tornado(RES); grid(); usageTable(); kampala(); ops(RES); funding(RES); worth(RES); unit(RES); monthly(RES);
    try { history.replaceState(null, '', '#c=' + encode()); } catch (e) { /* framed view */ }
    clearTimeout(mcT); $('mcnote').textContent = 'Running a thousand cases…'; mcT = setTimeout(mc, 150);
  }

  /* --------------------------------------------------------- events */
  const num = s => parseFloat(String(s).replace(/,/g, ''));
  document.querySelectorAll('[data-a]').forEach(el => el.addEventListener('change', () => { const n = num(el.value); if (!isNaN(n)) { V[el.dataset.a] = n; refresh(); } }));
  document.querySelectorAll('.inl[data-k]').forEach(el => el.addEventListener('change', () => { const n = num(el.value); if (!isNaN(n)) { V[el.dataset.k] = n; refresh(); } }));
  document.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => { load(b.dataset.s); refresh(); say(`${M.SCENARIOS[SC].label} case loaded.`); }));
  function say(t) { $('msg').textContent = t; }
  $('share').addEventListener('click', async () => {
    const onPublic = /github\.io$/.test(location.hostname);
    const url = (onPublic ? location.origin + location.pathname : PUBLIC_URL) + '#c=' + encode();
    try { await navigator.clipboard.writeText(url); say('Link copied. Anyone who opens it sees exactly this case.'); }
    catch (e) { say('Copy this link: ' + url); }
  });

  // Excel: values of the case on screen, built in the browser with SheetJS.
  function loadXLSX() {
    return new Promise((res, rej) => {
      if (window.XLSX) return res(window.XLSX);
      const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
      s.onload = () => res(window.XLSX); s.onerror = rej; document.head.appendChild(s);
    });
  }
  $('xlsx').addEventListener('click', async () => {
    say('Preparing the Excel file…');
    try {
      const X = await loadXLSX(); const wb = X.utils.book_new(); const R = RES.R;
      const sum = [['Sauti membership model', M.SCENARIOS[SC].label + ' case'], ['Link to this case', PUBLIC_URL + '#c=' + encode()], [],
        ['First month covering all costs', RES.be || 'none in 60'], ['Cash needed before then ($)', Math.round(RES.need)], ['Accounts at month 24', Math.round(R[23].accts)], ['People included at month 24', Math.round(R[23].lives)], ['Accounts at month 60', Math.round(R[T - 1].accts)], ['People included at month 60', Math.round(R[T - 1].lives)]];
      if (SIM) { const q = (a, p) => M.quantile(a, p); sum.push([], ['Thousand runs'], ['Runs where the pre-seed lasts until the follow-on round (%)', Math.round(Array.from(SIM.seedOut).filter(x => x >= V.r2Month).length / SIM.n * 100)], ['Cash needed, typical run ($)', Math.round(q(SIM.need, .5))], ['Cash needed to cover four runs in five ($)', Math.round(q(SIM.need, .8))]); }
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(sum), 'Summary');
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Group', 'Input', 'Value', 'Low', 'High', 'Evidence', 'Source']].concat(M.INPUTS.map(r => [r[8], r[1], V[r[0]], r[3], r[4], r[5], r[6] ? 'Source ' + r[6].slice(1) : '']))), 'Inputs');
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Tier', 'Population', 'Adults able to pay', 'Opens in month', 'Trip cost (Shs)', 'Ambulances on retainer', 'Regional hubs', 'Accounts at month 60']].concat(M.AREAS.map((a, i) => [a.name, a.pop, Math.round(M.eligible(V, a.pop)), OPEN[a.id] || 'not opened', V['trip_' + a.id] !== undefined ? V['trip_' + a.id] : a.trip, a.minAmb, a.offices, Math.round(R[T - 1].byArea[i])]))), 'Tiers');
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([MONCOLS.map(c => c[0])].concat(R.map(x => MONCOLS.map(c => Math.round(x[c[1]]))))), 'Monthly');
      const data = X.write(wb, { bookType: 'xlsx', type: 'array' });
      const name = `Sauti_membership_model_${SC}.xlsx`;
      const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      let dl = null; try { dl = window.claude && await window.claude.use('downloads'); } catch (e) { dl = null; }
      if (dl) { try { await dl.save({ filename: name, data: blob }); say(''); } catch (e) { say(e && e.code === 'declined' ? '' : 'The file could not be saved in this view.'); } return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); say('');
    } catch (e) { say('The Excel file could not be built here. Try the public version of the page.'); }
  });

  /* ----------------------------------------------------- validation */
  (function validation() {
    const tests = M.verify();
    $('vt').innerHTML = tests.map(t => `<li><b class="${t.pass ? 'p' : 'f'}">${t.pass ? 'Pass' : 'Fail'}</b> ${esc(t.name)}${t.detail ? ` <span class="note">(${esc(t.detail)})</span>` : ''}</li>`).join('');
    const e = M.externalCheck();
    $('ext').textContent = `Airtel's Hospital Sente, sold to Airtel Money customers at Shs 1,000 a month, reached 370,000 clients in four months (source 11). With that pace expressed as a share of active wallets and the telco channel run alone at the same price, the model counts ${int(e.joined4)} people joining in four months, ${((e.joined4 / 370000 - 1) * 100).toFixed(1)}% from the reported figure, of whom ${rnd(e.members4)} are still paying at the end of month 4. This is a consistency check. The telco sign-up rate was set from the Hospital Sente figure, so reproducing it confirms the arithmetic and says nothing about predictive power. An independent test requires data the model has not seen, such as Hospital Sente's twelve-month retention, a second mobile money product or the Kampala pre-sale. None is available yet, and no published figures exist for membership won at gatherings.`;
    const pass = tests.filter(x => x.pass).length;
    const rows = [
      ['Verification', `${tests.length} automated checks on the code: conservation of members, ceilings, closed tiers, price, reinvestment, hiring limit, channels switched off, sponsored accounts kept apart, responders, yearly plan and reproducible runs. ${pass} of ${tests.length} pass, in this browser now and with node tests/verify.js.`, 'Complete'],
      ['External validation', `Benchmark: Airtel Hospital Sente, 370,000 sign-ups in four months (source 11). Model: ${int(e.joined4)}, an error of ${((e.joined4 / 370000 - 1) * 100).toFixed(1)}%. Not independent, since the telco rate was set from the same figure. No independent dataset yet.`, 'Not yet shown'],
      ['Face validity', 'Two written reviews received in December 2026. The second, an investor review drawing on Ambulex Solutions in Nairobi (source 14), led to version 2.0: a yearly plan, a clinician line, company staff memberships, sponsored households counted apart, open commissions for community channels, motorbike responders and a trip limit. Ambulance operator and finance lead reviews planned.', 'Started'],
      ['Calibration', 'Kampala pre-sale: attendance, sign-ups, cost per gathering and members still paying after three months, compared with the model. Then quarterly comparison of forecast and actual members, trips and cash.', 'Not started'],
    ];
    $('valtab').innerHTML = '<thead><tr><th>Test</th><th>Evidence</th><th>Status</th></tr></thead><tbody>' + rows.map(r => `<tr><td>${r[0]}</td><td>${esc(r[1])}</td><td>${r[2]}</td></tr>`).join('') + '</tbody>';
  })();

  const ro = new ResizeObserver(() => { drawFan(); drawMem(); }); ro.observe($('fan')); ro.observe($('mem'));
  refresh();
})();

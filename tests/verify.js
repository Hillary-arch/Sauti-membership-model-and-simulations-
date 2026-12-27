// Run with: node tests/verify.js
const M = require('../src/engine.js');
const tests = M.verify();
let failed = 0;
for (const t of tests) { console.log((t.pass ? 'PASS ' : 'FAIL ') + t.name + (t.detail ? ' (' + t.detail + ')' : '')); if (!t.pass) failed++; }
const e = M.externalCheck();
console.log(`External check, telco channel at Hospital Sente's pace: ${Math.round(e.joined4)} joined in four months (reported: 370,000).`);
for (const s of ['conservative', 'base', 'aggressive']) {
  const sc = M.scenario(s), r = M.run(sc.v, sc.open);
  console.log(`${s.padEnd(12)} break-even month ${r.be || 'none'}, cash needed $${Math.round(r.need)}, accounts at month 24 ${Math.round(r.R[23].accts)}, people included ${Math.round(r.R[23].lives)}`);
}
process.exit(failed ? 1 : 0);

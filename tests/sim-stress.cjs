// Deterministic simulation stress tests. Run with npm test.
const assert = require('node:assert/strict');
require('../playbook/levels.js');
const sim = require('../playbook/sim.js');
let cases = 0;
for (const tier of ['hs','college','pro']) for (const human of [0,1])
for (const target of ['drive','half','fourth','crunch','end']) for (let i=0;i<100;i++) {
  let seed=i+1;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const g={length:120,quarter:1,left:120,field:-25,human,opening:1-human,score:[0,0],offense:[6,7],defense:[6,7],qb:{skill:7,arm:7,dual:!!(i%2)},ctx:{tier,scheme:'Spread',coach:'balanced',fit:1}};
  const p=sim.plan(g,target,random);
  assert.ok(p.qb.cmp<=p.qb.att);
  assert.ok(p.qb.td<=p.qb.cmp);
  assert.ok(p.qb.int<=p.qb.att-p.qb.cmp);
  assert.ok(p.field>=-45&&p.field<=45);
  assert.ok(p.left>=0&&p.left<=120);
  assert.ok(p.score.every((v,j)=>v===p.drives.filter(d=>d.team===j).reduce((a,d)=>a+d.points,0)));
  assert.ok(p.qb.yds>=0&&p.qb.ryds>=0);
  assert.deepEqual(g.score,[0,0], 'planning must not mutate the input score');
  cases++;
}
console.log('Simulation stress checks passed: '+cases+' cases');

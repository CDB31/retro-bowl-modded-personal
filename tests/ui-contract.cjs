/* UI contract: every screen the engine can describe must use block types the UI can draw,
   well-formed tables, and a complete dashboard. Drives careers through every stage. */
const assert = require('node:assert/strict');
const E = require('../qb-career/engine.js');

const KNOWN = new Set(['heading','text','big','list','kv','bars','attrs','xp','rating','table','mail','people','choices','options','cards','week','plan','create','share','pips','chips','matchup','bracket','roster']);
const SECTION_TABS = ['player','team','league','training','life','inbox','records'];
const seen = { tabs: new Set(), stages: new Set(), blocks: new Set(), brackets: 0, views: 0 };

function ids(o, out = []) {
  if (typeof o === 'string') { if (/^(mk:|commit:)/.test(o)) out.push(o); return out; }
  if (!o || typeof o !== 'object') return out;
  if (o.id && !o.disabled) out.push(o.id);
  for (const k of Object.keys(o)) ids(o[k], out);
  return out;
}
function checkBlock(b, where) {
  assert.ok(b && KNOWN.has(b.t), `${where}: unknown block type ${b && b.t}`);
  seen.blocks.add(b.t);
  if (b.t === 'table') {
    assert.ok(Array.isArray(b.head) && Array.isArray(b.rows), `${where}: table shape`);
    b.rows.forEach((r, i) => { assert.equal(r.length, b.head.length, `${where}: table row ${i} has ${r.length} cells for ${b.head.length} headings`); r.forEach(c => assert.equal(typeof c, 'string', `${where}: table cell not a string`)); });
    if (b.act) assert.equal(b.act.length, b.rows.length, `${where}: table actions`);
  }
  if (b.t === 'bracket') {
    seen.brackets++;
    assert.ok(b.rounds.length >= 2);
    b.rounds.forEach(r => { assert.ok(r.name && r.games.length); r.games.forEach(g => { assert.ok(g.length >= 1 && g.length <= 2); g.forEach(t => assert.equal(typeof t.name, 'string')); }); });
  }
  if (b.t === 'people') b.items.forEach(p => { assert.equal(typeof p.name, 'string'); assert.ok(p.color); });
  if (b.t === 'roster') b.players.forEach(p => { assert.ok(p.pos && p.name && Number.isFinite(p.ovr) && /^lg:open:/.test(p.act), 'roster card shape'); });
  if (b.t === 'text') assert.equal(typeof b.text, 'string');
  if (b.t === 'list') assert.ok(Array.isArray(b.items));
}
function checkView(s, tab, where) {
  const v = E.view(s, tab);
  assert.ok(v && typeof v.title === 'string' && Array.isArray(v.blocks) && Array.isArray(v.actions), `${where}: view shape`);
  v.blocks.forEach(b => checkBlock(b, where));
  v.actions.forEach(a => { assert.ok(a.id && typeof a.label === 'string', `${where}: action shape`); });
  seen.views++;
  return v;
}
function checkHome(s, where) {
  const h = E.home(s), tabs = E.tabs(s);
  assert.ok(Array.isArray(h.nodes) && Array.isArray(h.boxes) && Array.isArray(h.todo) && Array.isArray(h.messages) && Array.isArray(h.stats), `${where}: home arrays`);
  assert.equal(typeof h.record, 'string'); assert.equal(typeof h.week, 'string');
  if (s.name && s.rb) {
    assert.ok(h.player, `${where}: dashboard player`);
    ['name','stage','abbr','c1','c2'].forEach(k => assert.ok(h.player[k] !== undefined && h.player[k] !== '', `${where}: player.${k}`));
    assert.ok(Number.isFinite(h.player.ovr)); assert.ok(h.player.stars >= 0 && h.player.stars <= 5);
    h.todo.forEach(t => { assert.ok(t.label && SECTION_TABS.concat(['career']).includes(t.tab), `${where}: todo tab ${t.tab}`); if (t.tab !== 'career' && tabs.length) assert.ok(tabs.some(x => x[0] === t.tab), `${where}: todo points at missing tab ${t.tab}`); });
    h.messages.forEach(m => assert.ok(m.subject));
  }
  seen.stages.add(s.phase + '/' + s.level);
}
function walk(seed, stars, targetLevels) {
  const s = E.newState(seed);
  E.act(s, 'create', { first: 'Longnamed', last: 'Quarterbackson', stars, story: seed % 2 === 0 });
  E.act(s, 'mk:skip');
  for (let n = 0; n < 2500; n++) {
    checkHome(s, `seed ${seed} step ${n}`);
    const v = E.view(s, 'career');
    if (n % 7 === 0) for (const [tab] of E.tabs(s)) { seen.tabs.add(tab); checkView(s, tab, `seed ${seed} ${s.phase} ${tab}`); }
    const list = ids(v);
    let a;
    if (s.queue.length) a = v.actions[0] && v.actions[0].id || list[0];
    else if (s.phase === 'commit') a = 'commit:0';
    else if (s.phase === 'portal') a = list.find(x => x === 'mk:sign') || list.find(x => x.startsWith('mk:open:')) || list.find(x => x === 'mk:end') || list[0];
    else a = ['scrim:sim', 'advance', 'sim', 'bye', 'next', 'spring:balanced', 'portal', 'mk:end', 'mk:skip'].find(x => list.includes(x)) || list[0];
    if (!a) break;
    try { E.act(s, a); } catch (e) { throw new Error(`seed ${seed} action ${a}: ${e.message}`); }
    if (s.level === 'nfl' && s.season && n > 0 && targetLevels === 'nfl' && s.phase === 'offseason') break;
  }
  return s;
}
for (let seed = 1; seed <= 12; seed++) walk(seed, 1 + seed % 5);
/* the empty / fresh states */
const fresh = E.newState(99); assert.deepEqual(E.tabs(fresh), []); checkHome(fresh, 'fresh');
assert.ok(E.tabs(walk(3, 3)).some(t => t[0] === 'training'), 'Training tab exists');
for (const t of SECTION_TABS) assert.ok(seen.tabs.has(t) || t === 'life', 'tab never exercised: ' + t);
assert.ok(seen.views > 200, 'views checked: ' + seen.views);
console.log('UI contract checks passed:', { views: seen.views, tabs: [...seen.tabs].join(','), stages: seen.stages.size, blockTypes: seen.blocks.size, brackets: seen.brackets });

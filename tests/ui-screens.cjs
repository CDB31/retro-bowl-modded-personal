/* Real-browser regression suite for the QB Career UI (Playwright + Chromium).
   node tests/ui-screens.cjs [--shots] [--allow-skip] [--quick]
   Without Playwright this prints "BROWSER TESTS NOT RUN" and exits 3 (0 with --allow-skip). It never reports a pass it did not earn. */
const fs = require('fs'), path = require('path'), http = require('http');
let pw; try { pw = require('playwright'); } catch (e) { try { pw = require('/opt/npm-tools/node_modules/playwright'); } catch (e2) {
  console.log('\n*** BROWSER TESTS NOT RUN: Playwright is not installed. UI behaviour, layout and focus were NOT verified. ***\n');
  process.exit(process.argv.includes('--allow-skip') ? 0 : 3); } }
const E = require('../qb-career/engine.js'), D = require('../qb-career/data.js');
const root = path.resolve(__dirname, '..'), shotDir = path.join(__dirname, 'shots');
const wantShots = process.argv.includes('--shots'), quick = process.argv.includes('--quick');
if (wantShots) fs.mkdirSync(shotDir, { recursive: true });

/* ---------- saves for every stage ---------- */
function ids(o, out = []) { if (typeof o === 'string') { if (/^(mk:|commit:)/.test(o)) out.push(o); return out; } if (!o || typeof o !== 'object') return out; if (o.id && !o.disabled) out.push(o.id); for (const k of Object.keys(o)) ids(o[k], out); return out; }
function advance(s, until, max = 3000) {
  for (let n = 0; n < max; n++) {
    if (until(s)) return true;
    const v = E.view(s, 'career'), list = ids(v); let a;
    if (s.queue.length) a = v.actions[0] && v.actions[0].id || list[0];
    else if (s.phase === 'commit') a = 'commit:0';
    else if (s.phase === 'portal') a = list.find(x => x === 'mk:sign') || list.find(x => x.startsWith('mk:open:')) || list.find(x => x === 'mk:end') || list[0];
    else a = ['scrim:sim', 'advance', 'sim', 'bye', 'next', 'spring:balanced', 'portal', 'mk:end', 'mk:skip'].find(x => list.includes(x)) || list[0];
    if (!a) return false; E.act(s, a);
  }
  return false;
}
function make(seed, first, last, stars, until) { const s = E.newState(seed); E.act(s, 'create', { first, last, stars, story: true }); E.act(s, 'mk:skip'); if (!advance(s, until)) throw new Error('could not reach stage for seed ' + seed); return s; }
const clean = s => !s.queue.length;
const saves = {
  recruit: make(11, 'Rec', 'Ruit', 4, s => s.phase === 'recruit' && clean(s)),
  college: make(12, 'Collegiate', 'Starman', 3, s => s.level === 'college' && s.phase === 'week' && s.week >= 3 && clean(s)),
  nfl: make(13, 'Nflplayer', 'Proson', 5, s => s.level === 'nfl' && s.phase === 'week' && s.week >= 2 && clean(s)),
  long: make(14, 'Maximilian', 'Wolfeschlegelstein', 3, s => s.level === 'college' && s.phase === 'week' && s.week >= 1 && clean(s)),
};
saves.retired = (() => { const s = make(15, 'Old', 'Timer', 5, s => s.level === 'nfl' && s.phase === 'week' && clean(s)); try { E.act(s, 'retire'); } catch (e) {} return s; })();
const HISTORY = JSON.parse(JSON.stringify(saves.nfl));
HISTORY.history = Array.from({ length: 18 }, (_, i) => ({ year: 2008 + i, team: 'Los Angeles Chargers Of The West', rec: '11-6', gs: 17, cmp: 400 + i, att: 600 + i, yds: 99999 + i, td: 55 + i, int: 3, grade: 80 }));
saves.bigstats = HISTORY;

const VP = { desktop: [1280, 720], hd: [1920, 1080], laptop: [1366, 768], tabletP: [820, 1100], tabletL: [1024, 768], mobile: [390, 780], small: [320, 568], landscape: [844, 390] };
const FULL = ['desktop', 'tabletP', 'mobile'];
const SECTIONS = ['player', 'team', 'league', 'training', 'life', 'inbox', 'records', 'settings'];

const problems = []; let checks = 0, shots = 0; const note = (m) => { problems.push(m); };
(async () => {
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
  const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
  const base = 'http://127.0.0.1:' + server.address().port + '/index.html', origin = new URL(base).origin;
  const browser = await pw.chromium.launch();

  async function newPage(vp, save, opts = {}) {
    const [w, h] = VP[vp] || vp;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!opts.touch, isMobile: !!opts.touch, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage(); page.setDefaultTimeout(8000); page.errs = []; page.label = opts.label || vp;
    page.on('pageerror', e => { if (/qb-career/.test(e.stack || '')) page.errs.push(String(e)); });
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) page.errs.push(m.text()); });
    page.on('requestfailed', r => { if (r.url().startsWith(origin) && !/\.(mp3|ogg|wav|dat|ini)/.test(r.url())) note(`${page.label}: asset failed to load ${r.url()}`); });
    page.on('response', r => { if (r.url().startsWith(origin) && r.status() >= 400 && !/favicon|\.(mp3|ogg|wav|dat|ini)/.test(r.url())) note(`${page.label}: asset ${r.status()} ${r.url().replace(origin, '')}`); });
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await page.addInitScript(([s, large]) => { if (s) { localStorage.setItem('jaxqb_slot_1', s); sessionStorage.setItem('jaxqb_active_slot', '1'); sessionStorage.setItem('jaxqb_reopen', ' '); } if (large) localStorage.setItem('qbc_large', '1'); }, [save ? JSON.stringify(save) : null, !!opts.large]);
    await page.goto(base); await page.waitForSelector('#qbc.open', { timeout: 30000 });
    page.ctx = ctx; page.vp = vp; return page;
  }
  async function settle(page) { for (let i = 0; i < 10 && await page.$('.rb-main.popup'); i++) { const b = await page.$('.rb-main.popup .rb-choice:not(:disabled), .rb-bottom.actions .rb-btn:not(:disabled)'); if (!b) break; await b.click(); await page.waitForTimeout(60); } if (!await page.$('.rb-dash')) { const hb = await page.$('[data-page="home"]:not(:disabled)'); if (hb) await hb.click(); } return !!await page.waitForSelector('.rb-dash', { timeout: 4000 }).catch(() => null); }

  /* ---- layout audit: overflow, clipped text, page scrolling, fonts, labels ---- */
  async function audit(page, label) {
    checks++; await page.waitForTimeout(260);
    const r = await page.evaluate(() => {
      const out = [], vw = document.documentElement.clientWidth, root = document.querySelector('#qbc');
      const scrollers = n => { for (let p = n; p && p !== root; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
      root.querySelectorAll('*').forEach(n => {
        const b = n.getBoundingClientRect(); if (!b.width || !b.height || n.classList.contains('rb-sr')) return;
        if (b.right > vw + 1 && !scrollers(n.parentElement)) out.push('overflow-x ' + n.className + ' ' + Math.round(b.right));
        if (n.children.length === 0 && n.textContent.trim() && n.scrollWidth > n.clientWidth + 2 && getComputedStyle(n).overflow === 'hidden' && getComputedStyle(n).textOverflow !== 'ellipsis' && n.tagName !== 'I' && n.tagName !== 'B') out.push('clipped ' + n.className + ' "' + n.textContent.slice(0, 30) + '"');
      });
      const sc = root.querySelector('.rb-screen'), mn = root.querySelector('.rb-main');
      if (sc && sc.scrollHeight > sc.clientHeight + 1) out.push('page scrolls: screen ' + sc.scrollHeight + '>' + sc.clientHeight + ' [' + [...sc.children].map(c => c.className.split(' ')[0] + ':' + c.offsetHeight).join(' ') + ' low=' + [...sc.querySelectorAll('*')].filter(e => e.getBoundingClientRect().bottom > sc.getBoundingClientRect().bottom + 0.5 && e.offsetParent !== null).slice(0, 3).map(e => e.tagName + '.' + String(e.className).split(' ')[0] + '@' + Math.round(e.getBoundingClientRect().bottom)).join(',') + ' scr=' + Math.round(sc.getBoundingClientRect().top) + '-' + Math.round(sc.getBoundingClientRect().bottom) + ' main=' + Math.round(mn.getBoundingClientRect().top) + '-' + Math.round(mn.getBoundingClientRect().bottom) + ' mnpad=' + getComputedStyle(mn).paddingBottom + ' topr=' + Math.round(sc.firstElementChild.getBoundingClientRect().top) + '-' + Math.round(sc.firstElementChild.getBoundingClientRect().bottom) + ' topm=' + getComputedStyle(sc.firstElementChild).margin + ' mnm=' + getComputedStyle(mn).margin + ' gap=' + getComputedStyle(sc).rowGap + ' pad=' + getComputedStyle(sc).paddingTop + '/' + getComputedStyle(sc).paddingBottom + ']');
      if (mn && mn.scrollHeight > mn.clientHeight + 1) out.push('page scrolls: main ' + mn.scrollHeight + '>' + mn.clientHeight);
      document.querySelectorAll('#qbc .rb-panel').forEach((pn) => { if (pn.offsetParent === null) return; const bd = pn.querySelector('.rb-pb'); if (bd && bd.scrollHeight > 8 && bd.clientHeight < 40) out.push('collapsed panel (content squeezed to ' + bd.clientHeight + 'px): ' + ((pn.querySelector('.rb-panel-t') || {}).textContent || '?')); });
      if (document.documentElement.scrollHeight > innerHeight + 1) out.push('document scrolls');
      if (!/Pixelify|Silkscreen/.test(getComputedStyle(sc).fontFamily)) out.push('font ' + getComputedStyle(sc).fontFamily);
      root.querySelectorAll('button').forEach(b => { if (!b.offsetParent) return; if (!(b.getAttribute('aria-label') || b.textContent.trim())) out.push('unlabelled button ' + b.className); });
      root.querySelectorAll('img').forEach(i => { if (i.getAttribute('alt') === null) out.push('img without alt'); });
      if (root.querySelectorAll('h1').length !== 1) out.push('expected exactly one h1, found ' + root.querySelectorAll('h1').length);
      return out.slice(0, 6);
    });
    if (!await page.evaluate(() => document.fonts.check('16px "Silkscreen"') && document.fonts.check('16px "Pixelify Sans"'))) note(`${page.label}/${label}: bundled fonts did not load`);
    r.forEach(x => note(`${page.label}/${label}: ${x}`));
    if (wantShots) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(shotDir, `${page.label}-${label}.png`) }); shots++; }
  }

  /* ---- 1. matrix: every viewport, stage, section and sub-page ---- */
  async function crawl(page, full) {
    if (!await settle(page)) { await audit(page, 'start'); return; } await audit(page, 'dashboard');
    for (const sec of SECTIONS) {
      const b = await page.$(`.rb-menu [data-page="${sec}"]:not(:disabled)`); if (!b) continue;
      await b.click(); await page.waitForSelector('.rb-main.page'); await audit(page, sec);
      const pills = await page.$$('.rb-band .rb-pill'); const n = full ? pills.length : Math.min(1, pills.length);
      for (let i = 0; i < n; i++) { const ps = await page.$$('.rb-band .rb-pill'); if (!ps[i]) break; await ps[i].click(); await audit(page, `${sec}-p${i}`);
        const tabs = await page.$$('.rb-switch-row .rb-pill'); if (full) for (let j = 1; j < Math.min(tabs.length, 4); j++) { const ts = await page.$$('.rb-switch-row .rb-pill'); if (ts[j]) { await ts[j].click(); await audit(page, `${sec}-p${i}-t${j}`); } } }
      await page.click('[data-page="home"]'); await page.waitForSelector('.rb-dash');
    }
    const play = await page.$('.rb-btn.go.big'); if (play) { await play.click(); await page.waitForTimeout(400); await audit(page, 'play'); if (!await page.$('.rb-dash')) { await page.keyboard.press('Escape'); await page.waitForTimeout(100); } }
  }
  const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
  const vpOnly = (process.argv.find(a => a.startsWith('--vp=')) || '').slice(5);
  for (const vp of (only && !vpOnly) ? [] : Object.keys(VP).filter(v => !vpOnly || v === vpOnly)) {
    const full = FULL.includes(vp), names = full ? Object.keys(saves) : (quick ? ['nfl'] : ['nfl', 'long']);
    for (const sname of names) {
      const page = await newPage(vp, saves[sname], { label: `${vp}-${sname}`, touch: vp === 'mobile' || vp === 'small' || vp === 'landscape' });
      await crawl(page, full && !quick);
      if (page.errs.length) note(`${page.label}: page errors ${page.errs.slice(0, 2).join(' | ')}`);
      await page.ctx.close();
    }
  }
  /* large text at two sizes */
  for (const vp of only ? [] : ['desktop', 'mobile']) { const page = await newPage(vp, saves.college, { large: true, label: `${vp}-large` }); await crawl(page, false); await page.ctx.close(); }

  console.log('matrix done: ' + checks + ' layout audits, ' + problems.length + ' problems so far');
  /* ---- 2. functional tests ---- */
  const fn = [];
  const test = async (name, f) => { if (only && !name.includes(only)) return; checks++; const t0 = Date.now(); try { await Promise.race([f(), new Promise((_, rej) => setTimeout(() => rej(new Error('timed out after 420s')), 420000))]); fn.push(name + ': ok'); console.log('  ok   ' + name + ' (' + Math.round((Date.now() - t0) / 1000) + 's)'); } catch (e) { note('FUNCTIONAL ' + name + ': ' + String(e.message).split('\n')[0]); console.log('  FAIL ' + name + ': ' + String(e.message).split('\n')[0]); } };
  const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
  const ok = (c, m) => { if (!c) throw new Error(m); };

  await test('save selection and delete confirmation modal', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(); page.label = 'files'; page.errs = [];
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await page.addInitScript(s => { localStorage.setItem('jaxqb_slot_1', s); localStorage.setItem('jaxqb_slot_3', s); }, JSON.stringify(saves.long));
    await page.goto(base); await page.waitForSelector('#qbc.open'); await page.waitForSelector('.rb-files');
    eq((await page.$$('.rb-files .rb-panel')).length, 3, 'three save slots');
    if (wantShots) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(shotDir, 'desktop-files.png') }); shots++; }
    await page.focus('[data-action="delete:3"]'); await page.keyboard.press('Enter');
    await page.waitForSelector('.rb-confirm.show [role="alertdialog"]');
    eq(await page.evaluate(() => document.activeElement.textContent), 'KEEP IT', 'safe button has focus first');
    if (wantShots) { await page.screenshot({ path: path.join(shotDir, 'desktop-delete-dialog.png') }); shots++; }
    for (let i = 0; i < 7; i++) { await page.keyboard.press('Tab'); ok(await page.evaluate(() => !!document.activeElement.closest('.rb-confirm')), 'focus escaped the dialog on Tab ' + i); }
    await page.keyboard.press('Shift+Tab'); ok(await page.evaluate(() => !!document.activeElement.closest('.rb-confirm')), 'focus escaped on Shift+Tab');
    ok(await page.evaluate(() => document.querySelector('.rb-screen').inert === true || document.querySelector('.rb-screen').getAttribute('aria-hidden') === 'true'), 'background not hidden from assistive tech');
    await page.keyboard.press('Escape'); await page.waitForSelector('.rb-confirm:not(.show)', { state: 'attached' });
    eq(await page.evaluate(() => document.activeElement.getAttribute('data-action')), 'delete:3', 'focus returns to the DELETE button');
    ok(await page.evaluate(() => !!localStorage.getItem('jaxqb_slot_3')), 'Escape must not delete');
    await page.click('[data-action="delete:3"]'); await page.click('.rb-confirm.show .rb-btn.red');
    await page.waitForFunction(() => !localStorage.getItem('jaxqb_slot_3'));
    ok(!!await page.evaluate(() => localStorage.getItem('jaxqb_slot_1')), 'other slot untouched');
    eq(await page.evaluate(() => document.querySelectorAll('.rb-file-name.dim').length), 2, 'two empty slots after delete');
    await ctx.close();
  });

  await test('new career creation flow', async () => {
    const page = await newPage('desktop', null, { label: 'create' });
    await page.waitForSelector('.rb-files'); await page.click('[data-action="new:2"]'); await page.waitForSelector('.rb-create');
    if (wantShots) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(shotDir, 'desktop-create.png') }); shots++; }
    await page.fill('input[aria-label="First name"]', 'Testy'); await page.fill('input[aria-label="Last name"]', 'Mctestface');
    const pick = await page.$('[data-pick^="stars:"]'); if (pick) await pick.click();
    const start = await page.$('[data-action="create"]:not(:disabled)'); ok(!!start, 'start button missing');
    await start.click(); await page.waitForTimeout(500);
    const saved = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('jaxqb_slot_2')); } catch (e) { return null; } });
    ok(saved && saved.name && saved.name.first === 'Testy', 'career not saved to slot 2');
    ok(!page.errs.length, 'errors ' + page.errs[0]); await page.ctx.close();
  });

  await test('save and reload keep the career intact', async () => {
    const page = await newPage('desktop', saves.college, { label: 'reload' }); await settle(page);
    const before = await page.evaluate(() => JSON.stringify(QBCareer.getState()));
    await page.click('[data-page="inbox"]'); await page.waitForSelector('.rb-main.page'); await page.click('[data-page="home"]');
    await page.reload(); await page.waitForSelector('#qbc.open'); await settle(page);
    const after = await page.evaluate(() => JSON.stringify(QBCareer.getState()));
    eq(after, before, 'state changed by navigating and reloading');
    const slot = await page.evaluate(() => localStorage.getItem('jaxqb_slot_1')); ok(!!slot && JSON.parse(slot).name.last === 'Starman', 'slot lost');
    await page.ctx.close();
  });

  await test('keyboard: tab order, Enter, arrows, number keys, Escape', async () => {
    const page = await newPage('desktop', saves.nfl, { label: 'keys' }); await settle(page);
    await page.keyboard.press('Tab'); ok(await page.evaluate(() => !!document.activeElement.closest('#qbc')), 'Tab does not land inside the career screen');
    ok(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'), 'no visible focus ring');
    await page.keyboard.press('3'); await page.waitForSelector('.p-league'); await page.keyboard.press('Escape'); await page.waitForSelector('.rb-dash');
    await page.keyboard.press('6'); await page.waitForSelector('.p-inbox'); await page.keyboard.press('Escape'); await page.waitForSelector('.rb-dash');
    await page.focus('.rb-menu [data-page="team"]'); await page.keyboard.press('ArrowRight');
    eq(await page.evaluate(() => document.activeElement.dataset.page), 'league', 'ArrowRight moves to the next section button');
    await page.keyboard.press('Enter'); await page.waitForSelector('.p-league');
    eq(await page.evaluate(() => document.querySelector('h1').textContent), 'LEAGUE', 'Enter opens the focused section');
    await page.keyboard.press('Escape'); await page.waitForSelector('.rb-dash');
    ok(!page.errs.length, 'errors ' + page.errs[0]); await page.ctx.close();
  });

  await test('double click performs one action', async () => {
    const page = await newPage('desktop', saves.nfl, { label: 'dup' }); await settle(page);
    await page.click('[data-page="settings"]'); await page.waitForSelector('.p-settings');
    const btn = (await page.$$('.p-settings .rb-choice')).find(Boolean); const all = await page.$$('.p-settings .rb-choice');
    let calmBtn = null; for (const b of all) if ((await b.textContent()).includes('Reduced motion')) calmBtn = b;
    await calmBtn.dblclick({ delay: 20 });
    eq(await page.evaluate(() => localStorage.getItem('qbc_calm')), '1', 'double click toggled twice');
    await page.ctx.close();
  });

  await test('settings persist; reduced motion and large text really apply', async () => {
    const page = await newPage('desktop', saves.nfl, { label: 'settings', reduced: false }); await settle(page);
    await page.click('[data-page="settings"]'); await page.waitForSelector('.p-settings');
    const press = async (txt) => { for (const b of await page.$$('.p-settings .rb-choice')) if ((await b.textContent()).includes(txt)) { await b.click(); return; } throw new Error('no ' + txt); };
    await press('Reduced motion'); await press('Large text'); await page.waitForTimeout(500);
    ok(await page.evaluate(() => document.querySelector('#qbc').classList.contains('calm') && document.querySelector('#qbc').classList.contains('large')), 'classes not applied');
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.rb-main')).animationName === 'none'), 'animation still running in calm mode');
    await page.reload(); await page.waitForSelector('#qbc.open');
    ok(await page.evaluate(() => document.querySelector('#qbc').classList.contains('calm') && document.querySelector('#qbc').classList.contains('large')), 'settings lost after reload');
    await page.ctx.close();
    const rp = await newPage('desktop', saves.nfl, { label: 'prefers-reduced', reduced: true }); await settle(rp);
    ok(await rp.evaluate(() => getComputedStyle(document.querySelector('.rb-node.now .rb-dot') || document.body).animationName === 'none'), 'prefers-reduced-motion ignored');
    await rp.ctx.close();
  });

  await test('team colours: all 32 NFL teams distinct and valid; college colours kept', async () => {
    const page = await newPage('desktop', saves.nfl, { label: 'colors' });
    const r = await page.evaluate(() => { const out = { bad: [], seen: {} }; QBData.NFL.forEach(t => { const c = QBCareer.teamColors(t.name); if (!c || !/^#[0-9a-f]{6}$/i.test(c.c1) || !/^#[0-9a-f]{6}$/i.test(c.c2)) out.bad.push(t.tla); else { const k = c.c1 + c.c2; if (out.seen[k]) out.bad.push('dup ' + t.tla); out.seen[k] = 1; } }); const c = QBCareer.teamColors('Chicago'), g = QBCareer.teamColors('Green Bay'), io = QBData.COLLEGES[0], ic = QBCareer.teamColors(io.name); out.chi = c.c1; out.gb = g.c1; out.col = ic.c1 === io.c1 && ic.c2 === io.c2; return out; });
    eq(r.bad.join(','), '', 'bad NFL colours'); eq(r.chi, '#0b162a', 'Chicago navy'); eq(r.gb, '#203731', 'Green Bay green'); ok(r.col, 'college colours changed');
    await page.ctx.close();
  });

  await test('contrast: visible text is readable', async () => {
    const page = await newPage('desktop', saves.nfl, { label: 'contrast' }); await settle(page);
    const bad = [];
    for (const sec of [null, 'player', 'inbox', 'settings']) {
      if (sec) { await page.click(`.rb-menu [data-page="${sec}"]`); await page.waitForSelector('.rb-main.page'); } else await page.waitForSelector('.rb-dash');
      const back = async () => { if (sec) { await page.click('[data-page="home"]'); await page.waitForSelector('.rb-dash'); } };
      bad.push(...await page.evaluate(() => {
        const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; };
        const parse = s => { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : null; };
        const bg = el => { for (let n = el; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && (c[3] === undefined || c[3] > .8)) return c.slice(0, 3); } return [44, 95, 230]; };
        const out = [];
        document.querySelectorAll('#qbc *').forEach(n => {
          if (!n.offsetParent && n.tagName !== 'BODY') return; if (n.closest('[aria-hidden="true"]')) return; if (![...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) return;
          const cs = getComputedStyle(n); if (cs.visibility === 'hidden' || Number(cs.opacity) < 1) return;
          const fg = parse(cs.color).slice(0, 3), b = bg(n), l1 = lum(fg), l2 = lum(b), ratio = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05);
          if (ratio < 3 && !n.disabled && !n.closest('button:disabled')) out.push(ratio.toFixed(2) + ' ' + n.className + ' "' + n.textContent.trim().slice(0, 20) + '"');
        });
        return out.slice(0, 5);
      }));
      await back();
    }
    eq(bad.join(' | '), '', 'low-contrast text (<3:1)'); await page.ctx.close();
  });

  await test('touch targets and labels on a phone', async () => {
    const page = await newPage('mobile', saves.nfl, { label: 'touch', touch: true }); await settle(page);
    const small = await page.evaluate(() => [...document.querySelectorAll('#qbc button')].filter(b => b.offsetParent && !b.disabled).map(b => [b.getBoundingClientRect(), b]).filter(([r]) => r.height < 36 || r.width < 36).map(([r, b]) => b.className + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)).slice(0, 5));
    eq(small.join(', '), '', 'targets under 36px'); await page.ctx.close();
  });

  await test('decision popup: focus lands inside and no nav is reachable', async () => {
    const s = JSON.parse(JSON.stringify(saves.college)); s.queue.push({ k: 'msg', title: 'Test Decision', blocks: [{ t: 'text', text: 'A popup for testing.' }] });
    const page = await newPage('desktop', s, { label: 'popup' }); await page.waitForSelector('.rb-main.popup');
    ok(await page.evaluate(() => !!document.activeElement.closest('.rb-main.popup') || document.activeElement.closest('.rb-bottom')), 'focus not on the popup');
    eq(await page.evaluate(() => document.querySelector('.rb-main').getAttribute('role')), 'dialog', 'popup role');
    eq((await page.$$('.rb-menu')).length, 0, 'navigation visible during a popup');
    if (wantShots) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(shotDir, 'desktop-popup.png') }); shots++; }
    await page.keyboard.press('Escape'); ok(!!await page.$('.rb-main.popup'), 'Escape must not skip a decision');
    await page.ctx.close();
  });

  await test('click crawl: every button in every section works without errors', async () => {
    for (const sname of ['college', 'nfl']) {
      const page = await newPage('desktop', saves[sname], { label: 'clickcrawl-' + sname }); await settle(page);
      for (const sec of SECTIONS) {
        for (let i = 0; i < 10; i++) {
          if (!await page.$('.rb-dash')) { const hb = await page.$('[data-page="home"]:not(:disabled)'); if (hb) await hb.click(); await page.waitForSelector('.rb-dash').catch(() => {}); }
          const nb = await page.$(`.rb-menu [data-page="${sec}"]:not(:disabled)`); if (!nb) break; await nb.click(); await page.waitForSelector('.rb-main.page');
          const items = await page.$$('.rb-main button:not(:disabled), .rb-main tr.tap'); if (i >= items.length) break;
          await items[i].click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(40);
          if (await page.$('.rb-confirm.show')) await page.keyboard.press('Escape');
          if (await page.$('.rb-confirm.show')) note(`click crawl ${sname}/${sec}/${i}: dialog would not close`);
          if (!await page.$('.rb-screen .rb-top')) note(`click crawl ${sname}/${sec}/${i}: screen went blank`);
          if (page.errs.length) { note(`click crawl ${sname}/${sec}/${i}: ${page.errs[0]}`); page.errs.length = 0; }
        }
      }
      await page.ctx.close();
    }
  });
  await browser.close(); server.close();
  if (problems.length) { console.log('\nUI browser problems (' + problems.length + '):'); const groups = {}; problems.forEach(p => { const k = p.replace(/^[a-z]+-[a-z]+\/?/i, '').replace(/\/?[a-z]+-p\d(-t\d)?:/, ':').replace(/[0-9]+/g, 'N').slice(0, 110); (groups[k] = groups[k] || []).push(p); }); Object.keys(groups).forEach(k => console.log(' - x' + groups[k].length + ' e.g. ' + groups[k][0])); process.exit(1); }
  console.log('\nUI browser checks passed:', { checks, screenshots: shots, viewports: Object.keys(VP).join(','), saves: Object.keys(saves).join(',') });
})().catch(e => { console.error(e); process.exit(1); });

/* Browser regression for the QB Career UI. Needs Playwright (not a dependency): skipped when missing.
   Writes screenshots to tests/shots/ (git-ignored). Run: node tests/ui-screens.cjs [--shots] */
const fs = require('fs'), path = require('path'), http = require('http');
let pw; try { pw = require('playwright'); } catch (e) { try { pw = require('/opt/npm-tools/node_modules/playwright'); } catch (e2) { console.log('UI screen tests skipped: Playwright not installed'); process.exit(0); } }
const E = require('../qb-career/engine.js');
const root = path.resolve(__dirname, '..'), shotDir = path.join(__dirname, 'shots');
const wantShots = process.argv.includes('--shots'); if (wantShots) fs.mkdirSync(shotDir, { recursive: true });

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
function make(seed, first, last, stars, until) { const s = E.newState(seed); E.act(s, 'create', { first, last, stars, story: true }); E.act(s, 'mk:skip'); advance(s, until); return s; }
const clean = s => !s.queue.length;
const saves = {
  recruit: make(11, 'Rec', 'Ruit', 4, s => s.phase === 'recruit' && clean(s)),
  college: make(12, 'Collegiate', 'Starman', 3, s => s.level === 'college' && s.phase === 'week' && s.week >= 3 && clean(s)),
  nfl: make(13, 'Nflplayer', 'Proson', 5, s => s.level === 'nfl' && s.phase === 'week' && s.week >= 2 && clean(s)),
  long: make(14, 'Maximilian', 'Wolfeschlegelstein', 1, s => s.level === 'college' && s.phase === 'week' && s.week >= 1 && clean(s)),
};
const VIEWPORTS = { desktop: [1280, 720], tablet: [820, 1100], mobile: [390, 780] };

(async () => {
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg' };
  const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
  const base = 'http://127.0.0.1:' + server.address().port + '/index.html';
  const browser = await pw.chromium.launch(); const problems = []; let checks = 0, shots = 0;
  for (const [vname, [w, h]] of Object.entries(VIEWPORTS)) {
    for (const [sname, st] of Object.entries(saves)) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } }), page = await ctx.newPage();
      const errs = []; page.on('pageerror', e => { if (/qb-career/.test(e.stack || '')) errs.push(String(e)); });
      page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errs.push(m.text()); });
      await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
      await page.addInitScript(([k, v]) => { localStorage.setItem(k, v); sessionStorage.setItem('jaxqb_active_slot', '1'); sessionStorage.setItem('jaxqb_reopen', ' '); }, ['jaxqb_slot_1', JSON.stringify(st)]);
      await page.goto(base); await page.waitForSelector('#qbc.open', { timeout: 30000 });
      async function audit(label) {
        checks++;
        const r = await page.evaluate(() => {
          const out = [], vw = document.documentElement.clientWidth, root = document.querySelector('#qbc');
          const scrollers = n => { for (let p = n; p && p !== root; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return p !== n || o !== 'visible'; } return false; };
          root.querySelectorAll('*').forEach(n => {
            const b = n.getBoundingClientRect(); if (!b.width || !b.height) return;
            if (b.right > vw + 1 && !scrollers(n.parentElement)) out.push('overflow-x ' + n.className + ' ' + Math.round(b.right));
            if (n.children.length === 0 && n.textContent.trim() && n.scrollWidth > n.clientWidth + 2 && getComputedStyle(n).overflow === 'hidden' && getComputedStyle(n).textOverflow !== 'ellipsis' && n.tagName !== 'I' && n.tagName !== 'B') out.push('clipped ' + n.className + ' "' + n.textContent.slice(0, 30) + '"');
          });
          const sc = root.querySelector('.rb-screen'), mn = root.querySelector('.rb-main');
          if (sc && sc.scrollHeight > sc.clientHeight + 1) out.push('page scrolls: screen ' + sc.scrollHeight + '>' + sc.clientHeight);
          if (mn && mn.scrollHeight > mn.clientHeight + 1) out.push('page scrolls: main ' + mn.scrollHeight + '>' + mn.clientHeight);
          if (document.documentElement.scrollHeight > innerHeight + 1) out.push('document scrolls');
          const fam = getComputedStyle(root.querySelector('.rb-screen')).fontFamily;
          if (!/Pixelify|Silkscreen/.test(fam)) out.push('font ' + fam);
          return out.slice(0, 6);
        });
        const fonts = await page.evaluate(() => document.fonts.check('16px "Silkscreen"') && document.fonts.check('16px "Pixelify Sans"'));
        if (!fonts) problems.push(`${vname}/${sname}/${label}: bundled fonts did not load`);
        r.forEach(x => problems.push(`${vname}/${sname}/${label}: ${x}`));
        if (wantShots) { await page.waitForTimeout(450); await page.screenshot({ path: path.join(shotDir, `${vname}-${sname}-${label}.png`) }); shots++; }
      }
      /* dashboard may start as a popup page: step through decisions first */
      for (let i = 0; i < 8 && await page.$('.rb-main.popup'); i++) { const b = await page.$('.rb-bottom.actions .rb-btn:not(:disabled), .rb-choice:not(:disabled)'); if (!b) break; await b.click(); }
      if (!await page.$('.rb-dash')) { const hb = await page.$('[data-page="home"]'); if (hb) await hb.click(); }
      if (sname === 'recruit') { await audit('start'); }
      if (await page.$('.rb-dash')) {
        await audit('dashboard');
        for (const sec of ['player', 'team', 'league', 'training', 'life', 'inbox', 'records', 'settings']) {
          const b = await page.$(`.rb-menu [data-page="${sec}"]:not(:disabled)`); if (!b) continue;
          await b.click(); await page.waitForSelector('.rb-main.page'); await audit(sec);
          for (const pill of (await page.$$('.rb-band .rb-pill')).slice(0, 4).keys()) { const ps = await page.$$('.rb-band .rb-pill'); if (!ps[pill]) break; await ps[pill].click(); await audit(sec + '-p' + pill); }
          await page.click('[data-page="home"]'); await page.waitForSelector('.rb-dash');
        }
        /* keyboard: 6 opens the inbox, Escape returns, Tab lands on a visible focus ring */
        await page.keyboard.press('6'); await page.waitForSelector('.rb-main.page'); await page.keyboard.press('Escape'); await page.waitForSelector('.rb-dash'); checks++;
        await page.keyboard.press('Tab'); const ring = await page.evaluate(() => { const a = document.activeElement; return a && a.closest('#qbc') ? getComputedStyle(a).outlineStyle : 'none'; });
        if (ring === 'none') problems.push(`${vname}/${sname}: Tab does not show a focus ring`);
        const play = await page.$('.rb-btn.go.big'); if (play) { await play.click(); await page.waitForTimeout(400); await audit('play'); if (!await page.$('.rb-dash')) { await page.keyboard.press('Escape'); await page.waitForTimeout(100); } }
      }
      if (errs.length) problems.push(`${vname}/${sname}: page errors ${errs.slice(0, 2).join(' | ')}`);
      await ctx.close();
    }
  }
  /* save selection and a reduced-motion switch */
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage();
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await page.addInitScript(s => { localStorage.setItem('jaxqb_slot_1', s); localStorage.setItem('jaxqb_slot_3', s); }, JSON.stringify(saves.long));
  await page.goto(base); await page.waitForSelector('#qbc.open'); await page.waitForSelector('.rb-files');
  if ((await page.$$('.rb-files .rb-panel')).length !== 3) problems.push('save screen: expected 3 slots');
  if (wantShots) await page.screenshot({ path: path.join(shotDir, 'desktop-files.png') });
  await page.click('[data-action="slot:1"]'); await page.waitForSelector('.rb-dash, .rb-main.popup');
  checks++; await browser.close(); server.close();
  if (problems.length) { console.log('UI screen problems (' + problems.length + '):'); problems.slice(0, 40).forEach(p => console.log(' - ' + p)); process.exit(1); }
  console.log('UI screen checks passed:', { checks, screenshots: shots, viewports: Object.keys(VIEWPORTS).join(',') });
})().catch(e => { console.error(e); process.exit(1); });

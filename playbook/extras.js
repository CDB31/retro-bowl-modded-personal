/* On-field extras: weather and home field, pre-snap reads, the game log behind highlights, hits and
   play-calling stats, and the difficulty settings. Everything here is a visitor to the game: if the
   engine or the career is missing, nothing runs. */
(function (root) {
  "use strict";
  var KEY = "jaxqb_settings";
  var DEFAULTS = { defense: 1, fatigue: 1, adapt: 1, weather: 1, reads: 1 };
  var settings = load();
  function load() {
    var s = {}, k, saved = {};
    try { saved = JSON.parse(root.localStorage.getItem(KEY) || "{}") || {}; } catch (e) { saved = {}; }
    for (k in DEFAULTS) s[k] = typeof saved[k] === "number" && isFinite(saved[k]) ? saved[k] : DEFAULTS[k];
    return s;
  }
  function set(k, v) { if (k in DEFAULTS && isFinite(v)) { settings[k] = Number(v); try { root.localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) {} } }

  /* ---------- weather ---------- */
  var KINDS = {
    clear: { label: "CLEAR", speed: 1, wind: 0 },
    wind: { label: "WINDY", speed: 1, wind: 0.2 },
    rain: { label: "RAIN", speed: 0.97, wind: 0.05 },
    snow: { label: "SNOW", speed: 0.95, wind: 0.05 }
  };
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); }
  function pickWeather(cfg) {
    var r = (hash(String(cfg && cfg.id || "x") + "|wx") % 1000) / 1000, kind = r < 0.55 ? "clear" : r < 0.72 ? "wind" : r < 0.88 ? "rain" : "snow";
    var side = (hash(String(cfg && cfg.id || "x") + "|dir") % 2) ? 1 : -1;
    return { kind: kind, side: side };
  }
  var game = null; // the match being logged
  function start(cfg) {
    var wx = settings.weather ? pickWeather(cfg) : { kind: "clear", side: 1 };
    game = { id: cfg && cfg.id, home: !cfg || cfg.home !== false, wx: wx, hits: 0, plays: {}, byPlay: {}, spots: [], highlights: [], lastScore: null, ctx: null };
    root.QBExtras.wx = KINDS[wx.kind];
    root.QBExtras.wxSide = wx.side;
    buildOverlay();
  }
  function stop() { game = null; root.QBExtras.wx = KINDS.clear; root.QBExtras.wxSide = 1; var o = document.getElementById("qbx-wx"); if (o) o.style.display = "none"; hud(""); }

  /* ---------- the game log ---------- */
  function spot(i) {
    if (!game) return;
    var t = (game.plays[i.kind] = game.plays[i.kind] || { n: 0, yds: 0, ok: 0 }), need = i.down === 1 ? 0.4 : i.down === 2 ? 0.6 : 1, ok = i.gain >= Math.max(1, (i.dist || 10) * need);
    t.n++; t.yds += i.gain; if (ok) t.ok++;
    var p = (game.byPlay[i.id] = game.byPlay[i.id] || { name: i.name, kind: i.kind, n: 0, yds: 0, ok: 0 });
    p.n++; p.yds += i.gain; if (ok) p.ok++;
    if (i.qbCarry && i.gain <= 1) game.hits++;
    else if (i.qbCarry) game.hits += i.gain > 8 ? 0 : 1;
    if (i.gain >= 20 && i.caught) {
      game.highlights.push({ type: i.gain >= 40 ? "BOMB" : i.kind === "pass" ? "BIG CATCH" : "BREAKAWAY", yds: i.gain, desc: (i.who ? i.who + " " : "") + i.gain + " yards on " + i.name, q: i.q, time: i.time });
    }
    game.lastSpot = i;
    if (i.score) game.lastScore = game.lastScore || i.score;
  }
  /* Touchdowns show up as a score change between plays. */
  function watchScore() {
    var m = firstOf(71); if (!game || !m || !m._Sb1) return;
    var human = Number(m._0z) ? 1 : 0, mine = Number(m._Sb1[human]) || 0;
    if (game.mine === undefined) game.mine = mine;
    if (mine - game.mine >= 6) {
      var l = game.lastSpot;
      game.highlights.push({ type: "TOUCHDOWN", yds: l ? Math.max(0, l.gain) : 0, desc: (l && l.who ? l.who + " scores" : "Touchdown") + (l && l.gain > 0 ? " from " + l.gain : ""), q: Number(m._Wy), time: Number(m._r11) });
    }
    game.mine = mine;
  }
  function summary() {
    if (!game) return {};
    var hl = game.highlights.slice().sort(function (a, b) { return b.yds - a.yds; }).slice(0, 8);
    return { hits: game.hits, highlights: hl, playStats: { kinds: game.plays, byPlay: game.byPlay }, weather: game.wx.kind, home: game.home };
  }

  /* ---------- helpers ---------- */
  function firstOf(o) { var v = root._si && root._si(o); if (!v) return null; for (var k in v) return v[k]; return null; }
  function ball() { return root.global && root.global._d01 !== undefined ? (function () { var v = root._si(root.global._d01); for (var k in v) return v[k]; return null; })() : null; }
  function running() { return root.QBMatch && root.QBMatch.running && root.QBMatch.running(); }

  /* ---------- pre-snap read ---------- */
  function read() {
    var m = firstOf(71), b = ball(); if (!m || !b || !settings.reads) return "";
    var all = root._si(73), sc = Number(m._B01), qb = null, defs = [], blockers = 0, key;
    for (key in all) { var o = all[key]; if (!o || typeof o !== "object") continue; if (o._lT && Number(o._O01) === 1 && o._7j > 0) qb = o; }
    if (!qb) return "";
    var f = Number(qb._L11) < 0 ? -1 : 1;
    for (key in all) {
      var d = all[key];
      if (!d || typeof d !== "object" || !d.id || d._lT) continue;
      var pos = Number(d._O01); if (pos < 6 || pos > 9) continue;
      defs.push({ pos: pos, depth: (d.x - sc) * f / 20 * -1 * -1, w: Math.abs(d.y - 300) });
    }
    if (defs.length < 8) return "";
    defs.forEach(function (d) { d.depth = Math.abs(d.depth); });
    var deep = defs.filter(function (d) { return (d.pos === 9 || d.pos === 8) && d.depth >= 6; }).length;
    var box = defs.filter(function (d) { return d.depth <= 3 && d.w <= 140; }).length;
    var press = defs.filter(function (d) { return d.pos === 8 && d.depth <= 2.5; }).length;
    var rushers = defs.filter(function (d) { return d.pos === 7 && d.depth <= 1.2; }).length + defs.filter(function (d) { return d.pos === 9 && d.depth <= 3; }).length;
    var shell = deep >= 2 ? "2-HIGH" : deep === 1 ? "1-HIGH" : "0-HIGH";
    var cover = press >= 2 && deep <= 1 ? "MAN" : "ZONE";
    var boxTag = box >= 9 ? "STACKED BOX" : box <= 6 ? "LIGHT BOX" : "";
    var blitz = rushers >= 3 ? "BLITZ LOOK" : "";
    var tip = blitz ? "Hot route (H) or throw quick" : boxTag === "LIGHT BOX" ? "Run it" : boxTag === "STACKED BOX" ? "Throw it" : cover === "MAN" ? "Beat man with crossers" : shell === "2-HIGH" ? "Attack the middle seam" : "Take the short stuff";
    return [shell, cover, boxTag, blitz].filter(Boolean).join(" · ") + "  >  " + tip;
  }

  /* ---------- HUD, overlay, settings panel ---------- */
  var hudEl = null, lastHud = "";
  function hud(text) {
    if (!hudEl) {
      hudEl = document.createElement("div"); hudEl.id = "qbx-hud"; document.body.appendChild(hudEl);
    }
    if (text === lastHud) return; lastHud = text;
    hudEl.textContent = text; hudEl.style.display = text ? "block" : "none";
  }
  function pregame() { var m = firstOf(71), b = ball(); return !!(m && b && Number(b._kp) === 0 && Number(m._Vy) === 3); }
  var readFor = "";
  function tickHud() {
    if (!game || !running()) { hud(""); return; }
    watchScore();
    if (!pregame()) { readFor = ""; hud(""); return; }
    var m = firstOf(71), key = [m._Wy, m._t11, m._B01, Math.round(Number(m._r11) * 10)].join("|");
    if (key !== readFor) { readFor = key; var r = read(); hud((r ? "READ: " + r + "\n" : "") + weatherLine()); }
  }
  function weatherLine() {
    if (!game) return "";
    var k = KINDS[game.wx.kind];
    return k.label + " · " + (game.home ? "HOME" : "ROAD") + (k.wind ? " · WIND " + (game.wx.side > 0 ? "DOWN" : "UP") + "FIELD-SIDE" : "") + "   [H] HOT ROUTE";
  }
  var canvas = null, parts = [];
  function buildOverlay() {
    if (!canvas) {
      canvas = document.createElement("canvas"); canvas.id = "qbx-wx"; document.body.appendChild(canvas);
      root.addEventListener("resize", sizeCanvas);
    }
    canvas.style.display = game && (game.wx.kind === "rain" || game.wx.kind === "snow") ? "block" : "none";
    sizeCanvas(); parts = [];
    var n = game && game.wx.kind === "rain" ? 90 : 60;
    for (var i = 0; i < n; i++) parts.push({ x: Math.random(), y: Math.random(), v: 0.4 + Math.random() * 0.6 });
  }
  function sizeCanvas() { if (canvas) { canvas.width = root.innerWidth; canvas.height = root.innerHeight; } }
  function drawWeather(step) {
    if (!canvas || !game || canvas.style.display === "none") return;
    var c = canvas.getContext("2d"), w = canvas.width, h = canvas.height, rain = game.wx.kind === "rain";
    c.clearRect(0, 0, w, h);
    c.fillStyle = c.strokeStyle = rain ? "rgba(190,210,255,0.55)" : "rgba(255,255,255,0.85)"; c.lineWidth = 2;
    parts.forEach(function (p) {
      p.y += (rain ? 0.022 : 0.004) * p.v * step; p.x += (rain ? -0.004 : 0.0015 * Math.sin(p.y * 20)) * p.v * step;
      if (p.y > 1) { p.y = 0; p.x = Math.random(); } if (p.x < 0) p.x = 1;
      if (rain) { c.beginPath(); c.moveTo(p.x * w, p.y * h); c.lineTo(p.x * w - 3, p.y * h + 12); c.stroke(); } else c.fillRect(p.x * w, p.y * h, 4, 4);
    });
  }
  /* Wind pushes a thrown ball sideways a little. */
  function windPush(step) {
    if (!game || !game.wx || !KINDS[game.wx.kind].wind) return;
    var b = ball(); if (!b || Number(b._kp) !== 11) return;
    b.y += KINDS[game.wx.kind].wind * game.wx.side * (Number(settings.weather) || 0) * step;
  }
  // Normalize to 60 Hz; cap long pauses to avoid ball teleports.
  var lastFrame = null;
  function loop(now) {
    if (typeof now !== "number" || !isFinite(now)) { root.requestAnimationFrame(loop); return; }
    var step = lastFrame === null ? 1 : Math.max(0, Math.min(3, (now - lastFrame) / (1000 / 60)));
    lastFrame = now;
    try { windPush(step); drawWeather(step); } catch (e) { console.warn("QB weather:", e); }
    root.requestAnimationFrame(loop);
  }

  /* settings + play stats panel */
  var gear = null, panel = null;
  function panelHtml() {
    var rows = [["defense", "DEFENDERS", ["EASY", "NORMAL", "HARD"], [0.8, 1, 1.25]], ["fatigue", "STAMINA", ["OFF", "NORMAL", "HIGH"], [0, 1, 1.6]],
      ["adapt", "DEFENSE ADAPTS", ["LESS", "NORMAL", "MORE"], [0.5, 1, 1.5]], ["weather", "WEATHER", ["OFF", "ON"], [0, 1]], ["reads", "PRE-SNAP READS", ["OFF", "ON"], [0, 1]]];
    var h = "<h4>OPTIONS</h4>";
    rows.forEach(function (r) {
      h += "<div class='qbx-row'><span>" + r[1] + "</span>";
      r[2].forEach(function (lab, i) { h += "<button data-k='" + r[0] + "' data-v='" + r[3][i] + "' class='" + (Math.abs(settings[r[0]] - r[3][i]) < 0.01 ? "on" : "") + "'>" + lab + "</button>"; });
      h += "</div>";
    });
    h += "<h4>PLAY STATS</h4>";
    var s = summary(), by = s.playStats ? s.playStats.byPlay : {}, list = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 8);
    if (!list.length) h += "<p>No plays logged yet this game.</p>";
    else {
      h += "<table><tr><th>PLAY</th><th>#</th><th>AVG</th><th>OK%</th></tr>";
      list.forEach(function (p) {
        var ok = Math.round(p.ok * 100 / p.n), cooked = p.n >= 3 && ok < 35;
        h += "<tr class='" + (cooked ? "cooked" : "") + "'><td>" + p.name + (cooked ? " (COOKED)" : "") + "</td><td>" + p.n + "</td><td>" + (p.yds / p.n).toFixed(1) + "</td><td>" + ok + "</td></tr>";
      });
      h += "</table>";
      var k = s.playStats.kinds, tot = (k.pass ? k.pass.n : 0) + (k.run ? k.run.n : 0) + (k.option ? k.option.n : 0) || 1;
      h += "<p>PASS " + Math.round(100 * (k.pass ? k.pass.n : 0) / tot) + "% · RUN " + Math.round(100 * (k.run ? k.run.n : 0) / tot) + "% · OPTION " + Math.round(100 * (k.option ? k.option.n : 0) / tot) + "%</p>";
    }
    return h;
  }
  function buildGear() {
    gear = document.createElement("button"); gear.id = "qbx-gear"; gear.textContent = "OPT"; document.body.appendChild(gear);
    panel = document.createElement("div"); panel.id = "qbx-panel"; document.body.appendChild(panel);
    gear.addEventListener("click", function () { panel.style.display = panel.style.display === "block" ? "none" : "block"; if (panel.style.display === "block") panel.innerHTML = panelHtml(); });
    panel.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button[data-k]"); if (!b) return;
      set(b.getAttribute("data-k"), Number(b.getAttribute("data-v"))); panel.innerHTML = panelHtml();
    });
  }
  function gearTick() { if (gear) gear.style.display = running() ? "block" : "none"; if (panel && !running()) panel.style.display = "none"; }

  root.QBExtras = { settings: settings, set: set, start: start, stop: stop, spot: spot, summary: summary, read: read, wx: KINDS.clear, wxSide: 1, kinds: KINDS,
    homeEdge: function () { return game && !game.home ? 0.35 : 0; }, hash: hash };
  function boot() { buildGear(); root.setInterval(function () { try { tickHud(); gearTick(); } catch (e) { console.error("Extras:", e); } }, 300); loop(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : this);

/* QB Career: small shared helpers for the career-layer modules (staff, rivals, awards, injuries,
   off-field deals, highlights, sharing). Same seeded generator as the engine: it advances s.rs. */
(function (root) {
  "use strict";
  var D = root.QBData || (typeof require === "function" ? require("./data.js") : null);

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(s) {
    s.rs = (s.rs + 0x6d2b79f5) | 0;
    var t = Math.imul(s.rs ^ (s.rs >>> 15), 1 | s.rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function ri(s, a, b) { return a + Math.floor(rnd(s) * (b - a + 1)); }
  function chance(s, p) { return rnd(s) < p; }
  function gauss(s) { return (rnd(s) + rnd(s) + rnd(s) + rnd(s) - 2) * 1.73; }
  function pick(s, arr) { return arr[Math.floor(rnd(s) * arr.length)]; }
  function shuffle(s, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd(s) * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function hash(str) { var h = 2166136261; str = String(str); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function name(s) { return pick(s, D.FIRST_NAMES) + " " + pick(s, D.LAST_NAMES); }
  function stars(n) { var o = ""; for (var i = 0; i < 5; i++) o += i < n ? "\u2605" : "\u00b7"; return o; }
  function money(k) { return k >= 1000 ? "$" + (k / 1000).toFixed(1) + "M" : "$" + Math.round(k) + "K"; }
  function btn(id, label, extra) { var o = { id: id, label: label }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }
  function pct(n, d) { return d ? Math.round(n / d * 100) : 0; }

  var QBX = { clamp: clamp, rnd: rnd, ri: ri, chance: chance, gauss: gauss, pick: pick, shuffle: shuffle, hash: hash, name: name, stars: stars, money: money, btn: btn, pct: pct };
  root.QBX = QBX;
  if (typeof module !== "undefined" && module.exports) module.exports = QBX;
})(typeof window !== "undefined" ? window : globalThis);

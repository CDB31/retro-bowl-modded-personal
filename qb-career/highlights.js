/* QB Career: highlight reel. Keeps your best plays of the career (top 12) from r.highlights on match results,
   plus plays synthesized from the stat line when a game was simmed. State: s.hl = { list: [...] }. */
(function (root) {
  "use strict";
  var X = root.QBX || (typeof require === "function" ? require("./xt.js") : null);
  var TYPES = { td: "Touchdown pass", run: "Touchdown run", deep: "Deep ball", clutch: "Clutch throw", scramble: "Scramble", pick6: "Pick avoided", cmp: "Big completion" };
  var CAP = 12;

  function ensure(s) { if (!s.hl) s.hl = { list: [] }; return s.hl; }
  function score(h) { return (h.yds || 0) + (h.type === "td" ? 40 : h.type === "run" ? 40 : 0) + (h.big ? 25 : 0) + (h.q === 4 ? 15 : 0) + (h.late ? 10 : 0); }
  function clean(h) {
    if (!h || typeof h !== "object") return null;
    var yds = Math.max(0, Math.min(99, Math.round(Number(h.yds) || 0)));
    return { type: TYPES[h.type] ? h.type : "cmp", yds: yds, desc: String(h.desc || "").slice(0, 80), q: Math.max(1, Math.min(5, Math.round(Number(h.q) || 1))), time: String(h.time || "").slice(0, 8) };
  }
  /* ctx: { year, level, opp, my, their, big } ; arr: the match's highlights, st: your stat line (for sims) */
  function add(s, arr, ctx, st) {
    var hl = ensure(s), list = (arr || []).map(clean).filter(Boolean).slice(0, 12);
    if (!list.length && st && !ctx.played) {
      if (st.td > 0) list.push({ type: "td", yds: X.ri(s, 12, 48), desc: "Touchdown pass to the corner", q: X.ri(s, 1, 4), time: "" });
      if (st.long >= 40) list.push({ type: "deep", yds: st.long, desc: "Deep ball down the sideline", q: X.ri(s, 1, 4), time: "" });
    }
    list.forEach(function (h) {
      h.year = ctx.year; h.level = ctx.level; h.opp = String(ctx.opp || "").slice(0, 28);
      h.big = !!ctx.big; h.late = h.q === 4 && Math.abs((ctx.my || 0) - (ctx.their || 0)) <= 8;
      h.s = score(h);
      hl.list.push(h);
    });
    hl.list.sort(function (a, b) { return b.s - a.s; });
    if (hl.list.length > CAP) hl.list.length = CAP;
    return list.length;
  }
  function view(s, btn) {
    var hl = ensure(s), out = [];
    if (!hl.list.length) { out.push({ t: "text", text: "No highlights yet. Big plays you make in games will be saved here." }); return out; }
    out.push({ t: "text", text: "Your best plays so far." });
    out.push({ t: "table", head: ["", "Play", "Yds", "Game"], rows: hl.list.map(function (h, i) {
      return [String(i + 1), (TYPES[h.type] || "Play") + (h.desc ? ": " + h.desc : ""), String(h.yds), h.year + " vs " + (h.opp || "?") + (h.q ? " (Q" + h.q + ")" : "")]; }) });
    return out;
  }
  var QBHighlights = { ensure: ensure, add: add, clean: clean, view: view, TYPES: TYPES };
  root.QBHighlights = QBHighlights;
  if (typeof module !== "undefined" && module.exports) module.exports = QBHighlights;
})(typeof window !== "undefined" ? window : globalThis);

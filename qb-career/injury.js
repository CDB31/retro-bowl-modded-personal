/* QB Career: injuries. A hurt quarterback misses games (s.injury counts them down) and has a named
   injury with a rating cost. Most can be played through: you play worse, you might make it worse, and
   you earn a toughness reputation. Pure rules, no DOM; details live in s.inj, reputation in s.tough. */
(function (root) {
  "use strict";
  var X = root.QBX || (typeof require === "function" ? require("./xt.js") : null);

  /* id, name, games [min, max], rating cost, can play through, weight, kind of hit that causes it */
  var TYPES = [
    { id: "ribs", name: "Bruised ribs", g: [1, 1], hit: {}, pt: true, w: 24, kind: "hit" },
    { id: "thumb", name: "Jammed throwing thumb", g: [1, 2], hit: { skill: 1 }, pt: true, w: 14, kind: "hit" },
    { id: "ankle", name: "Sprained ankle", g: [1, 3], hit: { spd: 1 }, pt: true, w: 18, kind: "run" },
    { id: "shoulder", name: "Strained throwing shoulder", g: [2, 4], hit: { str: 2 }, pt: true, w: 14, kind: "hit" },
    { id: "knee", name: "Sprained knee", g: [2, 5], hit: { spd: 1, pow: 1 }, pt: true, w: 11, kind: "run" },
    { id: "conc", name: "Concussion", g: [1, 3], hit: { iq: 1 }, pt: false, w: 9, kind: "hit" },
    { id: "hamstring", name: "Pulled hamstring", g: [2, 4], hit: { spd: 2 }, pt: true, w: 9, kind: "run" },
    { id: "ankle2", name: "High ankle sprain", g: [3, 6], hit: { spd: 2 }, pt: true, w: 6, kind: "run" },
    { id: "acl", name: "Torn ligament in the knee", g: [9, 14], hit: { spd: 2, sta: 1 }, pt: false, w: 0.8, kind: "run", perm: true }
  ];
  var BY = {}; TYPES.forEach(function (t) { BY[t.id] = t; });
  var ATTR = { skill: "accuracy", str: "arm", spd: "speed", sta: "stamina", pow: "strength", iq: "football IQ" };

  function pickType(s, o) {
    if (o && o.type && BY[o.type]) return BY[o.type];
    var runner = (o && o.ratt || 0) >= 6, hits = (o && o.hits) || 0;
    var list = TYPES.map(function (t) { return { t: t, w: t.w * (t.kind === "run" ? (runner ? 1.8 : 0.8) : (hits >= 6 ? 1.5 : 1)) }; });
    var tot = list.reduce(function (n, x) { return n + x.w; }, 0), r = X.rnd(s) * tot;
    for (var i = 0; i < list.length; i++) { r -= list[i].w; if (r <= 0) return list[i].t; }
    return TYPES[0];
  }
  /* The chance of getting hurt in one game. base is the engine's own number (energy, age, durability). */
  function risk(base, hits) { return X.clamp(base + Math.min(0.06, Math.max(0, hits || 0) * 0.003), 0, 0.5); }

  function hurt(s, o, mail) {
    o = o || {};
    var t = pickType(s, typeof o === "string" ? { type: o } : o);
    var games = o.games > 0 ? Math.round(o.games) : X.ri(s, t.g[0], t.g[1]);
    var cost = {}; Object.keys(t.hit).forEach(function (k) { cost[k] = t.hit[k]; });
    s.injury = Math.max(s.injury || 0, games);
    s.inj = { id: t.id, name: t.name, total: games, hit: cost, pt: t.pt && games <= 6, through: false, worse: 0, fresh: true };
    s.tough = s.tough === undefined ? 50 : s.tough;
    if (mail) mail("Team Doctor", "INJURY: " + t.name, "You have a " + t.name.toLowerCase() + " and will miss about " + games + " game" + (games > 1 ? "s" : "") + "." + (s.inj.pt ? " The doctor says you could play through it, at a cost." : " The doctor will not clear you early."));
    return s.inj;
  }
  function needsDecision(s) { return !!(s.inj && s.inj.fresh && s.inj.pt && s.injury > 0); }
  function decided(s) { if (s.inj) s.inj.fresh = false; }
  function through(s, mail) {
    var i = s.inj; if (!i || !i.pt || !(s.injury > 0)) return false;
    i.through = true; i.fresh = false;
    s.tough = X.clamp((s.tough === undefined ? 50 : s.tough) + 4, 0, 100);
    if (mail) mail("Team Doctor", "Playing through: " + i.name, "You told the staff you are playing. Expect to be below your best, and the injury could get worse.");
    return true;
  }
  function rest(s) {
    var i = s.inj; if (!i) return;
    i.through = false; i.fresh = false;
    if (s.injury > 0) s.tough = X.clamp((s.tough === undefined ? 50 : s.tough) - 1, 0, 100);
  }
  /* A hurt man who plays: lower ratings for the game, as an {attr: pips} cost, plus a bit for the pain. */
  function cost(s) {
    var i = s.inj, out = {};
    if (i && i.through) { Object.keys(i.hit).forEach(function (k) { out[k] = i.hit[k]; }); out.skill = (out.skill || 0) + 1; }
    else if (s.rust > 0) out.spd = 1;
    return out;
  }
  function ovrPenalty(s) {
    var c = cost(s), n = 0; Object.keys(c).forEach(function (k) { n += c[k]; });
    return n * 2;
  }
  /* After a game you played hurt, it can get worse. Returns what happened for the report. */
  function played(s, mail) {
    var i = s.inj, out = null;
    if (s.rust > 0 && !(i && i.through)) s.rust--;
    if (!i || !i.through || !(s.injury > 0)) return null;
    var p = 0.16 + (s.energy < 30 ? 0.08 : 0) + Object.keys(i.hit).length * 0.03;
    if (X.chance(s, p)) {
      i.worse++; i.through = false; i.fresh = false;
      var add = X.ri(s, 1, 3); s.injury += add;
      out = { worse: true, games: add };
      s.tough = X.clamp(s.tough + 2, 0, 100);
      if (i.worse >= 2 && X.chance(s, 0.35)) {
        var ks = Object.keys(i.hit); if (ks.length) { out.perm = ks[0]; }
      }
      if (mail) mail("Team Doctor", "You made it worse", "Playing through the " + i.name.toLowerCase() + " cost you " + add + " more game" + (add > 1 ? "s" : "") + "." + (out.perm ? " The doctor warns it may leave a mark on your " + ATTR[out.perm] + "." : ""));
    }
    return out;
  }
  /* A game missed or played: one off the clock. Healed means back to normal. */
  function tick(s, mail) {
    var i = s.inj; if (!i) return false;
    if (!(s.injury > 0)) {
      s.inj = null; s.rust = (i.total >= 3 ? 1 : 0) + (s.rust || 0);
      if (mail) mail("Team Doctor", "Cleared to play", "You are fully cleared. " + (s.rust ? "Expect a little rust in your first game back." : ""));
      return true;
    }
    return false;
  }
  function toughLabel(s) { var t = s.tough === undefined ? 50 : s.tough; return t >= 80 ? "Iron man" : t >= 62 ? "Tough" : t >= 38 ? "Steady" : "Careful"; }
  /* The rest of the locker room reads it. */
  function reputationFx(s) { var t = s.tough === undefined ? 50 : s.tough; return { trust: (t - 50) * 0.02 }; }

  function view(s, btn) {
    var i = s.inj, b = [];
    b.push({ t: "heading", text: "Health" });
    var rows = [["Status", s.injury > 0 ? (i && i.through ? "Playing through it" : "Out " + s.injury + " game" + (s.injury > 1 ? "s" : "")) : "Healthy"], ["Toughness", toughLabel(s) + " (" + (s.tough === undefined ? 50 : Math.round(s.tough)) + ")"]];
    if (i) { rows.splice(1, 0, ["Injury", i.name]); rows.push(["Rating cost if you play", Object.keys(i.hit).map(function (k) { return "-" + i.hit[k] + " " + ATTR[k]; }).join(", ") || "Minor pain only"]); }
    b.push({ t: "kv", rows: rows });
    if (i && i.pt && s.injury > 0) {
      b.push({ t: "text", text: "You can play through this injury: you play worse and it can get worse, but coaches and teammates notice. Or sit and let it heal." });
      b.push({ t: "options", items: [btn("inj:rest", "Sit and heal", { on: !i.through }), btn("inj:through", "Play through it", { on: i.through })] });
    } else if (i) b.push({ t: "text", text: "The doctor will not clear you early." });
    return b;
  }
  function decisionView(s, btn) {
    var i = s.inj;
    return { title: "Injury Report", blocks: [
      { t: "big", text: i.name.toUpperCase(), tone: "bad" },
      { t: "kv", rows: [["Games out", String(s.injury)], ["If you play", Object.keys(i.hit).map(function (k) { return "-" + i.hit[k] + " " + ATTR[k]; }).join(", ") || "Minor pain only"], ["Toughness", toughLabel(s)]] },
      { t: "text", text: "The doctor says you could play through it. You would be below your best and risk making it worse." },
      { t: "choices", items: [
        btn("inj:rest", "Sit and heal", { desc: "Miss " + s.injury + " game" + (s.injury > 1 ? "s" : "") + " and come back whole" }),
        btn("inj:through", "Play through it", { desc: "Toughness up, coach trust up; ratings down, injury can get worse", danger: true })] }], actions: [] };
  }

  var QBInjury = { TYPES: TYPES, hurt: hurt, risk: risk, needsDecision: needsDecision, decided: decided, through: through, rest: rest, cost: cost, ovrPenalty: ovrPenalty,
    played: played, tick: tick, toughLabel: toughLabel, reputationFx: reputationFx, view: view, decisionView: decisionView, ATTR: ATTR };
  root.QBInjury = QBInjury;
  if (typeof module !== "undefined" && module.exports) module.exports = QBInjury;
})(typeof window !== "undefined" ? window : globalThis);

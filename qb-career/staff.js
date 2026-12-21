/* QB Career: the coaching staff. Every level has an offensive coordinator who calls your plays. He can
   leave, get poached for a head job, or get fired between seasons, and the next one brings a different
   scheme. Pure rules, no DOM; lives in s.staff so older saves just create one on first look. */
(function (root) {
  "use strict";
  var X = root.QBX || (typeof require === "function" ? require("./xt.js") : null);
  var Lv = root.QBLevels || (typeof require === "function" ? require("../playbook/levels.js") : null);
  var LEVEL = { hs: "High School", college: "College", pro: "Pro" };

  function best(tier, hash) { var l = Lv.TIER_SCHEMES[tier] || Lv.TIER_SCHEMES.college; return l[hash % l.length]; }
  function make(s, tier, team, hint) {
    var hsh = X.hash(tier + "|" + team + "|oc|" + (s.calYear || 0));
    var scheme = hint || Lv.schemeFor(tier, team);
    return { name: X.name(s), scheme: scheme, coach: Lv.coachStyle(team + "|oc", scheme), q: X.clamp(2 + (hsh % 4), 2, 5), since: s.calYear || 0, rel: 40, age: 34 + (hsh % 28), best: best(tier, hsh) };
  }
  /* The staff for the team you are with now. A new team brings a new staff. */
  function ensure(s, tier, team, hint, mail) {
    var st = s.staff;
    if (!st || st.tier !== tier || st.team !== team) {
      var had = !!st;
      s.staff = { tier: tier, team: team, year: s.calYear || 0, oc: make(s, tier, team, hint), hc: { name: X.name(s) }, log: [] };
      if (had && mail) mail(team, "Meet your new offensive coordinator", s.staff.oc.name + " runs the " + s.staff.oc.scheme + " offense here. " + fitLine(s));
    }
    return s.staff;
  }
  function fitText(f) { return f > 0 ? "a good fit for you" : f < 0 ? "a tough fit for you" : "an okay fit for you"; }
  function fitLine(s) { var f = Lv.fitOf(s.arch, s.staff.oc.scheme); return "It is " + fitText(f) + "."; }

  /* Called when a season starts. The first look only creates the staff; after that there is a yearly chance of a change. */
  function seasonStart(s, tier, team, hint, mail) {
    var st = s.staff, existed = st && st.tier === tier && st.team === team;
    ensure(s, tier, team, hint, mail);
    st = s.staff;
    if (!existed || st.year === (s.calYear || 0)) { st.year = s.calYear || 0; return null; }
    var tenure = (s.calYear || 0) - st.oc.since;
    st.year = s.calYear || 0;
    var h = s.history && s.history[s.history.length - 1], wp = 0.5;
    if (h && h.rec) { var m = String(h.rec).split("-").map(Number); if (m[0] + m[1] > 0) wp = m[0] / (m[0] + m[1] + (m[2] || 0)); }
    var pFire = 0.07 + (wp < 0.4 ? 0.2 : wp < 0.5 ? 0.09 : 0) + (st.oc.q <= 2 ? 0.07 : 0);
    var pPoach = 0.05 + (wp > 0.7 ? 0.15 : 0) + (st.oc.q >= 4 ? 0.07 : 0) + Math.min(0.06, tenure * 0.015);
    var pRetire = st.oc.age >= 60 ? 0.14 : 0.01;
    var r = X.rnd(s), why = null;
    if (r < pFire) why = "fired";
    else if (r < pFire + pPoach) why = "poached";
    else if (r < pFire + pPoach + pRetire) why = "retired";
    if (!why) { st.oc.age++; st.oc.rel = X.clamp(st.oc.rel + 4, 0, 100); return null; }
    return replace(s, tier, team, why, mail);
  }

  function replace(s, tier, team, why, mail, interim) {
    var st = s.staff, old = st.oc;
    var tierList = Lv.TIER_SCHEMES[tier] || Lv.TIER_SCHEMES.college;
    var scheme = X.chance(s, 0.6) ? X.pick(s, tierList.filter(function (x) { return x !== old.scheme; }).concat([old.scheme])) : old.scheme;
    if (!scheme) scheme = old.scheme;
    var q = X.clamp(Math.round(old.q + X.gauss(s) * 1.1), 1, 5);
    var nu = { name: X.name(s), scheme: scheme, coach: Lv.coachStyle(team + "|oc|" + (s.calYear || 0), scheme), q: q, since: s.calYear || 0, rel: X.ri(s, 28, 45), age: X.ri(s, 36, 60), interim: !!interim };
    st.log.unshift({ year: s.calYear || 0, text: old.name + " " + (why === "poached" ? "left for a head coaching job" : why === "fired" ? "was fired" : "retired") + "; " + nu.name + " hired (" + nu.scheme + ")" });
    if (st.log.length > 12) st.log.length = 12;
    var reason = why === "poached" ? old.name + " took a head coaching job somewhere else." : why === "fired" ? "The staff shake-up cost " + old.name + " his job." : old.name + " retired after the season.";
    var same = nu.scheme === old.scheme, f = Lv.fitOf(s.arch, nu.scheme);
    st.oc = nu;
    if (mail) mail(team, "New offensive coordinator: " + nu.name, reason + " " + nu.name + " takes over" + (same ? " and keeps the " + nu.scheme + " offense." : " and switches the team to a " + nu.scheme + " offense (" + Lv.SCHEMES[nu.scheme].desc + ").") + " " + "It is " + fitText(f) + ". " + (nu.q >= 4 ? "He has a strong reputation." : nu.q <= 2 ? "He is untested." : ""));
    return { changed: true, why: why, from: old, to: nu, schemeChanged: !same };
  }
  /* A bad stretch can cost a coordinator his job in the middle of a season. */
  function midseason(s, tier, team, losing, mail) {
    if (!s.staff || !losing || !X.chance(s, 0.07)) return null;
    return replace(s, tier, team, "fired", mail, true);
  }

  /* What the scheme, coach style and fit are for a game. */
  function context(s, tier, team, arch) {
    var st = s.staff;
    if (!st || st.tier !== tier || st.team !== team) return null;
    return { tier: tier, scheme: st.oc.scheme, coach: st.oc.coach, fit: Lv.fitOf(arch, st.oc.scheme) };
  }
  /* A better coordinator who knows you brings you along faster. */
  function devBonus(s) {
    var st = s.staff;
    return st ? 1 + (st.oc.q - 3) * 0.03 + (st.oc.rel - 50) * 0.0006 : 1;
  }
  /* A good game builds the relationship. */
  function bond(s, grade) {
    if (s.staff) s.staff.oc.rel = X.clamp(s.staff.oc.rel + (grade - 63) * 0.06, 0, 100);
  }

  function view(s, btn) {
    var st = s.staff, b = [];
    if (!st) return [{ t: "text", text: "Your staff appears once your season begins." }];
    var oc = st.oc, f = Lv.fitOf(s.arch, oc.scheme), style = (Lv.COACH[oc.coach] || {}).name || oc.coach;
    b.push({ t: "heading", text: "Offensive Coordinator" });
    b.push({ t: "kv", rows: [["Name", oc.name + (oc.interim ? " (interim)" : "")], ["Scheme", oc.scheme], ["Style", style + ": " + ((Lv.COACH[oc.coach] || {}).desc || "")],
      ["Quality", X.stars(oc.q)], ["With the team since", String(oc.since)], ["Fit with you", f > 0 ? "Great" : f < 0 ? "Poor" : "Fine"], ["Head coach", st.hc.name]] });
    b.push({ t: "bars", rows: [["Trust in you", Math.round(oc.rel), 100, "", ""]] });
    b.push({ t: "text", text: Lv.SCHEMES[oc.scheme] ? Lv.SCHEMES[oc.scheme].desc + "." : "" });
    if (st.log.length) {
      b.push({ t: "heading", text: "Staff changes" });
      b.push({ t: "list", items: st.log.map(function (l) { return l.year + ": " + l.text; }) });
    }
    return b;
  }

  var QBStaff = { ensure: ensure, seasonStart: seasonStart, midseason: midseason, replace: replace, context: context, devBonus: devBonus, bond: bond, view: view, LEVEL: LEVEL };
  root.QBStaff = QBStaff;
  if (typeof module !== "undefined" && module.exports) module.exports = QBStaff;
})(typeof window !== "undefined" ? window : globalThis);

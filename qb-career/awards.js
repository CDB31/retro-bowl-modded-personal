/* QB Career: honors and races. A trophy race (college: the Golden Arm; pro: league MVP) with a watch list,
   a weekly ranking and finalists; All-State teams in high school; All-American and All-Pro teams; and the
   draft stock log with the pro day. Pure rules, no DOM; lives in s.race, s.honors and s.stockLog. */
(function (root) {
  "use strict";
  var X = root.QBX || (typeof require === "function" ? require("./xt.js") : null);

  var RACE_NAME = { college: "Golden Arm Trophy", pro: "League MVP" };
  var FIELD = 13;

  /* ---------- the trophy race ---------- */
  function startRace(s, kind, teams, you) {
    var field = [];
    var pool = X.shuffle(s, teams.slice());
    var used = {};
    for (var i = 0; i < FIELD; i++) {
      var nm = X.name(s), tries = 0;
      while (used[nm] && tries++ < 20) nm = X.name(s);
      used[nm] = 1;
      field.push({ name: nm, team: pool[i % pool.length], base: X.clamp(Math.round(54 + X.rnd(s) * 22 + X.rnd(s) * 12), 52, 90), pts: 0, out: 0 });
    }
    s.race = { year: s.calYear || 0, kind: kind, field: field, pts: 0, games: 0, rank: 0, listed: false, last: 0, best: 99, log: [] };
    return s.race;
  }
  function standings(s) {
    var r = s.race; if (!r) return [];
    var rows = r.field.map(function (c) { return { name: c.name, team: c.team, pts: c.pts, you: false }; });
    rows.push({ name: s.name ? s.name.first + " " + s.name.last : "You", team: "", pts: r.pts, you: true });
    rows.sort(function (a, b) { return b.pts - a.pts; });
    return rows;
  }
  function rankOf(s) { var rows = standings(s); for (var i = 0; i < rows.length; i++) if (rows[i].you) return i + 1; return rows.length; }

  /* One week of the season. ctx: { started, grade, won, qb } */
  function week(s, ctx, mail) {
    var r = s.race; if (!r || !s.name) return null;
    r.field.forEach(function (c) {
      if (X.chance(s, 0.07)) { c.out++; return; }
      c.pts += 5.5 + (c.base - 52) * 0.13 + X.gauss(s) * 3.2;
    });
    if (ctx && ctx.started && ctx.qb) {
      var q = ctx.qb;
      r.games++;
      r.pts += Math.max(0, (ctx.grade - 45) * 0.22 + (ctx.won ? 1.5 : 0) + (q.td + q.rtd) * 0.5 + (q.yds + (q.ryds || 0)) / 150 - (q.int || 0) * 0.6);
    }
    var rank = rankOf(s), prev = r.rank;
    r.rank = rank; r.best = Math.min(r.best, rank);
    var label = RACE_NAME[r.kind] + " race";
    if (!r.listed && r.games >= 3 && rank <= 8) {
      r.listed = true;
      mail("League Office", "You are on the " + RACE_NAME[r.kind] + " watch list", "Voters put you on the watch list after " + r.games + " starts. You are ranked No. " + rank + " in the race.", "record");
    } else if (r.listed && r.games >= 4 && (rank <= 3 && prev > 3 || rank === 1 && prev !== 1)) {
      mail("League Office", rank === 1 ? "You lead the " + label : "You are a top 3 " + RACE_NAME[r.kind] + " candidate", "After this week you are ranked No. " + rank + (rank === 1 ? " and the favorite." : "."), "record");
    } else if (r.listed && prev <= 8 && rank > 8) {
      mail("League Office", "You fell off the watch list", "A rough stretch dropped you to No. " + rank + " in the " + label + ".", "record");
      r.listed = false;
    }
    return rank;
  }
  /* The vote. extras: { champion, confChamp, bowlWin }. Returns what happened. */
  function finish(s, extras, mail) {
    var r = s.race; if (!r || r.done) return null;
    extras = extras || {};
    r.done = true;
    r.field.forEach(function (c) { c.pts += X.gauss(s) * 3.5 + (c.base - 60) * 0.1; });
    r.pts += (extras.champion ? 4 : 0) + (extras.confChamp ? 1.5 : 0) + (extras.bowlWin ? 1.5 : 0) + X.gauss(s) * 2;
    var rows = standings(s), me = 0;
    rows.forEach(function (x, i) { if (x.you) me = i + 1; });
    var eligible = r.games >= 8;
    var res = { rank: me, winner: rows[0], finalists: rows.slice(0, 3), you: me === 1 && eligible, eligible: eligible, kind: r.kind };
    if (!eligible && me === 1) { // not enough games to win it: next man up
      res.winner = rows[1]; res.finalists = rows.slice(1, 4);
    }
    r.result = { rank: me, winner: res.winner.name, you: res.you, finalists: res.finalists.map(function (x) { return x.name; }) };
    if (r.games >= 6 && (me <= 5 || r.listed)) {
      if (res.you) mail("League Office", "YOU WON THE " + RACE_NAME[r.kind].toUpperCase() + "!", "The vote is in: you finished first in the " + RACE_NAME[r.kind] + " race. Finalists: " + res.finalists.map(function (x) { return x.name; }).join(", ") + ".", "record");
      else if (me <= 3 && eligible) mail("League Office", RACE_NAME[r.kind] + ": you finished No. " + me, res.winner.name + " (" + res.winner.team + ") won the " + RACE_NAME[r.kind] + ". You were a finalist.", "record");
      else mail("League Office", RACE_NAME[r.kind] + " results", res.winner.name + " won the " + RACE_NAME[r.kind] + ". You finished No. " + me + ".", "record");
    }
    return res;
  }

  /* ---------- team honors ---------- */
  /* Returns award names for a season. Keeps the names the rest of the game already looks for. */
  function honors(s, level, o) {
    var out = [], g = o.grade, st = o.st, rank = o.rank || 99;
    if (level === "college") {
      if (o.raceWin) out.push("Golden Arm Trophy");
      else if (g >= 80 && o.wins >= 10 && st.gs >= 11 && rank <= 3) out.push("Golden Arm Trophy");
      if (g >= 76 && st.gs >= 10 || rank <= 4 && st.gs >= 10) out.push("All-American");
      else if (g >= 70 && st.gs >= 9) out.push("All-Conference");
      if (o.year === 1 && g >= 68 && st.gs >= 6) out.push("Freshman of the Year");
    } else {
      if (o.raceWin || (g >= 81 && o.wins >= 12 && st.gs >= 15 && rank <= 2)) out.push("League MVP");
      if (g >= 78 && st.gs >= 14 || rank <= 2 && st.gs >= 14) out.push("All-Pro");
      if (g >= 72 && st.gs >= 12 || rank <= 5 && st.gs >= 12) out.push("Pro Bowl");
      if (o.year === 1 && g >= 68 && st.gs >= 10) out.push("Rookie of the Year");
    }
    var uniq = []; out.forEach(function (x) { if (uniq.indexOf(x) < 0) uniq.push(x); });
    /* first or second team: the best seasons make the first team */
    var team = (g >= 83 || rank <= 2) ? "first team" : "second team";
    (s.honors = s.honors || []).push({ year: o.year2 || s.calYear || 0, level: level, list: uniq.slice(), team: uniq.length ? team : "", rank: rank });
    return uniq;
  }

  /* ---------- high school ---------- */
  function hsHonor(se) {
    var g = Math.max(1, se.g), win = se.w / g;
    var champ = se.po === "State champions";
    if (se.yds >= 4200 && champ) return { honor: "State Player of the Year", bonus: 3 };
    if (se.yds >= 3400 || (se.yds >= 2900 && se.td >= 34 && win >= 0.7) || (champ && se.yds >= 2700)) return { honor: "All-State first team", bonus: 2 };
    if (se.yds >= 2800 && se.td >= 28) return { honor: "All-State second team", bonus: 1.5 };
    if (se.yds >= 2400 && se.td >= 26 && win >= 0.6 || se.yds >= 3000) return { honor: "All-District first team", bonus: 1 };
    if (se.yds / g >= 190) return { honor: "All-District honorable mention", bonus: 0 };
    return { honor: "", bonus: 0 };
  }
  /* Midseason talk: the local paper puts you on an All-State watch list. */
  function hsWatch(s, se, mail) {
    if (s.hsWatch || se.g < 4) return;
    var ypg = se.yds / Math.max(1, se.g);
    if (ypg >= 205 && se.w / se.g >= 0.55) {
      s.hsWatch = true;
      mail("State Sports Desk", "You are on the All-State watch list", "After " + se.g + " games (" + Math.round(ypg) + " passing yards a game), the state's writers added you to the All-State watch list.", "recruit");
    }
  }

  /* ---------- draft stock ---------- */
  function logStock(s, v, pickNo, note) {
    var l = s.stockLog = s.stockLog || [];
    l.unshift({ y: s.calYear || 0, wk: s.week || 0, v: Math.round(v * 10) / 10, pick: pickNo, note: note || "" });
    if (l.length > 40) l.length = 40;
  }
  function stockView(s, projText) {
    var l = s.stockLog || [], b = [];
    if (!l.length) return [{ t: "text", text: "Scouts start tracking you in college. Your projected pick moves with every game." }];
    var cur = l[0], first = l[Math.min(l.length - 1, 5)];
    b.push({ t: "kv", rows: [["Projection", projText(cur.pick)], ["Pick", "No. " + cur.pick], ["Trend", cur.pick < first.pick ? "Rising" : cur.pick > first.pick ? "Falling" : "Steady"]] });
    b.push({ t: "table", head: ["When", "Projected pick", "Move", "Note"], rows: l.slice(0, 10).map(function (e, i) {
      var prev = l[i + 1], d = prev ? prev.pick - e.pick : 0;
      return [e.y + " wk " + (e.wk + 1), "No. " + e.pick, d > 0 ? "UP " + d : d < 0 ? "DOWN " + (-d) : "-", e.note];
    }) });
    return b;
  }
  var PRO_DAY = {
    throw: { label: "Throw for the scouts", desc: "Accuracy and arm show up on the clock", key: "acc" },
    run: { label: "Run the 40 and drills", desc: "Speed and quickness", key: "spd" },
    board: { label: "Work the whiteboard", desc: "Football IQ: calls and reads", key: "iq" },
    skip: { label: "Skip it", desc: "No risk, no reward" }
  };
  function proDay(s, choice) {
    var d = PRO_DAY[choice]; if (!d) return null;
    if (choice === "skip") return { adj: -0.2, text: "You skipped the pro day. A few scouts noticed." };
    var base = s.attr[d.key] || 60, perf = X.clamp(base + X.gauss(s) * 6, 20, 99);
    var adj = X.clamp((perf - base) * 0.1 + (perf - 74) * 0.02, -1.2, 1.4);
    return { adj: adj, text: adj > 0.4 ? "You looked sharp. Scouts wrote it down." : adj < -0.4 ? "A rough day. The stopwatches were not kind." : "A solid, quiet day." };
  }

  /* ---------- the Awards tab ---------- */
  function view(s, level, btn, projText) {
    var b = [];
    if (level === "hs") {
      var se = s.market && s.market.season;
      b.push({ t: "heading", text: "All-State watch" });
      if (se && se.g) b.push({ t: "kv", rows: [["Games", String(se.g)], ["Passing yards", String(se.yds)], ["Touchdowns", String(se.td)], ["Per game", Math.round(se.yds / se.g) + " yards"], ["On the watch list", s.hsWatch ? "Yes" : "Not yet"], ["Honor so far", se.honor || "-"]] });
      else b.push({ t: "text", text: "Play your senior season and the state's writers will vote on All-State teams." });
      b.push({ t: "text", text: "All-State first team needs about 3,400 yards or a title run with big numbers. Honors raise your recruit grade." });
    } else {
      var r = s.race;
      b.push({ t: "heading", text: RACE_NAME[level] + " race" });
      if (r && r.year === (s.calYear || 0)) {
        var rows = standings(s);
        b.push({ t: "kv", rows: [["Your rank", "No. " + rankOf(s)], ["Watch list", r.listed ? "Yes" : "Not yet"], ["Starts counted", String(r.games) + " (need 8 to win)"]] });
        b.push({ t: "table", head: ["#", "Player", "School", "Score"], rows: rows.slice(0, 10).map(function (x, i) { return [String(i + 1), x.name, x.you ? "You" : x.team, x.pts.toFixed(1)]; }), marks: rows.slice(0, 10).map(function (x) { return x.you; }) });
        if (r.result) b.push({ t: "text", text: "Final vote: winner " + r.result.winner + (r.result.you ? " (you!)" : "") + ". You finished No. " + r.result.rank + "." });
      } else b.push({ t: "text", text: "The race starts with the season." });
      if (level === "college") { b.push({ t: "heading", text: "Draft stock" }); b = b.concat(stockView(s, projText)); }
    }
    var hs = (s.honors || []).filter(function (h) { return h.list.length; });
    if (hs.length) {
      b.push({ t: "heading", text: "Honors" });
      b.push({ t: "table", head: ["Year", "Level", "Honors"], rows: hs.slice().reverse().map(function (h) { return [String(h.year), h.level === "college" ? "College" : "Pro", h.list.join(", ") + " (" + h.team + ")"]; }) });
    }
    var all = (s.awards || []);
    if (all.length) { b.push({ t: "heading", text: "Trophy case" }); b.push({ t: "list", items: all.slice() }); }
    return b;
  }

  var QBAwards = { RACE_NAME: RACE_NAME, startRace: startRace, week: week, finish: finish, standings: standings, rankOf: rankOf, honors: honors, hsHonor: hsHonor, hsWatch: hsWatch,
    logStock: logStock, stockView: stockView, proDay: proDay, PRO_DAY: PRO_DAY, view: view };
  root.QBAwards = QBAwards;
  if (typeof module !== "undefined" && module.exports) module.exports = QBAwards;
})(typeof window !== "undefined" ? window : globalThis);

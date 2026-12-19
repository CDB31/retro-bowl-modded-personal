/* Playbook: simulating part of a game.

   plan() works out the drives (no game-engine calls, so it also runs in Node) and
   apply() writes the result into the running match, which then carries on from its own
   commentary screen. The short _names are the minified identifiers in
   html5game/RetroBowl.js; the comment next to each gives the original GameMaker name. */
(function (root) {
  "use strict";

  var TARGETS = [
    { id: "drive", name: "THIS DRIVE", done: "Drive simulated." },
    { id: "half", name: "TO HALFTIME", done: "Simulated to halftime." },
    { id: "fourth", name: "TO THE 4TH QUARTER", done: "Simulated to the 4th quarter." },
    { id: "crunch", name: "TO THE FINAL MINUTE", done: "Simulated to crunch time." },
    { id: "end", name: "REST OF THE GAME", done: "Simulated to the final whistle." }
  ];
  var KICKOFF_SPOT = -25; // yards from midfield; the goal line is +50

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* The moment (seconds of play) a target stops at, or null for a single drive. */
  function stopAt(id, length) {
    if (id === "half") return 2 * length;
    if (id === "fourth") return 3 * length;
    if (id === "crunch") return 4 * length - Math.min(60, Math.round(length / 2));
    if (id === "end") return 4 * length;
    return null;
  }
  function elapsed(g) { return g.quarter * g.length - g.left; }
  function available(g) {
    if (g.quarter > 4) return []; // overtime is yours to play
    var now = elapsed(g);
    return TARGETS.filter(function (t) { var at = stopAt(t.id, g.length); return at === null ? now < 4 * g.length : now < at; });
  }

  /* Level, scheme and coach shape every drive. A game with none plays like college. */
  function params(g, mine) {
    var L = root.QBLevels || (typeof require === "function" ? require("./levels.js") : null);
    var legacy = { passShare: (g.qb && g.qb.dual) ? 0.52 : 0.64, runShare: (g.qb && g.qb.dual) ? 0.2 : 0.035, ypc: [10, 15], cmp: 0, lost: 1, td: 1, fg: 1, fit: 0 };
    if (!L || !g.ctx) return legacy;
    /* the other team has the level's tempo but not your scheme or coach */
    var p = L.simParams(mine ? g.ctx : { tier: g.ctx.tier, scheme: "Pro Style", coach: "balanced", fit: 0 }, !!(g.qb && g.qb.dual));
    return p;
  }

  /* How one possession ends. team is 0 or 1; field is its line of scrimmage. */
  function drive(g, team, field, random, share) {
    var edge = g.offense[team] - g.defense[1 - team];
    var mine = team === g.human, qb = g.qb || {}, lv = params(g, mine);
    var help = mine ? ((qb.skill || 6) - 6) * 0.012 + ((qb.arm || 6) - 6) * 0.006 + lv.fit * 0.012 : 0;
    var td = clamp(0.25 + edge * 0.022 + help + (field - KICKOFF_SPOT) * 0.0035, 0.05, 0.7) * lv.td * share;
    var fg = clamp(0.17 + (field - KICKOFF_SPOT) * 0.0015, 0.05, 0.3) * lv.fg * (0.4 + 0.6 * share);
    var lost = clamp(0.11 - edge * 0.006 - help, 0.03, 0.22) * lv.lost * share;
    var x = random(), end = x < td ? "td" : x < td + fg ? "fg" : x < td + fg + lost ? "lost" : "punt";
    var toGo = 50 - field, gain;
    if (end === "td") gain = toGo;
    else if (end === "fg") gain = clamp(Math.round(toGo - 22 + (random() - 0.5) * 16), 0, toGo - 1);
    else gain = Math.round(random() * Math.min(end === "lost" ? 32 : 26, toGo * 0.5));
    var points = end === "td" ? (random() < 0.94 ? 7 : 6) : end === "fg" ? 3 : 0;
    return { team: team, end: end, gain: gain, points: points, spot: field + gain };
  }

  /* Your quarterback's share of one of your drives. */
  function quarterbackLine(d, qb, random, ctx) {
    var q = { att: 0, cmp: 0, yds: 0, td: 0, int: 0, ratt: 0, ryds: 0, rtd: 0 };
    var skill = qb.skill || 6, runner = !!qb.dual, lv = params({ ctx: ctx, qb: qb }, true);
    var passShare = lv.passShare, runShare = lv.runShare;
    q.yds = Math.min(d.gain, Math.round(d.gain * passShare * (0.75 + random() * 0.5)));
    if (q.yds > 0) {
      q.cmp = Math.max(1, Math.round(q.yds / (lv.ypc[0] + random() * (lv.ypc[1] - lv.ypc[0]))));
      q.att = q.cmp + Math.floor(q.cmp * (1 / clamp(0.58 + lv.cmp + skill * 0.017, 0.4, 0.85) - 1) + random());
    } else if (random() < 0.5) q.att = 1 + Math.floor(random() * 2);
    /* A runner keeps it a couple of times a drive; anyone else only scrambles now and then. Every carry
       is worth a believable few yards (better in high school, where the defense is smaller). */
    if (runner ? random() < 0.7 : random() < 0.14) {
      var rs = runner ? clamp(lv.runShare / 0.2, 0.6, 1.8) : 1;
      q.ratt = runner ? 1 + Math.floor(random() * 2 * Math.min(1.3, rs)) : 1;
      var ypc = (runner ? 4.1 : 3.4) + rs * 0.6 + (random() - 0.5) * 4;
      var room = Math.max(0, d.gain - q.yds);
      q.ryds = Math.max(0, Math.min(room, Math.round(q.ratt * ypc)));
      if (q.ryds === 0 && room > 0) q.ryds = Math.min(room, 1 + Math.floor(random() * 3));
    }
    if (d.end === "td") {
      var x = random();
      if (x < (runner ? 0.55 : 0.65)) { q.td = 1; q.cmp = Math.max(1, q.cmp); q.att = Math.max(q.cmp, q.att); q.yds = Math.max(1, q.yds); }
      else if (x < (runner ? 0.77 : 0.69)) { q.rtd = 1; q.ratt = Math.max(1, q.ratt); q.ryds = Math.max(1, q.ryds); }
    }
    if (d.end === "lost" && random() < 0.65) { q.int = 1; q.att++; }
    return q;
  }

  /* g: { length (seconds a quarter), quarter, left, field, human, opening (who kicked
     off), score, offense, defense, qb }. Starts with you on offense. */
  function plan(g, target, random) {
    var length = g.length, now = elapsed(g), stop = stopAt(target, length);
    var team = g.human, field = g.field, secondHalf = g.opening ? 0 : 1;
    var drives = [], last = null, total = { att: 0, cmp: 0, yds: 0, td: 0, int: 0, ratt: 0, ryds: 0, rtd: 0 };
    for (var guard = 0; guard < 80; guard++) {
      if (stop === null ? drives.length : now >= stop) break;
      var halfEnd = now < 2 * length ? 2 * length : 4 * length;
      var time = Math.max(6, Math.round(4 * length / 20 * (0.55 + random() * 0.9)));
      if (stop !== null && stop < halfEnd && now + time > stop) { // the ball is still in play
        var part = (stop - now) / time;
        field = clamp(Math.round(field + part * random() * 35), -45, 40);
        now = stop; last = null;
        break;
      }
      var share = clamp((halfEnd - now) / time, 0, 1);
      var d = drive(g, team, field, random, share);
      now = Math.min(halfEnd, now + time);
      d.time = now;
      drives.push(d);
      if (team === g.human) {
        var q = quarterbackLine(d, g.qb || {}, random, g.ctx);
        Object.keys(total).forEach(function (k) { total[k] += q[k]; });
      }
      last = d;
      if (now === 2 * length && halfEnd === now) { team = secondHalf; field = KICKOFF_SPOT; last = null; continue; }
      team = 1 - team;
      if (d.points) field = KICKOFF_SPOT;
      else if (d.end === "lost") field = clamp(-d.spot, -45, 45);
      else field = -d.spot - 40 < -45 ? -30 : clamp(-d.spot - 40, -45, 20); // a punt, or a touchback
    }
    var quarter = now % length ? Math.floor(now / length) + 1 : Math.max(1, now / length);
    var score = g.score.slice();
    drives.forEach(function (d) { score[d.team] += d.points; });
    /* Points each team had at the end of every quarter this stretch finished. */
    var ends = [];
    for (var k = g.quarter; k < quarter; k++) {
      ends.push({ quarter: k, score: drives.reduce(function (sum, d) { if (d.time <= k * length) sum[d.team] += d.points; return sum; }, g.score.slice()) });
    }
    return {
      drives: drives, qb: total, score: score, quarter: quarter, left: quarter * length - now,
      possession: team, field: field,
      kickoff: last && last.points ? last.team : null, // who kicks off next, if the stretch ended on a score
      halftime: g.quarter <= 2 && quarter >= 3, ends: ends
    };
  }

  function summary(p, g, target, names) {
    var lines = [TARGETS.filter(function (t) { return t.id === target; })[0].done];
    if (target === "drive") {
      var d = p.drives[0];
      lines.push(d ? { td: "Touchdown!", fg: "Field goal.", punt: "Punt.", lost: "Turnover." }[d.end] : "");
    }
    lines.push(names[g.human] + " " + p.score[g.human] + ", " + names[1 - g.human] + " " + p.score[1 - g.human] + ".");
    var q = p.qb;
    if (q.att || q.ratt) {
      lines.push("You: " + q.cmp + "/" + q.att + ", " + q.yds + " yds, " + q.td + " TD, " + q.int + " INT" +
        (q.ratt ? ", " + q.ryds + " rush" + (q.rtd ? " + " + q.rtd + " TD" : "") : "") + ".");
    }
    return lines.filter(Boolean);
  }

  /* ---------- the running match ---------- */
  var STATS = { att: "stat_attempts", cmp: "stat_complete", yds: "stat_yards", td: "stat_touchdowns", int: "stat_int",
    ratt: "stat_rush_attempts", ryds: "stat_rush_yards", rtd: "stat_rush_touchdowns" };

  function read(m, c, qbMap, dual, ctx) {
    var length = (2 + Number(c._Ws)) * 60; // quarter length option
    function value(key) { return Number(root._Ai(qbMap, key)) || 0; }
    return {
      length: length, quarter: Number(m._Wy), left: Number(m._r11) * 60 + Number(m._s11),
      field: Number(m._6F), human: Number(m._0z) ? 1 : 0, opening: Number(m.__y) ? 1 : 0, // kickoff team
      score: [Number(m._Sb1[0]), Number(m._Sb1[1])],
      offense: [Number(m.__41[0]), Number(m.__41[1])], defense: [Number(m._151[0]), Number(m._151[1])],
      ctx: ctx || null,
      qb: qbMap === undefined || qbMap === null ? { dual: dual } : { skill: value("skill"), arm: value("strength"), dual: dual }
    };
  }

  function apply(m, c, qbMap, dual, target, ctx) {
    var g = read(m, c, qbMap, dual, ctx);
    var p = plan(g, target, Math.random);
    p.lines = summary(p, g, target, [String(m._bL[0]), String(m._bL[1])]); // team names
    root._yb1(m, m); // clear the field
    m._Sb1[0] = p.score[0]; m._Sb1[1] = p.score[1];
    /* the box score keeps points by quarter for each team */
    [c._Et, c._Ht].forEach(function (list, team) {
      if (!list) return;
      p.ends.forEach(function (end) {
        var before = 0;
        for (var i = 0; i < end.quarter - 1; i++) before += Number(list[i]) || 0;
        list[end.quarter - 1] = end.score[team] - before;
      });
    });
    if (qbMap !== undefined && qbMap !== null) {
      Object.keys(STATS).forEach(function (k) {
        if (p.qb[k]) root._Yi(qbMap, STATS[k], (Number(root._Ai(qbMap, STATS[k])) || 0) + p.qb[k]);
      });
    }
    if (p.halftime) { m._l51 = -1; m._5F = Number(c._fj) === 1 ? 0 : clamp(2 + Number(c._Ws), 2, 3); } // audibles, timeouts
    m._Wy = p.quarter;
    m._r11 = Math.floor(p.left / 60); m._s11 = p.left % 60;
    m._Yc1 = 0; // clock still to run off
    m._231 = -1; // scored by
    if (p.kickoff !== null) {
      m._UD = p.kickoff;
      root._Zb1(m, m); // kick off, which hands the ball over
    } else {
      m._UD = p.possession;
      m._6F = p.field; m._t11 = 1; m._l61 = 10;
      m._Vy = 2; m._2c1 = 2; m._8c1 = 0; // next: take over possession
    }
    m.__b1 = p.lines[0]; // commentary text
    m._7z = 0; // wait for a tap
    m._kp = 1; // back to the commentary screen
    return p;
  }

  var QBSim = { TARGETS: TARGETS, available: available, plan: plan, summary: summary, read: read, apply: apply, stopAt: stopAt };
  root.QBSim = QBSim;
  if (typeof module !== "undefined" && module.exports) module.exports = QBSim;
})(typeof window !== "undefined" ? window : globalThis);

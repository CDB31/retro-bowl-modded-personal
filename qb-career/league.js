/* The rest of the league: every team's roster, weekly results, standings, rankings and
   stat leaders. No DOM and no game-engine calls, so it also runs in Node.

   Only the scores (and your own passing lines) are saved. Rosters and everyone else's
   statistics are worked out from the career's seed, so they stay the same each time. */
(function (root) {
  "use strict";
  var D = root.QBData || (typeof require === "function" ? require("./data.js") : null);

  var LABELS = { skill: "Accuracy", str: "Arm Strength", spd: "Speed", sta: "Stamina", pow: "Strength", iq: "Football IQ",
    cat: "Catching", blk: "Blocking", tck: "Tackling", cov: "Coverage", kac: "Kick Accuracy", leg: "Leg Strength" };
  /* Rating attributes by position: [attribute, weight in the overall, pips]. */
  var KITS = {
    QB: [["skill", 0.28, 10], ["str", 0.22, 10], ["iq", 0.18, 10], ["spd", 0.12, 7], ["sta", 0.1, 10], ["pow", 0.1, 10]],
    RB: [["spd", 0.35, 10], ["pow", 0.3, 10], ["cat", 0.2, 10], ["sta", 0.15, 10]],
    WR: [["cat", 0.4, 10], ["spd", 0.4, 10], ["pow", 0.1, 10], ["sta", 0.1, 10]],
    TE: [["cat", 0.35, 10], ["pow", 0.3, 10], ["blk", 0.2, 10], ["spd", 0.15, 10]],
    OL: [["blk", 0.55, 10], ["pow", 0.3, 10], ["sta", 0.15, 10]],
    DL: [["pow", 0.4, 10], ["tck", 0.35, 10], ["spd", 0.15, 10], ["sta", 0.1, 10]],
    LB: [["tck", 0.45, 10], ["pow", 0.25, 10], ["spd", 0.2, 10], ["sta", 0.1, 10]],
    CB: [["cov", 0.5, 10], ["spd", 0.35, 10], ["tck", 0.1, 10], ["sta", 0.05, 10]],
    S: [["cov", 0.35, 10], ["tck", 0.35, 10], ["spd", 0.2, 10], ["pow", 0.1, 10]],
    K: [["kac", 0.65, 10], ["leg", 0.35, 10]]
  };
  var DEPTH = [["QB", 2], ["RB", 2], ["WR", 4], ["TE", 1], ["OL", 5], ["DL", 4], ["LB", 3], ["CB", 3], ["S", 2], ["K", 1]];
  var DEFENSE = { DL: 1, LB: 1, CB: 1, S: 1 };
  var DIVISIONS = ["East", "West", "North", "South"];
  var CONFERENCES = ["AFC", "NFC"];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  /* A repeatable random stream for any piece of text. */
  function stream(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return function () {
      h = (h + 0x6d2b79f5) | 0;
      var t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function between(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function bell(r) { return (r() + r() + r() + r() - 2) * 1.73; }
  function shuffled(r, list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function seed(s) {
    if (s.lseed === undefined) s.lseed = Math.abs((s.rs | 0) ^ 0x5a17) % 1000000007;
    return s.lseed;
  }

  /* ---------- teams ---------- */
  function isCollege(s) { return s.level === "college"; }
  function college(name) { return D.COLLEGES.filter(function (c) { return c.name === name; })[0]; }
  /* Division I, Division II or junior college: each level has its own league and poll. */
  function tierOf(s) { var c = s.school && college(s.school.name); return c && c.tier || "d1"; }
  function baseOf(c) { return 50 + c.prestige * 8 - D.TIERS[c.tier || "d1"].shift; }
  /* College teams are known by name, NFL teams by their uniform number. */
  function teamIds(s) {
    if (!isCollege(s)) return D.NFL.map(function (t) { return t.uid; });
    var tier = tierOf(s);
    return D.COLLEGES.filter(function (c) { return (c.tier || "d1") === tier; }).map(function (c) { return c.name; });
  }
  function teamName(s, id) { return isCollege(s) ? id : D.NFL[id].name; }
  function myId(s) { return isCollege(s) ? s.school.name : s.teamUid; }
  function groupOf(s, id) { return isCollege(s) ? college(id).conf : CONFERENCES[D.NFL[id].conf] + " " + DIVISIONS[D.NFL[id].div]; }
  function groups(s) {
    var out = [];
    teamIds(s).forEach(function (id) { var g = groupOf(s, id); if (out.indexOf(g) < 0) out.push(g); });
    return out;
  }
  function strength(s, id) {
    if (isCollege(s)) {
      if (s.school && id === s.school.name) return { off: s.school.off, def: s.school.def };
      var r = stream(seed(s) + "|team|" + id + "|" + s.calYear), base = baseOf(college(id));
      return { off: base + between(r, -5, 5), def: base + between(r, -5, 5) };
    }
    var t = s.teams ? s.teams[id] : D.NFL[id];
    return { off: Math.round(58 + t.off * 3.5), def: Math.round(58 + t.def * 3.5) };
  }

  /* ---------- rosters ---------- */
  function overall(kit, rb) { return kit.reduce(function (n, a) { return n + a[1] * rb[a[0]] / a[2]; }, 0) * 99; }
  /* Pips for a position that add up to (about) the wanted overall. */
  function pipsFor(pos, target, r) {
    var kit = KITS[pos], rb = {};
    kit.forEach(function (a) { rb[a[0]] = clamp(Math.round(target / 99 * a[2] + (r() - 0.5) * 3), 1, a[2]); });
    for (var guard = 0; guard < 80; guard++) {
      var diff = target - overall(kit, rb), up = diff > 0;
      var open = kit.filter(function (a) { return (up ? rb[a[0]] < a[2] : rb[a[0]] > 1) && a[1] * 99 / a[2] < 2 * Math.abs(diff); });
      if (!open.length) break;
      rb[open[Math.floor(r() * open.length)][0]] += up ? 1 : -1;
    }
    return rb;
  }
  function finishPlayer(p, target, key) {
    p.rb = pipsFor(p.pos, clamp(target, 30, 99), stream(key + "|pips"));
    p.ovr = Math.round(overall(KITS[p.pos], p.rb));
    return p;
  }
  /* Who holds one roster spot this year, and how good he is. */
  function slotPlayer(s, id, pos, slot, starters) {
    var key = seed(s) + "|" + s.level + "|" + id + "|" + pos + slot, r0 = stream(key), year = s.calYear;
    var start, number, length;
    if (isCollege(s)) {
      var offset = between(r0, 0, 3), since = year - 2000 - offset;
      number = Math.floor(since / 4); start = year - ((since % 4) + 4) % 4; length = 4;
    } else {
      start = 2000 - between(r0, 0, 7); number = 0;
      for (;;) {
        length = between(stream(key + "|len" + number), 3, 12);
        if (start + length > year) break;
        start += length; number++;
      }
    }
    var who = key + "|" + number, r = stream(who), n = year - start;
    var name = D.FIRST_NAMES[between(r, 0, D.FIRST_NAMES.length - 1)] + " " + D.LAST_NAMES[between(r, 0, D.LAST_NAMES.length - 1)];
    var startAge = isCollege(s) ? 18 : between(r, 21, 23), age = startAge + n;
    var talent = bell(r) * 4.5, curve;
    if (isCollege(s)) curve = [-5, -2, 1, 3][Math.min(n, 3)];
    else curve = age <= 23 ? -4 : age <= 25 ? -1 : age <= 30 ? 2 : age <= 32 ? 0 : -(age - 32) * 2;
    /* Breakouts: some players take a big leap in one offseason and keep it. */
    var jump = 0, broke = false;
    for (var y = 1; y <= n; y++) {
      var b = stream(who + "|break" + y);
      if (!jump && startAge + y <= 27 && b() < 0.07) { jump = between(b, 7, 12); broke = y === n; }
    }
    var side = DEFENSE[pos] ? "def" : "off";
    var target = strength(s, id)[side] + (slot < starters ? 2 : -7) + talent + curve + jump;
    if (isCollege(s) && target > 80) target = 80 + (target - 80) * 0.55; // few college players are finished
    return finishPlayer({ key: who, name: name, pos: pos, age: age, year: isCollege(s) ? Math.min(n + 1, 4) : n + 1, breakout: broke }, Math.round(target), who + "|" + year);
  }
  var STARTERS = { QB: 1, RB: 1, WR: 3, TE: 1, OL: 5, DL: 4, LB: 3, CB: 2, S: 2, K: 1 };
  var cache = {}, cacheTag = "";
  function roster(s, id) {
    var mine = id === myId(s), st = strength(s, id);
    var tag = [seed(s), s.level, s.calYear].join("|");
    if (tag !== cacheTag) { cache = {}; cacheTag = tag; }
    var key = [id, st.off, st.def].join("|"), list = cache[key];
    if (!list) {
      list = [];
      DEPTH.forEach(function (d) {
        var men = [];
        for (var i = 0; i < d[1]; i++) men.push(slotPlayer(s, id, d[0], i, STARTERS[d[0]]));
        men.sort(function (a, b) { return b.ovr - a.ovr; });
        list = list.concat(men);
      });
      cache[key] = list;
    }
    if (!isCollege(s) && !mine && s.teams) { // the starting quarterbacks the career already knows
      var t = s.teams[id];
      var qb = finishPlayer({ key: "qb|" + id + "|" + t.qb, name: t.qb, pos: "QB", age: t.qbAge, year: Math.max(1, t.qbAge - 21), breakout: false }, t.qbOvr, "qb|" + t.qb + t.qbOvr);
      list = [qb].concat(list.filter(function (p, i) { return i !== 0; }));
    }
    if (mine) { // your own quarterback room
      var room = [{ key: "me", me: true, name: s.name.first + " " + s.name.last, pos: "QB", age: s.age, year: s.year, rb: s.rb, ovr: Math.round(overall(KITS.QB, s.rb)) }];
      [s.rival, s.third].concat(s.extra || []).forEach(function (q, i) {
        if (!q) return;
        room.push(finishPlayer({ key: i === 0 ? "rival" : i === 1 ? "third" : "room" + i, name: q.name, pos: "QB", age: isCollege(s) ? 17 + (q.yr || 1) : 24 + (i ? 0 : 3), year: q.yr || 1 }, Math.round(q.ovr), "room|" + q.name + Math.round(q.ovr)));
      });
      var rest = room.slice(1).sort(function (a, b) { return b.ovr - a.ovr; }), at = s.starter ? 0 : Math.min(rest.length, Math.max(1, (s.depthRank || 2) - 1));
      var depth = rest.slice(0, at).concat([room[0]], rest.slice(at));
      list = depth.filter(Boolean).concat(list.filter(function (p) { return p.pos !== "QB"; }));
      /* No two men on your team share a last name, so a name on the field is one man. */
      var usedLast = {};
      list.forEach(function (p) {
        var parts = String(p.name).split(" "), last = parts.slice(1).join(" "), key = last.toLowerCase(), tries = 0;
        while (usedLast[key] && p.key !== "me" && tries < 60) {
          var r = stream(seed(s) + "|dn|" + p.key + "|" + tries++);
          last = D.LAST_POOL[between(r, 0, D.LAST_POOL.length - 1)]; key = last.toLowerCase();
        }
        usedLast[key] = 1;
        if (p.key !== "me" && last !== parts.slice(1).join(" ")) p.name = parts[0] + " " + last;
      });
    }
    if (!isCollege(s)) { ensureDrafts(s); list = overlay(s, id, list); }
    return list;
  }

  /* ---------- the season ---------- */
  function fresh(s) {
    seed(s);
    s.league = { year: s.calYear, level: s.level, weeks: [], qb: [] };
  }
  /* Careers saved before the league existed: replay the weeks already played. */
  function ensure(s) {
    if (!s.season || (isCollege(s) ? !s.school : s.teamUid === undefined)) return null;
    if (s.league && s.league.year === s.calYear && s.league.level === s.level) return s.league;
    fresh(s);
    var done = Math.min(s.week || 0, (s.schedule || []).length);
    if (s.post || s.season.done) done = (s.schedule || []).length;
    for (var w = 0; w < done; w++) {
      var line = s.season.results[w], m = line && /^[WLT] (\d+)-(\d+)/.exec(line[2]);
      playWeek(s, m ? { game: s.schedule[w], my: Number(m[1]), their: Number(m[2]), qb: null } : null);
    }
    return s.league;
  }

  /* Standings are rebuilt from every game played, so keep the last table until a week is added. */
  var recCache = { weeks: null, n: -1, ids: -1, level: null, table: null };
  function records(s) {
    var wk = s.league ? s.league.weeks : null, ids = teamIds(s);
    if (wk && recCache.weeks === wk && recCache.n === wk.length && recCache.ids === ids.length && recCache.level === s.level && recCache.table) return recCache.table;
    var table = buildRecords(s, ids);
    recCache = { weeks: wk, n: wk ? wk.length : -1, ids: ids.length, level: s.level, table: table };
    return table;
  }
  function buildRecords(s) {
    var table = {};
    teamIds(s).forEach(function (id) { table[id] = { id: id, w: 0, l: 0, t: 0, pf: 0, pa: 0, cw: 0, cl: 0, played: {}, beat: [] }; });
    var weeks = s.league ? s.league.weeks : [];
    weeks.forEach(function (games) {
      games.forEach(function (g) {
        [[g[0], g[1], g[2], g[3]], [g[1], g[0], g[3], g[2]]].forEach(function (v) {
          var me = table[v[0]], them = table[v[1]];
          if (!me || !them) return;
          me.pf += v[2]; me.pa += v[3];
          var conf = isCollege(s) ? college(v[0]).conf === college(v[1]).conf : groupOf(s, v[0]) === groupOf(s, v[1]);
          if (v[2] > v[3]) { me.w++; me.beat.push(v[1]); if (conf) me.cw++; }
          else if (v[2] < v[3]) { me.l++; if (conf) me.cl++; }
          else me.t++;
          me.played[v[1]] = (me.played[v[1]] || 0) + 1;
        });
      });
    });
    return table;
  }

  /* The week (counted from 0) each NFL team sits out: weeks 5-12, four at a time, never
     in a week it is due to play you. */
  function byeWeeks(s) {
    var me = myId(s), busy = {}, mine = -1;
    (s.schedule || []).forEach(function (g, w) {
      if (g.bye) mine = w; else (busy[g.opp] = busy[g.opp] || {})[w] = true;
    });
    var r = stream(seed(s) + "|byes|" + s.calYear), others = teamIds(s).filter(function (id) { return id !== me; });
    for (var attempt = 0; ; attempt++) {
      var room = {}, out = {};
      for (var w = 4; w <= 11; w++) room[w] = w === mine ? 3 : 4;
      var order = shuffled(r, others).sort(function (a, b) { return Object.keys(busy[b] || {}).length - Object.keys(busy[a] || {}).length; });
      var ok = order.every(function (id) {
        var open = Object.keys(room).filter(function (w) { return room[w] > 0 && !(busy[id] && busy[id][w]); });
        if (!open.length) return false;
        var pickWeek = open[Math.floor(r() * open.length)];
        room[pickWeek]--; out[id] = Number(pickWeek);
        return true;
      });
      if (ok || attempt > 50) return out;
    }
  }

  /* Who plays whom among the teams not already taken this week. */
  function pairings(s, week, table, taken, r) {
    var ids = teamIds(s).filter(function (id) { return !taken[id]; });
    ids = shuffled(r, ids);
    if (!isCollege(s)) {
      var byes = byeWeeks(s);
      ids = ids.filter(function (id) { return byes[id] !== week; });
      ids.sort(function (a, b) { return (table[a].w + table[a].l + table[a].t) - (table[b].w + table[b].l + table[b].t); });
    }
    var inGroup = isCollege(s) ? week >= 3 : week >= 11;
    if (inGroup) ids.sort(function (a, b) { var x = groupOf(s, a), y = groupOf(s, b); return x < y ? -1 : x > y ? 1 : 0; });
    var games = [];
    while (ids.length > 1) {
      var a = ids.shift(), at = 0;
      for (var i = 0; i < ids.length; i++) if (!table[a].played[ids[i]]) { at = i; break; }
      var b = ids.splice(at, 1)[0];
      games.push(r() < 0.5 ? [a, b] : [b, a]);
    }
    return games;
  }

  /* mine: { game, my, their, qb, other } for your game, or null on a bye. */
  function playWeek(s, mine) {
    var lg = s.league;
    if (!lg || lg.year !== s.calYear || lg.level !== s.level) { fresh(s); lg = s.league; }
    var week = lg.weeks.length, table = records(s), me = myId(s), r = stream(seed(s) + "|week|" + lg.year + "|" + week);
    var taken = {}, games = [], line = null;
    taken[me] = true;
    if (mine) {
      var opp = mine.game.opp, home = mine.game.home;
      taken[opp] = true;
      games.push(home ? [me, opp, mine.my, mine.their] : [opp, me, mine.their, mine.my]);
      if (mine.qb || mine.other) line = [pack(mine.qb), pack(mine.other)];
    }
    pairings(s, week, table, taken, r).forEach(function (g) {
      var h = strength(s, g[0]), a = strength(s, g[1]);
      var hs = score(r, s.level, h.off - a.def, 1.5), as = score(r, s.level, a.off - h.def, -1.5);
      if (hs === as) { if (r() < 0.5) hs += 3; else as += 3; }
      games.push([g[0], g[1], hs, as]);
    });
    lg.weeks.push(games);
    lg.qb.push(line);
  }
  /* Season averages the simulation aims for, per team and game, from the 2025 college and
     NFL seasons. rb: yards by running backs (quarterback runs come on top). */
  var REAL = {
    college: { pts: 26, swing: 0.7, spread: 9.5, pass: 196, passSwing: 2.1, qbSlope: 3.1, passNoise: 52, rb: 112, rbSwing: 2.4, rbNoise: 40, fg: 1.2, passTd: 0.55, backup: 1.7, lead: 4, qbRun: 0.2, rush: 1.6 },
    nfl: { pts: 23, swing: 0.55, spread: 8.5, pass: 202, passSwing: 1.4, qbSlope: 4.0, passNoise: 36, rb: 90, rbSwing: 1.4, rbNoise: 26, fg: 1.7, passTd: 0.58, backup: 0.9, lead: 2.2, qbRun: 0.13, rush: 1.9 }
  };
  function score(r, level, edge, home) {
    var n = REAL[level];
    return clamp(Math.round(n.pts + edge * n.swing + home + bell(r) * n.spread), 0, level === "college" ? 70 : 55);
  }
  var QB_KEYS = ["att", "cmp", "yds", "td", "int", "ratt", "ryds", "rtd"];
  function pack(q) { return q ? QB_KEYS.map(function (k) { return q[k] || 0; }) : null; }

  /* ---------- standings ---------- */
  function pct(t) { var n = t.w + t.l + t.t; return n ? (t.w + t.t / 2) / n : 0; }
  function byRecord(a, b) { return pct(b) - pct(a) || b.w - a.w || (b.pf - b.pa) - (a.pf - a.pa); }
  function groupTable(s, group, table) {
    table = table || records(s);
    var list = teamIds(s).filter(function (id) { return groupOf(s, id) === group; }).map(function (id) { return table[id]; });
    if (isCollege(s)) list.sort(function (a, b) { return (b.cw - b.cl) - (a.cw - a.cl) || byRecord(a, b); });
    else list.sort(byRecord);
    return list;
  }
  /* Average prestige of each conference: how much the voters respect its schedule. */
  var respect = {};
  function conferenceRespect(conf) {
    if (respect[conf] === undefined) {
      var list = D.COLLEGES.filter(function (c) { return c.conf === conf; });
      respect[conf] = list.reduce(function (n, c) { return n + c.prestige; }, 0) / list.length;
    }
    return respect[conf];
  }
  /* Poll order. In college, as in real polls, the name on the helmet counts: big programs
     start higher (a head start that fades as results come in), gain more from wins, lose
     less ground for losses, and get credit for their conference. */
  function rankings(s) {
    var table = records(s), power = {}, played = s.league ? s.league.weeks.length : 0;
    var hype = Math.max(0.3, 1 - played * 0.065);
    teamIds(s).forEach(function (id) { var st = strength(s, id); power[id] = (st.off + st.def) / 2; });
    return teamIds(s).map(function (id) {
      var t = table[id];
      var wins = t.beat.reduce(function (n, o) { return n + Math.max(0, power[o] - 66) * 0.12; }, 0);
      if (isCollege(s)) {
        var c = college(id), p = c.prestige, buzz = stream(seed(s) + "|poll|" + id + "|" + s.calYear)() - 0.5;
        t.score = t.w * (10 + p * 0.2) - t.l * (11.5 - p * 0.6) + power[id] * 0.25 + wins * 0.6 +
          (p - 1) * (0.4 + 5.5 * hype) + (conferenceRespect(c.conf) - 3) * 2 + buzz * 8 * hype;
      } else t.score = t.w * 8 - t.l * 10 + power[id] * 0.75 + wins;
      if (id === myId(s) && s.season && s.season.confChamp) t.score += 8;
      return t;
    }).sort(function (a, b) { return b.score - a.score; });
  }
  function rankOf(s, id) {
    var list = rankings(s);
    for (var i = 0; i < list.length; i++) if (list[i].id === (id === undefined ? myId(s) : id)) return i + 1;
    return list.length;
  }
  /* NFL seeding for one conference: division winners first, then the best of the rest. */
  function seeds(s, conf) {
    var table = records(s), winners = [], rest = [];
    DIVISIONS.forEach(function (d) {
      var list = groupTable(s, CONFERENCES[conf] + " " + d, table);
      winners.push(list[0]); rest = rest.concat(list.slice(1));
    });
    return winners.sort(byRecord).concat(rest.sort(byRecord));
  }

  /* ---------- statistics ---------- */
  /* Splits a total between players in proportion to their ratings. */
  function split(r, total, men, steep) {
    var share = men.map(function (p, i) { return Math.max(0.05, (p.ovr - 35) * (0.5 + r()) / (1 + i * (steep || 0.45))); });
    var sum = share.reduce(function (a, b) { return a + b; }, 0), left = total;
    return share.map(function (v, i) { var n = i === share.length - 1 ? left : Math.round(total * v / sum); n = Math.min(n, left); left -= n; return n; });
  }
  /* One at a time, to whoever the weighted draw picks: for touchdowns, sacks and the like. */
  function deal(r, count, men, weight, give) {
    var total = men.reduce(function (n, p, i) { return n + weight(p, i); }, 0);
    for (var c = 0; c < count; c++) {
      var x = r() * total;
      for (var i = 0; i < men.length; i++) { x -= weight(men[i], i); if (x <= 0) { give(men[i]); break; } }
    }
  }
  function blank() { return { g: 0, att: 0, cmp: 0, yds: 0, td: 0, int: 0, ryds: 0, rtd: 0, rec: 0, recy: 0, rectd: 0, tkl: 0, sck: 0, picks: 0, fg: 0 }; }
  /* Season totals for every player in the league, keyed by team. */
  function seasonStats(s) {
    var lg = ensure(s);
    var out = {};
    if (!lg) return out;
    var rosters = {};
    function squad(id) {
      if (!rosters[id]) rosters[id] = roster(s, id).map(function (p) { return { p: p, id: id, st: blank() }; });
      return rosters[id];
    }
    lg.weeks.forEach(function (games, w) {
      games.forEach(function (g) {
        teamGame(s, squad, lg, w, g[0], g[1], g[2], g[3]);
        teamGame(s, squad, lg, w, g[1], g[0], g[3], g[2]);
      });
    });
    teamIds(s).forEach(function (id) { out[id] = squad(id); });
    return out;
  }
  function teamGame(s, squad, lg, w, id, oppId, points, against) {
    var r = stream(seed(s) + "|stats|" + lg.year + "|" + w + "|" + id);
    var list = squad(id), me = strength(s, id), them = strength(s, oppId);
    function at(pos, n) { return list.filter(function (x) { return x.p.pos === pos; }).slice(0, n); }
    var n = REAL[s.level], starterQb = at("QB", 1)[0], arm = starterQb ? (starterQb.p.ovr - 76) * n.qbSlope : 0;
    var fgs = clamp(Math.round(n.fg + bell(r)), 0, Math.floor(points / 3));
    var tds = Math.max(0, Math.round((points - fgs * 3) / 7 + (r() - 0.5) * 0.6));
    var passTd = 0, i;
    for (i = 0; i < tds; i++) if (r() < clamp(n.passTd + arm * 0.0014, 0.4, 0.75)) passTd++;
    var runTd = tds - passTd;
    var passYds = clamp(Math.round(n.pass + (me.off - them.def) * n.passSwing + (points - n.pts) * 3 + arm + bell(r) * n.passNoise), 55, 520);
    var passers = at("QB", 3), mineLine = id === myId(s) ? lg.qb[w] : null;
    var rushers = at("RB", 2);
    if (mineLine) {
      /* Your game: use the lines you and the other quarterback actually put up. */
      passYds = 0; passTd = 0; var qbRunTd = 0;
      list.forEach(function (x) {
        var q = x.p.key === "me" ? mineLine[0] : x.p.key === "rival" ? mineLine[1] : null;
        if (!q) return;
        var st = x.st;
        st.g++; st.att += q[0]; st.cmp += q[1]; st.yds += q[2]; st.td += q[3]; st.int += q[4]; st.ryds += q[6]; st.rtd += q[7];
        passYds += q[2]; passTd += q[3]; qbRunTd += q[7];
      });
      runTd = Math.max(0, tds - passTd - qbRunTd);
    } else if (passers[0]) {
      var q = passers[0], st = q.st, att = between(r, 25, 40);
      st.g++; st.att += att; st.cmp += Math.round(att * clamp(0.62 + (q.p.ovr - 75) * 0.004 + bell(r) * 0.05, 0.4, 0.82));
      st.yds += passYds; st.td += passTd;
      var picks = 0; for (i = 0; i < 3; i++) if (r() < clamp(0.27 - (q.p.ovr - 75) * 0.006, 0.08, 0.45)) picks++;
      st.int += picks;
      var runner = q.p.rb.spd >= 5;
      st.ryds += Math.max(-8, Math.round((runner ? (q.p.rb.spd - 3) * (isCollege(s) ? 18 : 11) : 4) + bell(r) * 14));
      if (runner) for (i = runTd; i > 0; i--) if (r() < (q.p.rb.spd - 4) * n.qbRun) { runTd--; st.rtd++; }
    }
    var ground = clamp(Math.round(n.rb + (me.off - them.def) * n.rbSwing + (points - n.pts) * 1.7 + bell(r) * n.rbNoise), 15, 340);
    split(r, ground, rushers.map(function (x) { return x.p; }), n.backup).forEach(function (yards, k) { rushers[k].st.g++; rushers[k].st.ryds += yards; });
    deal(r, runTd, rushers, function (x, k) { return k ? 1 : n.lead; }, function (x) { x.st.rtd++; });
    var targets = at("WR", 3).concat(at("TE", 1)).concat(rushers.slice(0, 1));
    var ordered = targets.map(function (x) { return x.p; });
    split(r, Math.max(0, passYds), ordered).forEach(function (n, k) { var x = targets[k]; if (x.p.pos !== "RB") x.st.g++; x.st.recy += n; x.st.rec += Math.round(n / (9 + r() * 6)); });
    deal(r, passTd, targets, function (x) { return Math.max(1, x.p.ovr - 45) * (x.p.pos === "RB" ? 0.35 : 1); }, function (x) { x.st.rectd++; });
    var kicker = at("K", 1)[0];
    if (kicker) { kicker.st.g++; kicker.st.fg += fgs; }
    /* Defense: tackles, sacks and interceptions of the other quarterback. */
    var front = at("DL", 4).concat(at("LB", 3)), back = at("CB", 2).concat(at("S", 2)), all = front.concat(back);
    all.forEach(function (x) { x.st.g++; });
    deal(r, between(r, 52, 68), all, function (x) { return x.p.pos === "LB" ? 3 : x.p.pos === "S" ? 2 : 1.2; }, function (x) { x.st.tkl++; });
    var sacks = clamp(Math.round(2.3 + (me.def - them.off) * 0.08 + bell(r) * 1.2), 0, 8);
    deal(r, sacks, front, function (x) { return Math.pow(Math.max(1, x.p.ovr - 52), n.rush) * (x.p.pos === "DL" ? 1.7 : 0.8); }, function (x) { x.st.sck++; });
    var theirLine = oppId === myId(s) ? lg.qb[w] : null;
    var takes = theirLine ? (theirLine[0] ? theirLine[0][4] : 0) + (theirLine[1] ? theirLine[1][4] : 0) : (r() < 0.45 ? 1 : 0) + (r() < 0.2 ? 1 : 0);
    deal(r, takes, back.concat(front.filter(function (x) { return x.p.pos === "LB"; })), function (x) { return x.p.pos === "LB" ? 0.4 : Math.max(1, x.p.ovr - 50); }, function (x) { x.st.picks++; });
  }

  var CATEGORIES = [
    ["pass", "Passing yards", "yds", ["td", "int"]],
    ["ptd", "Passing TD", "td", ["yds", "int"]],
    ["rush", "Rushing yards", "ryds", ["rtd"]],
    ["rtd", "Rushing TD", "rtd", ["ryds"]],
    ["recv", "Receiving yards", "recy", ["rec", "rectd"]],
    ["rectd", "Receiving TD", "rectd", ["recy"]],
    ["tkl", "Tackles", "tkl", ["sck"]],
    ["sck", "Sacks", "sck", ["tkl"]],
    ["int", "Interceptions", "picks", ["tkl"]]
  ];
  var STAT_NAMES = { att: "Att", cmp: "Cmp", yds: "Pass yds", td: "Pass TD", int: "INT", ryds: "Rush yds", rtd: "Rush TD", rec: "Rec", recy: "Rec yds", rectd: "Rec TD", tkl: "Tackles", sck: "Sacks", picks: "Picks", fg: "FG" };
  function leaders(s, cat) {
    var stats = seasonStats(s), all = [];
    Object.keys(stats).forEach(function (k) { all = all.concat(stats[k]); });
    return all.filter(function (x) { return x.st[cat[2]] > 0; }).sort(function (a, b) { return b.st[cat[2]] - a.st[cat[2]] || b.p.ovr - a.p.ovr; });
  }

  /* How many men a game needs at each engine position (match.js builds this many). */
  var NEED = { 2: 2, 3: 3, 4: 5, 5: 7, 6: 6, 7: 5, 8: 4, 9: 3, 10: 1 };
  /* A repeatable roster for a team with no real depth chart (high school, or the thin end of one
     that has): the same names and ratings in the same positions every game. tag names the team. */
  function generated(s, tag, off, def, have) {
    var out = {}, used = {};
    Object.keys(have || {}).forEach(function (k) { have[k].forEach(function (m) { used[String(m.last).toLowerCase()] = 1; }); });
    function to10(r) { return clamp(Math.round((r - 48) / 5), 1, 10); }
    Object.keys(NEED).forEach(function (n) {
      var list = (have && have[n] ? have[n] : []).slice(), side = n >= 6 && n <= 9 ? def : off;
      list.forEach(function (m) { used[String(m.last).toLowerCase()] = 1; });
      for (var i = list.length; i < NEED[n]; i++) {
        var r = stream(seed(s) + "|gen|" + tag + "|" + n + "|" + i), first, last, tries = 0;
        do {
          first = D.FIRST_NAMES[between(r, 0, D.FIRST_NAMES.length - 1)]; last = D.LAST_POOL[between(r, 0, D.LAST_POOL.length - 1)];
        } while (used[last.toLowerCase()] && ++tries < 80);
        used[last.toLowerCase()] = 1;
        var t = to10(side) + (i < 2 ? 0 : -1), pick = function () { return clamp(t + between(r, -2, 1), 1, 10); };
        list.push({ first: first, last: last, age: 17 + between(r, 0, 1), skill: pick(), strength: pick(), speed: pick(), stamina: clamp(t + between(r, -1, 2), 1, 10) });
      }
      out[n] = list;
    });
    return out;
  }

  /* Teammates for a game in the engine, best first at each position. */
  var ENGINE_POSITIONS = { 2: "RB", 3: "TE", 4: "WR", 5: "OL", 6: "DL", 7: "LB", 8: "CB", 9: "S", 10: "K" };
  function lineup(s) {
    var list = roster(s, myId(s)), out = {};
    Object.keys(ENGINE_POSITIONS).forEach(function (n) {
      out[n] = list.filter(function (p) { return p.pos === ENGINE_POSITIONS[n]; }).map(function (p) {
        var a = p.rb, name = p.name.split(" ");
        return { first: name[0], last: name.slice(1).join(" "), age: clamp(p.age, 18, 40),
          skill: clamp(a.cat || a.blk || a.tck || a.cov || a.kac || 5, 1, 10),
          strength: clamp(a.pow || a.leg || a.tck || 5, 1, 10),
          speed: clamp(a.spd || 5, 1, 10), stamina: clamp(a.sta || 7, 1, 10) };
      });
    });
    return out;
  }
  /* Everyone the engine puts on the field: the roster's men, then repeatable stand-ins for the depth it lacks. */
  function fullLineup(s, tag) {
    var st = strength(s, myId(s));
    return generated(s, tag, st.off, st.def, lineup(s));
  }

  /* A team's defence by name: engine position -> [{ name, pos, ovr, delta }], best first.
     delta is how far each man sits above or below his own unit's average, in game rating steps. */
  var DEF_POS = { 6: "DL", 7: "LB", 8: "CB", 9: "S" };
  function defenders(s, id) {
    var list = roster(s, id), out = {}, all = [];
    Object.keys(DEF_POS).forEach(function (n) {
      out[n] = list.filter(function (p) { return p.pos === DEF_POS[n]; }).slice(0, n === "6" ? 4 : n === "7" ? 3 : n === "8" ? 2 : 1);
      out[n].forEach(function (p) { all.push(p.ovr); });
    });
    var mean = all.length ? all.reduce(function (a, b) { return a + b; }, 0) / all.length : 70;
    Object.keys(out).forEach(function (n) {
      out[n] = out[n].map(function (p) { return { name: p.name, pos: p.pos, ovr: p.ovr, delta: clamp(Math.round((p.ovr - mean) / 3.2), -4, 5) }; });
    });
    return out;
  }
  /* The one or two defenders worth game-planning around. */
  function stars(s, id) {
    var d = defenders(s, id), all = [];
    Object.keys(d).forEach(function (n) { d[n].forEach(function (p) { all.push(p); }); });
    all.sort(function (a, b) { return b.ovr - a.ovr; });
    return all.filter(function (p, i) { return i < 2 && p.delta >= 3; });
  }


  /* ---------- the draft: college seniors become pros ----------
     Each year the best seniors from the college rosters are drafted onto NFL teams.
     Only the picks are saved (s.world); a drafted player's ratings, age and exit are
     worked out from the pick, so he stays the same man for his whole career. */
  var POS_VALUE = { QB: 3, RB: -2, WR: 0, TE: -1, OL: 0, DL: 1, LB: -1, CB: 0, S: -2, K: -14 };
  function world(s) {
    if (!s.world) s.world = { last: s.calYear - 5, drafts: {}, pros: {} }; // earlier classes are filled in when first needed
    return s.world;
  }
  var classCache = {};
  function classOf(s, y) {
    var tag = seed(s) + "|" + y;
    if (classCache[tag]) return classCache[tag];
    var cv = Object.assign({}, s, { level: "college", calYear: y, school: { name: "\u0000none", off: 70, def: 70 } }), out = [];
    D.COLLEGES.forEach(function (c) {
      if (c.tier === "juco") return;
      roster(cv, c.name).forEach(function (p) {
        if (p.year === 4 && p.pos !== "QB") out.push({ key: p.key, name: p.name, pos: p.pos, school: c.name, ovr: p.ovr, v: p.ovr + bell(stream(p.key + "|scout")) * 2 });
      });
    });
    out.sort(function (a, b) { return b.v - a.v; });
    classCache[tag] = out;
    return out;
  }
  function proOvr(p) {
    var r = stream(p.key + "|proovr");
    return clamp(Math.round(p.ovr * 0.93 - 1 + bell(r) * 2.5), 35, 94);
  }
  function runDraft(s, y, opt) {
    opt = opt || {};
    var w = world(s);
    if (w.drafts[y]) return w.drafts[y];
    for (var yy = w.last + 1; yy < y; yy++) runDraft(s, yy, {});
    var teams = s.teams || D.NFL, r = stream(seed(s) + "|draft|" + y);
    var order = D.NFL.map(function (t) { return { uid: t.uid, k: teams[t.uid].off + teams[t.uid].def + r() * 7 }; })
      .sort(function (a, b) { return a.k - b.k; }).map(function (x) { return x.uid; });
    var reserved = {}, pool = classOf(s, y).filter(function (p) { return !(opt.qbs || []).some(function (q) { return q.name === p.name; }); }).slice(), picks = [], need = {};
    (opt.qbs || []).forEach(function (q) { reserved[q.pick] = { n: q.pick, name: q.name, pos: "QB", school: q.school, qb: true }; });
    if (opt.userPick) reserved[opt.userPick] = { n: opt.userPick, me: true, pos: "QB" };
    var taken = {};
    for (var n = 1; n <= 224; n++) {
      var team = order[(n - 1) % 32], round = Math.ceil(n / 32);
      if (reserved[n]) { var rv = reserved[n]; picks.push({ n: n, team: opt.userPick === n ? opt.userTeam : team, name: rv.name || "You", pos: rv.pos, school: rv.school || "", ovr: 0, me: !!rv.me, qb: !!rv.qb }); continue; }
      var best = null, bs = -999, seen = 0;
      for (var i = 0; i < pool.length && seen < 14; i++) {
        var p = pool[i]; if (taken[p.key]) continue; seen++;
        if (p.pos === "K" && round < 6) continue;
        if (p.pos === "QB" && round < 2 && n > 40) continue;
        var cnt = (need[team + p.pos] || 0), sc = p.v + POS_VALUE[p.pos] - cnt * 4 + stream(team + p.key + y)() * 3;
        if (sc > bs) { bs = sc; best = p; }
      }
      if (!best) break;
      taken[best.key] = 1; need[team + best.pos] = (need[team + best.pos] || 0) + 1;
      picks.push({ n: n, team: team, key: best.key, name: best.name, pos: best.pos, school: best.school, ovr: best.ovr });
      if (best.pos !== "QB") { var tp = w.pros[team] || (w.pros[team] = []); tp.push({ key: best.key, name: best.name, pos: best.pos, school: best.school, y0: y + 1, o0: proOvr(best), a0: 22, pick: n }); }
    }
    w.drafts[y] = picks.map(function (k) { return [k.n, k.team, k.name, k.pos, k.school, k.ovr, k.me ? 1 : 0]; });
    w.last = Math.max(w.last, y);
    Object.keys(w.drafts).forEach(function (k) { if (Number(k) < y - 5) delete w.drafts[k]; });
    Object.keys(w.pros).forEach(function (k) { w.pros[k] = w.pros[k].filter(function (p) { var st = proNow(p, y + 1); return st.age < 35 && st.ovr >= 45; }).sort(function (p, q) { return proNow(q, y + 1).ovr - proNow(p, y + 1).ovr; }).slice(0, 34); });
    return w.drafts[y];
  }
  function ensureDrafts(s) {
    if (isCollege(s)) return;
    var w = world(s);
    for (var y = w.last + 1; y < s.calYear; y++) runDraft(s, y, {});
  }
  /* Where a drafted player stands in a given season. */
  function proNow(p, year) {
    var ovr = p.o0, age = p.a0 + (year - p.y0);
    for (var i = 1; i <= year - p.y0; i++) {
      var a = p.a0 + i, d = a <= 24 ? 2.5 : a <= 26 ? 1.5 : a <= 29 ? 0 : a <= 31 ? -1 : -2.5;
      ovr += d + bell(stream(p.key + "|prog" + i)) * 1.3;
    }
    return { ovr: clamp(Math.round(ovr), 30, 97), age: age };
  }
  function overlay(s, id, list) {
    var w = s.world; if (!w || !w.pros[id]) return list;
    var y = s.calYear, add = [];
    w.pros[id].forEach(function (p) {
      if (p.y0 > y) return;
      var st = proNow(p, y);
      if (st.age >= 35 || (st.age >= 31 && st.ovr < 55) || st.ovr < 42) return;
      add.push(finishPlayer({ key: "pro|" + p.key, name: p.name, pos: p.pos, age: st.age, year: y - p.y0 + 1, school: p.school, pick: p.pick, rookie: y === p.y0, breakout: false }, st.ovr, p.key + "|" + y));
    });
    if (!add.length) return list;
    var qbs = list.filter(function (p) { return p.pos === "QB"; }), rest = list.filter(function (p) { return p.pos !== "QB"; });
    add.forEach(function (np) {
      var same = rest.filter(function (p) { return p.pos === np.pos && !p.school; }).sort(function (a, b) { return a.ovr - b.ovr; })[0];
      if (same) rest.splice(rest.indexOf(same), 1);
      rest.push(np);
    });
    var out = qbs;
    DEPTH.forEach(function (d) {
      if (d[0] === "QB") return;
      out = out.concat(rest.filter(function (p) { return p.pos === d[0]; }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, d[1]));
    });
    return out;
  }

  /* ---------- the injury report: every team, every week ---------- */
  var HURT = ["hamstring", "ankle", "knee", "shoulder", "concussion", "groin", "calf", "hand"];
  function injuries(s, id, week) {
    var list = roster(s, id), starters = [], out = [], y = s.calYear;
    DEPTH.forEach(function (d) { list.filter(function (p) { return p.pos === d[0]; }).slice(0, STARTERS[d[0]]).forEach(function (p) { if (!p.me) starters.push(p); }); });
    if (!starters.length) return out;
    for (var w = Math.max(0, week - 4); w <= week; w++) {
      var r = stream(seed(s) + "|hurt|" + y + "|" + w + "|" + id), roll = r(), n = roll < 0.52 ? 0 : roll < 0.86 ? 1 : 2;
      for (var k = 0; k < n; k++) {
        var p = starters[Math.floor(r() * starters.length)], len = 1 + Math.floor(r() * r() * 7), left = w + len - week;
        if (left > 0 && !out.some(function (o) { return o.name === p.name; })) out.push({ name: p.name, pos: p.pos, weeks: left, what: HURT[Math.floor(r() * HURT.length)] });
      }
    }
    return out;
  }

  var QBLeague = {
    KITS: KITS, tierOf: tierOf, baseOf: baseOf, LABELS: LABELS, CATEGORIES: CATEGORIES, STAT_NAMES: STAT_NAMES, CONFERENCES: CONFERENCES, DIVISIONS: DIVISIONS,
    teamIds: teamIds, teamName: teamName, myId: myId, groups: groups, groupOf: groupOf, strength: strength, roster: roster,
    fresh: fresh, ensure: ensure, playWeek: playWeek, records: records, groupTable: groupTable, rankings: rankings, rankOf: rankOf,
    seeds: seeds, seasonStats: seasonStats, leaders: leaders, lineup: lineup, fullLineup: fullLineup, generated: generated, defenders: defenders, stars: stars,
    classOf: classOf, runDraft: runDraft, ensureDrafts: ensureDrafts, proNow: proNow, injuries: injuries
  };
  root.QBLeague = QBLeague;
  if (typeof module !== "undefined" && module.exports) module.exports = QBLeague;
})(typeof window !== "undefined" ? window : globalThis);

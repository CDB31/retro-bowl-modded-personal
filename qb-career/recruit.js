/* QB Career: high school recruiting and the transfer portal.

   Both are a "market": a board of schools whose interest in you moves as the weeks pass.
   You spend a few actions each period on them and sign with one of the offers. No browser
   code, so it also runs in Node. engine.js passes in the career helpers it needs. */
(function (root) {
  "use strict";

  function QBRecruit(api) {
    var D = api.D, clamp = api.clamp, ri = api.ri, rnd = api.rnd, chance = api.chance, gauss = api.gauss;
    var pick = api.pick, shuffle = api.shuffle, college = api.college, btn = api.btn;

    var SCHEMES = ["Pro Style", "Spread", "Air Raid", "Option"];
    var FIT = {
      pocket: { "Pro Style": 1, "Air Raid": 0, "Spread": 0, "Option": -1 },
      gun: { "Air Raid": 1, "Pro Style": 0, "Spread": 0, "Option": -1 },
      dual: { "Option": 1, "Spread": 1, "Air Raid": 0, "Pro Style": -1 },
      general: { "Pro Style": 1, "Spread": 1, "Air Raid": 0, "Option": 0 }
    };
    /* How good you must look before a school of each prestige offers. */
    var NEED = { hs: [0, 72, 79, 84, 89, 94], portal: [0, 56, 64, 71, 78, 85] };
    /* Offers in hand going into senior year, by recruiting rank. A one star starts with none. */
    var OFFER_N = { 5: [12, 18], 4: [6, 10], 3: [2, 4], 2: [0, 1], 1: [0, 0] };
    var START_SCORE = { 1: [60, 70], 2: [76, 80.5], 3: [82.5, 86.5], 4: [89.5, 92.5], 5: [95.5, 98] };
    /* A school only looks at players who might plausibly come: the most it will chase above its own bar. */
    var REACH = { d1: 24, d2: 10, juco: 12 };
    var PRIOS = { time: "Playing time", prestige: "Winning and prestige", nil: "NIL money", school: "Academics", home: "Staying close to home", scheme: "An offense that fits you" };
    var VISIT_EVENTS = [["Your host was great and the facilities blew you away.", 3], ["The head coach spent an hour with you and your family.", 4],
      ["You hit it off with the quarterback room.", 2], ["A quiet weekend. Nothing special.", 0], ["The town was dead and the dorms were old.", -3],
      ["The quarterback coach was distracted and barely talked to you.", -2]];
    var PERIODS = {
      hs: [
        { name: "June", title: "Camp Season", camp: true },
        { name: "September", title: "Season Opener", games: 3 },
        { name: "October", title: "District Play", games: 4 },
        { name: "November", title: "State Playoffs", games: 3, playoffs: true },
        { name: "December", title: "Early Signing Period", early: true },
        { name: "January", title: "Final Visits" }
      ],
      portal: [
        { name: "Week 1", title: "The Window Opens" },
        { name: "Week 2", title: "Visits" },
        { name: "Week 3", title: "Decision Week" }
      ]
    };
    var ACTIONS = { hs: 3, portal: 2 };
    var REACHES = 2; // how many schools you can send film to in a month
    var VISITS = { hs: 5, portal: 2 };

    function tierOf(c) { return D.TIERS[c.tier || "d1"]; }
    /* How hard a school asks for a recruit, and how it ranks among all schools. */
    function need(kind, c) { return NEED[kind][c.prestige] - tierOf(c).need; }
    function worth(c) { return { d1: 200, d2: 100, juco: 0 }[c.tier || "d1"] + c.prestige * 12; }
    function level(c) { return tierOf(c).short + " " + c.prestige; }

    function scheme(name) {
      var h = 0;
      for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 9973;
      return SCHEMES[h % SCHEMES.length];
    }
    function fit(arch, name) { return (FIT[arch] && FIT[arch][name]) || 0; }
    function fitText(f) { return f > 0 ? "great fit" : f < 0 ? "poor fit" : "fine"; }
    function minGpa(c) { return [0, 2.0, 2.0, 2.4, 2.9, 3.3][c.academics]; }
    function starsFor(score) { return score >= 95 ? 5 : score >= 89 ? 4 : score >= 81.5 ? 3 : score >= 75.5 ? 2 : 1; }

    function profile(s, c, kind) {
      var p = c.prestige, m = s.market;
      var base = [0, 4, 15, 45, 140, 380][p] * tierOf(c).nil, shift = tierOf(c).shift;
      var worth = kind === "hs" ? clamp((m.score - 70) / 22, 0.15, 1.3) : clamp((m.score - 45) / 32, 0.15, 1.5);
      return {
        school: c.name, off: api.base(c) + ri(s, -3, 3), def: api.base(c) + ri(s, -4, 3),
        starter: { name: api.randomName(s), ovr: [0, 55, 61, 68, 74, 80][p] - shift + ri(s, -3, 3), yr: pick(s, [2, 3, 3, 4]) },
        scheme: scheme(c.name), coach: clamp(Math.round(p * 0.4 + rnd(s) * 2.8 + 0.3), 1, 5),
        nil: Math.round(base * worth * (0.7 + rnd(s) * 0.6)),
        interest: 0, status: "watch", visited: false, asked: {}
      };
    }

    /* ---------- the board ---------- */
    function gpaOf(s) { return s.market.kind === "hs" ? s.market.gpa : api.cumGpa(s); }
    function gapFor(s, e) { return s.market.score - need(s.market.kind, college(e.school)); }
    function ceiling(gap) { return gap < -8 ? 50 : gap < -4 ? 64 : 100; }
    function entry(s, name) { return s.market.schools.filter(function (e) { return e.school === name; })[0]; }
    function offered(e) { return e.status === "offer" || e.status === "walkon"; }
    function offers(s) { return s.market.schools.filter(offered); }
    function say(s, text) { s.market.news.push(text); if (api.mail) api.mail(s, s.market.kind === "hs" ? "Recruiting" : "Transfer portal", text.split(/(?<=[.!?])\s/)[0].slice(0, 56), text, "recruit"); }
    function bump(s, e, amount) { e.interest = clamp(e.interest + amount, 0, Math.max(ceiling(gapFor(s, e)), s.market.verbal === e.school ? 100 : 0)); }

    /* Offers appear, and are pulled, as interest, ratings and grades move. */
    function review(s, quiet) {
      var m = s.market;
      m.schools.forEach(function (e) {
        if (e.status === "gone") return;
        var c = college(e.school), gap = gapFor(s, e), grades = gpaOf(s) >= minGpa(c) && (m.kind !== "hs" || qualifies(s, c));
        var before = e.status;
        if (grades && e.interest >= 65 && gap >= -2 && (m.kind !== "hs" || e.need || visibility(s) > 0.85)) e.status = "offer";
        else if (e.status === "watch" && grades && e.interest >= 55 && gap >= -8 && gap < -2 && (m.kind !== "hs" || (c.tier || "d1") !== "d1" || c.prestige <= s.stars + 1)) e.status = "walkon";
        if (offered(e) && m.verbal !== e.school && (gap < -9 || gpaOf(s) < minGpa(c) - 0.15 || e.interest < (m.kind === "hs" ? 30 : 40))) {
          e.status = "watch"; e.promise = false; e.deadline = undefined;
          if (!quiet) say(s, e.school + (gpaOf(s) < minGpa(c) - 0.15 ? " pulled its offer over your grades." : " pulled its offer."));
        } else if (e.status !== before) {
          if (e.status === "offer") { setDeadline(s, e); if (!quiet) say(s, e.school + " offered you a scholarship!" + (e.deadline !== undefined ? " They want an answer soon." : "")); }
          else if (e.status === "walkon" && !quiet) say(s, e.school + " offered a walk-on spot.");
        }
      });
    }

    function addSchool(s, prestige, interest, tier) {
      var m = s.market, skip = {};
      m.schools.forEach(function (e) { skip[e.school] = 1; });
      if (s.school) skip[s.school.name] = 1;
      var pool = D.COLLEGES.filter(function (c) { return c.prestige === prestige && (c.tier || "d1") === (tier || "d1") && !skip[c.name]; });
      if (!pool.length) return null;
      return addCollege(s, pick(s, pool), interest);
    }
    function addCollege(s, c, interest) {
      var m = s.market, e = profile(s, c, m.kind);
      var gap = m.score - need(m.kind, c);
      var keen = m.kind === "hs" ? 52 : 47; // transfers have to sell themselves
      if (m.kind === "hs") e.need = chance(s, c.prestige >= 4 ? 0.45 : 0.6); // is the school taking a quarterback this class?
      e.interest = clamp(Math.round(interest === undefined ? keen + gap * 2.6 + gauss(s) * 7 - (m.penalty || 0) + (isHome(s, c) ? 5 : 0) : interest), 8, Math.min(82, ceiling(gap)));
      m.schools.push(e);
      return e;
    }
    /* 0 same state, 1 same region, 2 far away. */
    function distOf(s, c) { var st = api.HS.COLLEGE_ST[c.name]; return s.hs && st ? api.HS.dist(s.hs.st, st) : 1; }
    /* How much a school looks at you, by distance: most recruiting is local. Big programs chase the best players anywhere, and junior colleges recruit nationwide. */
    function locFactor(s, c) {
      var d = distOf(s, c), t = c.tier || "d1", vis = visibility(s);
      if (d === 0) return 1.6;
      if (d === 1) return 1;
      return t === "juco" ? 0.45 : t === "d2" ? 0.12 : 0.12 + clamp((vis - 0.4) * 1.2, 0, 0.75) * (c.prestige >= 3 ? 1 : 0.4);
    }
    /* Where you live and what's on your transcript tilt every school's interest. */
    function placeTerm(s, e) {
      var c = college(e.school), d = distOf(s, c), t = c.tier || "d1", g = gpaOf(s), term = 0;
      if (d === 0) term += 8; else if (d === 1) term += 1;
      else term -= t === "juco" ? 4 : t === "d2" ? 14 : (1 - visibility(s)) * 20;
      if (g >= 3.5 && c.academics >= 4) term += 6;
      if (g < 2.5 && c.academics >= 3) term -= 5;
      if (g < 2.3 && t === "d1") term -= 10;
      return term;
    }
    /* Eligibility: grades decide who can offer at all. */
    function qualifies(s, c) { return gpaOf(s) >= ({ d1: 2.3, d2: 2.2, juco: 1.8 }[c.tier || "d1"]); }
    function isHome(s, c) { var st = s.hs && api.HS.COLLEGE_ST[c.name]; return !!st && st === s.hs.st; }
    function onBoard(s, name) { return !!entry(s, name); }

    function newMarket(s, kind) {
      var m = { kind: kind, step: 0, actions: ACTIONS[kind], visits: VISITS[kind], schools: [], news: [], done: {}, focus: null, verbal: null, penalty: 0,
        filter: "all", browse: false, buzz: 1, reach: REACHES, tried: {}, prios: shuffle(s, Object.keys(PRIOS)).slice(0, 2) };
      if (s.arch === "pocket" && !m.prios.some(function (k) { return k === "scheme"; }) && chance(s, 0.5)) m.prios[1] = "scheme";
      return m;
    }

    /* ---------- what you and your family want ---------- */
    function fitParts(s, e) {
      var c = college(e.school), p = {};
      p.time = clamp(50 + (api.ovr(s) - e.starter.ovr) * 3 + (e.starter.yr >= 3 ? 8 : 0), 0, 100);
      p.prestige = clamp([0, 15, 35, 55, 78, 95][c.prestige] - { d1: 0, d2: 20, juco: 35 }[c.tier || "d1"], 0, 100);
      p.nil = e.status === "walkon" ? 0 : clamp(Math.sqrt(e.nil / 200) * 100, 0, 100);
      p.school = c.academics * 20;
      p.home = isHome(s, c) ? 100 : 35;
      p.scheme = 50 + fit(s.arch, e.scheme) * 40;
      var keys = Object.keys(PRIOS), main = s.market.prios, rest = keys.filter(function (k) { return main.indexOf(k) < 0; });
      var total = (p[main[0]] + p[main[1]]) * 0.35 + rest.reduce(function (n, k) { return n + p[k]; }, 0) / rest.length * 0.3;
      return { total: Math.round(total), parts: p };
    }
    function fitOf(s, e) { return fitParts(s, e).total; }
    function knows(e) { return !!(e.visited || e.known); }

    function openHigh(s) {
      var m = s.market = newMarket(s, "hs");
      var range = START_SCORE[s.stars] || START_SCORE[3];
      m.score = Math.round((range[0] + rnd(s) * (range[1] - range[0])) * 10) / 10;
      m.startStars = s.stars;
      m.gpa = Math.round((2.6 + rnd(s)) * 100) / 100;
      m.season = newSeason();
      m.sched = buildSchedule(s);
      /* Every school that could plausibly want you has heard of you, some more than others. */
      D.COLLEGES.forEach(function (c) {
        var gap = m.score - need("hs", c);
        if (gap < -5 || gap > REACH[c.tier || "d1"]) return;
        if (chance(s, clamp(0.92 - Math.abs(gap - 2) * 0.03, 0.05, 0.95) * Math.min(1.15, exposure(s)) * Math.min(1.4, locFactor(s, c)))) addCollege(s, c);
      });
      /* How many have already offered depends on your rank. */
      var n = OFFER_N[s.stars][0] + Math.floor(rnd(s) * (OFFER_N[s.stars][1] - OFFER_N[s.stars][0] + 1));
      var cands = m.schools.filter(function (e) { var c = college(e.school); return gapFor(s, e) >= -2 && gpaOf(s) >= minGpa(c) && qualifies(s, c) && (e.need || visibility(s) > 0.85) && c.prestige <= s.stars + 1; })
        .map(function (e) { return { e: e, k: worth(college(e.school)) + gauss(s) * 30 + (isHome(s, college(e.school)) ? 12 : 0) }; })
        .sort(function (x, y) { return y.k - x.k; });
      var chosen = {};
      cands.slice(0, n).forEach(function (x) { x.e.status = "offer"; x.e.interest = Math.max(x.e.interest, 66); chosen[x.e.school] = 1; });
      m.schools.forEach(function (e) { if (!chosen[e.school]) e.interest = Math.max(12, Math.min(e.interest, s.stars >= 3 ? 60 : 54) - ri(s, 0, 26)); });
      review(s, true);
      m.schools.forEach(function (e) { if (e.status === "offer") setDeadline(s, e); });
      s.offers = [];
      s.phase = "recruit";
      var k = offers(s).length;
      say(s, "Your senior year starts now. " + (k ? k + " school" + (k > 1 ? "s have" : " has") + " already offered." : "Nobody has offered yet. " + (m.schools.length ? m.schools.length + " school" + (m.schools.length > 1 ? "s are" : " is") + " keeping an eye on you." : "No school is watching you yet.")));
      if (s.hs) say(s, "Home: " + s.hs.name + ", " + s.hs.city + ", " + s.hs.st + ".");
    }
    /* How well known you are: a one star has to chase schools, a five star has them chasing him. */
    function visibility(s) { return clamp((s.market.score - 60) / 35, 0.2, 1); }
    function newSeason() { return { g: 0, w: 0, l: 0, cmp: 0, att: 0, yds: 0, td: 0, int: 0, ratt: 0, ryds: 0, rtd: 0, po: "", honor: "", rounds: 0, done: false }; }

    /* ---------- the senior season ---------- */
    var ROUNDS = ["First Round", "Quarterfinal", "Semifinal", "State Final"];
    function hsOff(s) { return Math.round(48 + (s.hs ? s.hs.p : 3) * 6 + (api.ovr(s) - 55) * 0.3); }
    function hsDef(s) { return Math.round(48 + (s.hs ? s.hs.p : 3) * 6); }
    function buildSchedule(s) {
      var h = s.hs, pool = [], me = h ? h.name : "";
      if (h) {
        api.HS.regions(h.st).forEach(function (r) {
          api.HS.schools(h.st, r).forEach(function (x) { if (x[0] !== me) pool.push({ name: x[0], p: x[2], near: r === h.region }); });
        });
      }
      var near = shuffle(s, pool.filter(function (x) { return x.near; })), far = shuffle(s, pool.filter(function (x) { return !x.near; }));
      var opp = near.concat(far).slice(0, 10);
      while (opp.length < 10) opp.push({ name: "Rival HS " + (opp.length + 1), p: ri(s, 1, 4) });
      var per = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3];
      return opp.map(function (o, i) {
        return { opp: o.name, p: o.p, off: Math.round(48 + o.p * 6 + gauss(s) * 3), def: Math.round(48 + o.p * 6 + gauss(s) * 3), period: per[i], home: i % 2 === 0, played: false };
      });
    }
    function nextGame(m) { return (m.sched || []).filter(function (g) { return !g.played && g.period === m.step; })[0]; }
    function gradeBar(m) { var o = baseOvr(m.startStars); return api.gameGrade({ att: 26, cmp: Math.round(26 * clamp(0.5 + (o - 55) * 0.006, 0.35, 0.85)), yds: Math.round(185 + (o - 55) * 6), td: Math.max(0, Math.round(1.8 + (o - 55) * 0.07)), int: 1, ratt: 0, ryds: 0, rtd: 0, fum: 0 }, true, true); }

    /* A game you don't play: a stat line from your rating, the opponent and how your season is going. */
    function simHsGame(s, g) {
      var m = s.market, o = api.ovr(s);
      if (m.form === undefined) m.form = gauss(s); // some seniors just have a year, good or bad, that carries through every game
      var flow = clamp(1 + m.form * 0.14, 0.65, 1.7), breakout = chance(s, 0.04);
      var adj = clamp(1 + (hsOff(s) - g.def) * 0.012, 0.75, 1.3), mult = (breakout ? 1.7 : 1) * flow * adj;
      var att = ri(s, 20, 32), pct = clamp(0.5 + (o - 55) * 0.006 + gauss(s) * 0.05, 0.35, 0.85);
      var q = { att: att, cmp: Math.round(att * pct), yds: Math.round(clamp(185 + (o - 55) * 6 + gauss(s) * 40, 70, 440) * mult), fum: 0,
        td: Math.max(0, Math.round(clamp((1.8 + (o - 55) * 0.07) * (0.5 + flow * 0.5) * adj + gauss(s) * 0.9, 0, 7) + (breakout ? 2 : 0))),
        int: Math.max(0, Math.round(clamp(0.8 - (o - 55) * 0.02 + gauss(s) * 0.7, 0, 3))), ratt: 0, ryds: 0, rtd: 0 };
      if (s.arch === "dual") { q.ratt = ri(s, 6, 12); q.ryds = Math.round(q.ratt * clamp(4 + gauss(s), 2, 8)); q.rtd = chance(s, 0.4) ? 1 : 0; }
      var my = Math.max(Math.round(20 + (hsOff(s) - g.def) * 0.5 + (q.td - 1.8) * 2.5 + gauss(s) * 6), (q.td + q.rtd) * 7 + (chance(s, 0.5) ? 3 : 0));
      var their = Math.max(0, Math.round(17 + (g.off - hsDef(s)) * 0.5 + (q.int - 0.8) * 2 + gauss(s) * 6));
      if (my === their) { if (chance(s, 0.5)) my += 3; else their += 3; }
      if (breakout) { say(s, "Monster game against " + g.opp + ": " + q.yds + " yards. The clip is everywhere."); m.buzz = Math.min(2.5, (m.buzz || 1) + 0.3); }
      return { q: q, my: my, opp: their };
    }

    /* Book a finished game, played or simulated: record, stats, grade, and what it does to your ranking. */
    function recordGame(s, g, q, my, opp, played) {
      var m = s.market, se = m.season, won = my > opp;
      g.played = true; g.my = my; g.their = opp; g.q = q;
      se.g++; if (won) se.w++; else se.l++;
      var mailFn = function (from, sub, body, kind) { if (api.mail) api.mail(s, from, sub, body, kind); };
      if (g.rival && root.QBRivals) root.QBRivals.result(s, g.opp, my, opp, s.calYear || 0, mailFn);
      /* Winning gets noticed: a streak grows your buzz, a playoff win puts your name in more offices, a loss cools it off. */
      se.streak = won ? (se.streak || 0) + 1 : 0;
      if (won && se.streak >= 3) m.buzz = Math.min(2.5, (m.buzz || 1) + 0.06 * Math.min(4, se.streak - 2));
      if (!won && !m.final) m.buzz = Math.max(0.6, (m.buzz || 1) - 0.04);
      if (won && g.round !== undefined) {
        m.buzz = Math.min(2.5, (m.buzz || 1) + 0.12 * (g.round + 1));
        var looking = discover(s, 1.5 + g.round);
        if (looking) say(s, ROUNDS[g.round] + " win: " + looking + " more school" + (looking > 1 ? "s are" : " is") + " watching you now.");
      }
      ["att", "cmp", "yds", "td", "int", "ratt", "ryds", "rtd"].forEach(function (k) { se[k] += q[k] || 0; });
      if (root.QBAwards) root.QBAwards.hsWatch(s, se, mailFn);
      var grade = api.gameGrade(q, won, true);
      var amt = clamp((grade - gradeBar(m)) * 0.06, -1.1, 1.4) + (won ? 0.12 : -0.12) + ({ 1: -0.02, 2: -0.26, 3: 0, 4: 0.11, 5: -0.09 }[m.startStars] || 0);
      if (g.round !== undefined) amt *= 1.3;
      api.addXP(s, 10 + (won ? 6 : 2) + (played ? 8 : 0));
      say(s, (g.round !== undefined ? ROUNDS[g.round] + ": " : "") + (won ? "W " : "L ") + my + "-" + opp + " vs " + g.opp + (played ? "" : " (simmed)") + ": " + q.cmp + "/" + q.att + ", " + q.yds + " yds, " + q.td + " TD, " + q.int + " INT.");
      shift(s, amt, "", true);
      /* a playoff run extends one round at a time */
      if (g.round !== undefined) {
        if (won && g.round < 3) m.sched.push({ opp: opponentFor(s), p: Math.min(5, ri(s, 3, 5)), off: playoffStrength(s, g.round + 1), def: playoffStrength(s, g.round + 1), period: m.step, home: g.round >= 2 ? false : chance(s, 0.5), played: false, round: g.round + 1 });
        else { se.rounds = g.round + (won ? 1 : 0); se.po = won ? "State champions" : ["Lost in the first round", "Lost in the quarterfinal", "Lost in the semifinal", "Lost in the state final"][g.round]; se.poDone = true; }
      } else if (!se.poDone && !m.sched.some(function (x) { return !x.played && x.round === undefined; }) && !m.sched.some(function (x) { return x.round !== undefined; })) {
        if (se.w >= 5) { say(s, "You made the playoffs at " + se.w + "-" + se.l + "."); m.sched.push({ opp: opponentFor(s), p: ri(s, 2, 4), off: playoffStrength(s, 0), def: playoffStrength(s, 0), period: 3, home: se.w >= 8, played: false, round: 0 }); }
        else { se.po = "Missed the playoffs"; se.poDone = true; say(s, "Missed the playoffs at " + se.w + "-" + se.l + "."); }
      }
    }
    function playoffStrength(s, round) { return Math.round(52 + (s.hs ? s.hs.p : 3) * 5 + round * 2 + gauss(s) * 3); }
    function opponentFor(s) { var h = s.hs; if (!h) return "State Rival"; var r = api.HS.regions(h.st), pool = api.HS.schools(h.st, pick(s, r)).filter(function (x) { return x[0] !== h.name; }); return pick(s, pool.length ? pool : [["State Rival"]])[0]; }

    function simNext(s) {
      var g = nextGame(s.market);
      if (!g) return false;
      var r = simHsGame(s, g);
      recordGame(s, g, r.q, r.my, r.opp, false);
      return true;
    }
    /* Whatever you didn't play this month gets simulated. */
    function highSchoolGames(s, period) {
      var m = s.market, guard = 0;
      while (nextGame(m) && guard++ < 12) simNext(s);
      var se = m.season;
      if (period.playoffs) {
        var bonus = 0;
        if (!se.poDone) { se.po = "Missed the playoffs"; se.poDone = true; }
        var pct = se.w / Math.max(1, se.g), champ = se.po === "State champions";
        if (champ) bonus += 1.6; else if (se.rounds >= 3) bonus += 0.8; else if (se.rounds >= 2) bonus += 0.5; else if (se.rounds >= 1) bonus += 0.2;
        if (pct >= 0.9 && se.g >= 8) bonus += 0.5; else if (pct >= 0.75) bonus += 0.25; else if (pct < 0.4) bonus -= 0.2;
        if (champ || se.rounds >= 3) {
          m.buzz = Math.min(2.5, (m.buzz || 1) + (champ ? 0.6 : 0.3));
          var more = discover(s, champ ? 5 : 3);
          say(s, champ ? "State champions! Your phone will not stop ringing." + (more ? " " + more + " more school" + (more > 1 ? "s" : "") + " reached out." : "") : "A state final run puts you on more boards.");
        }
        var hh = root.QBAwards ? root.QBAwards.hsHonor(se) : { honor: "", bonus: 0 };
        if (hh.honor) { se.honor = hh.honor; bonus += hh.bonus; if (hh.bonus) say(s, "You were named " + se.honor + "."); }
        say(s, se.po + ".");
        say(s, "Senior season: " + se.w + "-" + se.l + ", " + se.cmp + "/" + se.att + ", " + se.yds + " yds, " + se.td + " TD, " + se.int + " INT.");
        se.done = true;
        if (bonus) shift(s, bonus, "With that season", false);
      }
      say(s, "Season so far: " + se.w + "-" + se.l + ", " + se.yds + " yds, " + se.td + " TD. Recruit grade " + m.score.toFixed(1) + ".");
    }
    function playNext(s) {
      var g = nextGame(s.market);
      if (!g || !api.hsMatch) return null;
      (s.market.sched || []).forEach(function (x) { x.live = false; });
      g.live = true;
      return api.hsMatch(s, g, { off: hsOff(s), def: hsDef(s), oppRec: oppRecord(s, g) });
    }
    /* The other school's record going into the game: the same every time you look, from its program level. */
    function oppRecord(s, g) {
      var m = s.market, games = Math.min(10, (m && m.season ? m.season.g : 0)) + (g.round !== undefined ? 0 : 0), w = 0, l = 0;
      if (g.round !== undefined) games = 10 + g.round; // playoff teams have played a full season and more
      var key = (s.hs ? s.hs.name : "") + "|" + g.opp + "|" + (g.round !== undefined ? g.round : ""), h = 2166136261;
      for (var i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
      var pWin = clamp(0.2 + ((g.p || 3) - 1) * 0.15 + (g.round !== undefined ? 0.2 : 0), 0.1, 0.95);
      for (var k = 0; k < games; k++) {
        h ^= k + 1; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 15;
        if (((h >>> 0) % 1000) / 1000 < pWin) w++; else l++;
      }
      return [w, l];
    }
    /* Called by the engine when a real game ends. */
    function hsResult(s, q, my, opp) {
      var m = s.market, g = m && (m.sched || []).filter(function (x) { return x.live; })[0];
      if (!g) return;
      g.live = false; m.news = [];
      recordGame(s, g, q, my, opp, true);
      review(s);
    }
    function exposure(s) {
      var se = s.market && s.market.season, win = se && se.g ? clamp((se.w - se.l) * 0.03, -0.15, 0.3) : 0;
      return 0.8 + (s.hs ? s.hs.p : 3) * 0.1 + win + (se && se.po === "State champions" ? 0.25 : 0);
    }
    /* Elite programs give you a short window before the offer goes to somebody else. */
    function setDeadline(s, e) {
      var c = college(e.school);
      if (s.market.kind === "hs" && (c.tier || "d1") === "d1" && c.prestige >= 4 && !s.market.final) e.deadline = s.market.step + 2;
    }
    /* New schools notice you as your grade, your exposure and your film improve. */
    function discover(s, mult) {
      var m = s.market, found = [];
      D.COLLEGES.forEach(function (c) {
        if (onBoard(s, c.name) || (s.school && s.school.name === c.name)) return;
        var gap = m.score - need("hs", c);
        if (gap < -5 || gap > REACH[c.tier || "d1"]) return;
        var p = clamp(0.2 - Math.abs(gap - 2) * 0.01, 0.02, 0.2) * exposure(s) * locFactor(s, c) * (m.buzz || 1) * (mult || 1);
        if (chance(s, p)) { addCollege(s, c, clamp(Math.round(28 + gap * 1.5 + gauss(s) * 6), 12, 52)); found.push(c.name); }
      });
      if (found.length) say(s, found.length <= 3 ? found.join(", ") + (found.length > 1 ? " sent you a questionnaire." : " sent you a questionnaire.") : found.slice(0, 2).join(", ") + " and " + (found.length - 2) + " more schools reached out to you.");
      return found.length;
    }

    /* What the portal thinks you're worth, and why. */
    function marketValue(s) {
      var last = s.history.filter(function (h) { return h.level === "college"; }).slice(-1)[0];
      var rows = [["Your overall", api.ovr(s)]];
      var play = last ? Math.round(Math.min(last.gs, 12) * 0.4) : 0;
      var form = last && last.grade ? Math.round((last.grade - 64) * 0.22) : -2;
      rows.push(["Starts last season", play], ["Season grade", form]);
      var hardware = Math.min(4, s.awards.length * 2);
      if (hardware) rows.push(["Awards", hardware]);
      var tier = D.TIERS[api.tierOf(s)];
      if (tier.stock) rows.push([tier.name + " level", -Math.round(tier.stock / 2)]);
      if (api.cumGpa(s) < 2.4) rows.push(["Grade concerns", -3]);
      return { total: rows.reduce(function (n, r) { return n + r[1]; }, 0), rows: rows };
    }

    function openPortal(s) {
      var m = s.market = newMarket(s, "portal");
      var value = marketValue(s);
      m.score = value.total; m.why = value.rows;
      m.transfers = s.transfers || 0;
      m.penalty = m.transfers * 8; // schools are wary of a quarterback who keeps moving
      var top = 1, here = college(s.school.name);
      for (var p = 2; p <= 5; p++) if (m.score >= NEED.portal[p] - 2) top = p;
      [1, 0, 0, 0, -1, -1, -2, -2].forEach(function (d) {
        var want = clamp(top + d, 1, 5);
        if (!addSchool(s, want)) addSchool(s, clamp(want - 1, 1, 5));
      });
      /* Division II schools are always an option, and the way back up from junior college. */
      var low = clamp(Math.round((m.score - 50) / 8), 1, 4);
      [low, low - 1, low - 2].slice(0, here.tier === "d1" ? 2 : 3).forEach(function (q) { addSchool(s, clamp(q, 1, 4), undefined, "d2"); });
      m.must = here.tier === "juco" || !!s.flags.campCut;
      var home = here.prestige;
      if (!m.must && (s.starter || m.score >= need("portal", here) + 3)) {
        m.keep = { nil: Math.round((s.school.nil || [0, 4, 15, 45, 140, 380][home] * 0.4) * (s.starter ? 0.35 : 0.2)) + 5, starter: !!s.starter };
      }
      review(s, true);
      s.offers = [];
      s.flags["portal" + s.year] = true;
      s.phase = "portal";
      say(s, "You're in the portal. " + (offers(s).length ? offers(s).length + " offer" + (offers(s).length > 1 ? "s" : "") + " right away." : "No offers yet: go and earn one."));
    }

    /* ---------- actions ---------- */
    /* Cold outreach almost never works. Schools find you, not the other way round. */
    function reachChance(s, c) {
      var gap = s.market.score - need("hs", c), d = distOf(s, c);
      if (gpaOf(s) < minGpa(c) || !qualifies(s, c)) return 0;
      return clamp(0.2 + (visibility(s) - 0.5) * 0.2 + (s.hs ? (s.hs.p - 3) * 0.03 : 0) - Math.max(0, -gap - 2) * 0.04 - (d === 2 ? 0.1 : 0) + (d === 0 ? 0.08 : 0), 0.02, 0.45);
    }
    function chanceWord(p) { return p >= 0.35 ? "Decent" : p >= 0.2 ? "Possible" : p >= 0.1 ? "Long shot" : "Unlikely"; }

    function schoolActions(s, e) {
      var m = s.market, period = PERIODS[m.kind][m.step], list = [];
      function add(id, label, desc, cost, off, extra) {
        var used = m.done[id + e.school];
        var o = btn("mk:" + id, label, { desc: used ? "Done for this " + (m.kind === "hs" ? "month" : "week") : desc });
        o.disabled = !!(used || off || (cost && m.actions < 1) || m.final && cost);
        if (extra) for (var k in extra) o[k] = extra[k];
        list.push(o);
      }
      if (e.status === "gone") return list;
      if (!knows(e)) add("research", "Research the program", "Free: see their QB room, scheme and money", 0);
      if (!m.final) {
        var hs = m.kind === "hs", c = college(e.school), contact = e.interest >= 30 || offered(e);
        if (hs) {
          if (distOf(s, c) <= 1 && e.interest >= 20) add("unofficial", "Unofficial visit", "Drive over for the day. Interest up a little, no official visit used", 1);
          if (contact) add("call", "Return their call", "Keep the relationship warm", 1);
          else add("coach", "Ask your coach to call them", "Your high school coach vouches for you. It helps, but rarely moves the needle", 1);
          if (!offered(e) && !e.filmed) add("film", "Send updated film", "A small bump, if you've looked good lately", 1);
          if (period.camp) add("camp", "Attend their camp", contact ? "They know you. Show out for a big jump, or flop" : "Uninvited, so a smaller audience. Still your best way to get seen", 1);
          var invited = offered(e) || e.interest >= 50;
          add("visit", "Official visit", e.visited ? "Already visited" : !invited ? "Invitation only. They haven't invited you" : m.visits ? "Big interest boost, see the QB room (" + m.visits + " left)" : "No visits left", 1, e.visited || !invited || !m.visits);
        } else {
          add("call", "Call the coach", "Interest up a little", 1);
          if (!offered(e)) add("film", "Send your film", "Interest up a little, more if you're good enough", 1);
          add("visit", "Campus visit", e.visited ? "Already visited" : m.visits ? "Big interest boost, see the QB room (" + m.visits + " left)" : "No visits left", 1, e.visited || !m.visits);
        }
        if (m.kind === "portal" && e.status === "offer") {
          if (!e.asked.nil) add("nil", "Ask for more NIL money", "They might pay, or walk away", 1);
          if (!e.asked.job && !e.promise) add("job", "Ask for the starting job", "A promise means a head start with the coach", 1);
        }
      }
      if (offered(e)) {
        if (m.kind === "portal") add("sign", "Transfer here", "Ends your time in the portal", 0, false, { confirm: "Transfer to " + e.school + "?" });
        else {
          if (!m.verbal) add("verbal", "Give a verbal commitment", "Locks your spot and earns loyalty; others cool off", 0);
          if (period.early) add("sign", "Sign now (early)", "Enroll early: extra XP and coach trust", 0, false, { confirm: "Sign with " + e.school + "? This is final." });
        }
      }
      if (m.verbal === e.school) add("decommit", "Decommit", "Costs character, and this school is gone", 0, false, { confirm: "Back out of your commitment to " + e.school + "?" });
      return list;
    }

    function personalActions(s) {
      var m = s.market, list = [];
      if (m.final) return list;
      list.push(btn("mk:browse", m.kind === "hs" ? "Send film to a school" : "Find more schools",
        { desc: m.kind === "hs" ? "Free, but only " + (m.reach === undefined ? REACHES : m.reach) + " a month, and cold outreach rarely works" : "Free: put any school on your board, there is no limit" }));
      if (m.kind !== "hs") return list;
      function add(id, label, desc) {
        var used = m.done[id];
        var o = btn("mk:" + id, label, { desc: used ? "Done for this month" : desc });
        o.disabled = !!used || m.actions < 1;
        list.push(o);
      }
      if (PERIODS.hs[m.step].camp) add("showcase", "National showcase", "Your recruiting rank can jump, or slide");
      add("train", "Train", "XP toward your ratings");
      add("study", "Study", "Raises your high school GPA");
      add("media", "Post highlights", "More fans, more schools find you");
      add("family", "Family meeting", "Talk through what matters. A few schools' fit becomes clear");
      return list;
    }

    function offerFrom(s, e) {
      return { school: e.school, walkOn: e.status === "walkon", off: e.off, def: e.def, starter: e.starter,
        scheme: e.scheme, coach: e.coach, nil: e.status === "walkon" ? 0 : e.nil, promise: !!e.promise,
        visited: e.visited, loyal: s.market.verbal === e.school, match: fitOf(s, e), home: isHome(s, college(e.school)) };
    }

    /* Saves from before the senior-year rework have no priorities or season yet. */
    function repair(s) {
      var m = s.market;
      if (!m) return;
      if (!m.prios) m.prios = shuffle(s, Object.keys(PRIOS)).slice(0, 2);
      if (!m.filter) m.filter = "all";
      if (m.buzz === undefined) m.buzz = 1;
      if (m.kind === "hs" && !m.sched) { m.sched = buildSchedule(s); m.season = newSeason(); }
      if (m.kind === "hs" && !m.season) m.season = { g: 0, w: 0, l: 0, cmp: 0, att: 0, yds: 0, td: 0, int: 0, po: "", honor: "" };
    }

    function perform(s, id, name) {
      repair(s);
      var m = s.market;
      if (!m || (s.phase !== "recruit" && s.phase !== "portal")) return;
      if (id === "open") { if (entry(s, name)) m.focus = name; return; }
      if (id === "back") { m.focus = null; return; }
      if (id === "end") { if (!m.final) endPeriod(s); return; }
      if (id === "skip") { if (m.kind === "hs") skip(s); return; }
      if (id === "stay") { if (m.kind === "portal" && !m.must) stay(s); return; }
      if (id === "hssim") { if (m.kind === "hs" && nextGame(m)) { m.news = []; simNext(s); review(s); } return; }
      if (id === "hsplay") { return m.kind === "hs" ? playNext(s) : undefined; }
      if (id === "browse") { m.browse = true; m.focus = null; return; }
      if (id === "closebrowse") { m.browse = false; return; }
      if (id === "filter") { m.filter = name || "all"; return; }
      if (id === "reach") {
        var rc = D.COLLEGES.filter(function (x) { return x.name === name; })[0];
        m.tried = m.tried || {};
        if (rc && !onBoard(s, name) && !m.tried[name] && (m.reach === undefined ? REACHES : m.reach) > 0 && m.kind === "hs") {
          m.reach = (m.reach === undefined ? REACHES : m.reach) - 1; m.tried[name] = 1; m.news = [];
          if (chance(s, reachChance(s, rc))) {
            addCollege(s, rc, ri(s, 22, 38));
            say(s, name + " got your film and will keep an eye on you. That's all it is for now.");
          } else say(s, "No reply from " + name + ".");
        }
        return;
      }
      if (id === "add") {
        var c = D.COLLEGES.filter(function (x) { return x.name === name; })[0];
        if (c && !onBoard(s, name)) {
          var g = m.score - need(m.kind, c);
          var ne = addCollege(s, c, clamp(Math.round(24 + g * 1.2), 8, 40));
          m.news = []; say(s, "You reached out to " + name + ". They've got your name now.");
          m.focus = name; m.browse = false;
          if (ne) review(s);
        }
        return;
      }

      var e = m.focus && entry(s, m.focus);
      var list = e ? schoolActions(s, e) : personalActions(s);
      var action = list.filter(function (a) { return a.id === "mk:" + id; })[0];
      if (!action || action.disabled) return;
      m.news = [];
      if (!e) {
        m.done[id] = 1; m.actions--;
        if (id === "train") { var got = api.addXP(s, 24); say(s, got ? "Good work in the weight room and on the field. +" + got + " XP." : "Good work, but you're at your ceiling for now."); }
        if (id === "study") { m.gpa = Math.min(4, Math.round((m.gpa + 0.2) * 100) / 100); say(s, "GPA is now " + m.gpa.toFixed(2) + "."); }
        if (id === "media") { s.pop = clamp(s.pop + 5, 0, 100); m.buzz = Math.min(2.5, (m.buzz || 1) + 0.3); m.schools.forEach(function (x) { if (x.status !== "gone") bump(s, x, 2); }); say(s, "Your highlights are getting around."); discover(s, 1.5); }
        if (id === "family") {
          m.schools.filter(function (x) { return x.status !== "gone" && !knows(x); }).sort(function (a, z) { return z.interest - a.interest; }).slice(0, 3).forEach(function (x) { x.known = true; });
          say(s, "Your family says what matters most: " + PRIOS[m.prios[0]].toLowerCase() + " and " + PRIOS[m.prios[1]].toLowerCase() + ". Your top schools are now easier to judge.");
        }
        if (id === "showcase") shift(s, clamp(gauss(s) * 1.6 + 0.5 + (api.ovr(s) - baseOvr(m.startStars)) * 0.12, -2.5, 3.5), "At the showcase");
        review(s);
        return;
      }
      if (id === "sign") return sign(s, e);
      if (id === "verbal") {
        m.verbal = e.school; e.interest = Math.max(e.interest, 85);
        say(s, "You're verbally committed to " + e.school + ".");
        return;
      }
      if (id === "decommit") {
        m.verbal = null; e.status = "gone"; s.char = clamp(s.char - 6, 0, 100);
        say(s, "You decommitted from " + e.school + ". They've moved on.");
        return;
      }
      if (id === "research") {
        m.done[id + e.school] = 1; e.known = true;
        say(s, "You dug into " + e.school + ": their quarterback room, scheme and money are on the page now.");
        return;
      }
      m.done[id + e.school] = 1; m.actions--;
      var hsm = m.kind === "hs";
      if (id === "unofficial") { e.known = true; bump(s, e, ri(s, 3, 6)); say(s, "You spent a day at " + e.school + " without using an official visit."); }
      if (id === "call") { var up = hsm ? ri(s, 2, 5) : ri(s, 4, 8); bump(s, e, up); say(s, "Good talk with the " + e.school + " coaches."); }
      if (id === "coach") {
        var vouch = clamp(0.2 + (s.hs ? s.hs.p : 3) * 0.06 + (visibility(s) - 0.5) * 0.2, 0.05, 0.6);
        if (chance(s, vouch)) { bump(s, e, ri(s, 6, 12)); say(s, "Your coach got through to " + e.school + ". They'll take a closer look at your film."); }
        else say(s, "Your coach left a message at " + e.school + ". No word back.");
      }
      if (id === "film") {
        e.filmed = true;
        if (hsm) { bump(s, e, ri(s, 1, 4) + (gapFor(s, e) > 0 ? 2 : 0)); say(s, e.school + " watched your latest film."); }
        else { bump(s, e, ri(s, 2, 7) + (gapFor(s, e) > 0 ? 3 : 0)); say(s, e.school + " has your film."); }
      }
      if (id === "camp") {
        var show = Math.round(clamp(gapFor(s, e) * 1.4 + gauss(s) * 9 + 8, -10, 22));
        if (hsm && e.interest < 30 && show > 0) show = Math.round(show * 0.7) + 3; // an open camp: smaller audience, still the best way to be seen
        bump(s, e, show);
        say(s, show >= 12 ? "You lit up the " + e.school + " camp." : show >= 2 ? "A solid day at the " + e.school + " camp." : "Rough day at the " + e.school + " camp.");
      }
      if (id === "visit") {
        m.visits--; e.visited = true;
        var ev = pick(s, VISIT_EVENTS);
        bump(s, e, ri(s, 9, 15) + ev[1]);
        say(s, "Visit to " + e.school + ": " + ev[0] + " You saw the quarterback room.");
      }
      if (id === "nil") {
        e.asked.nil = true;
        if (chance(s, clamp(0.55 + gapFor(s, e) * 0.05, 0.1, 0.9))) { e.nil = Math.round(e.nil * 1.35) + 5; say(s, e.school + " raised the NIL offer to " + api.money(e.nil) + "."); }
        else if (chance(s, 0.35)) { e.status = "gone"; say(s, e.school + " didn't like that and walked away."); }
        else say(s, e.school + " says the offer stands as it is.");
      }
      if (id === "job") {
        e.asked.job = true;
        if (chance(s, clamp(0.35 + (m.score - e.starter.ovr) * 0.06, 0.05, 0.95))) { e.promise = true; say(s, e.school + " promised you the first shot at QB1."); }
        else { bump(s, e, -8); say(s, e.school + " won't promise anyone the job."); }
      }
      review(s);
    }

    function baseOvr(starCount) { return D.RECRUIT.filter(function (r) { return r.stars === starCount; })[0].base; }

    /* Your recruiting grade moves; a new star brings bigger schools calling. */
    function shift(s, amount, when, quiet) {
      var m = s.market, before = s.stars;
      m.score = Math.round(clamp(m.score + amount, 60, 99.9) * 10) / 10;
      s.stars = starsFor(m.score);
      if (!quiet) say(s, when + " your grade went " + (amount >= 0.05 ? "up" : amount <= -0.05 ? "down" : "nowhere") + ": " + m.score.toFixed(1) + ".");
      if (s.stars > before) {
        say(s, "You're now a " + s.stars + " star recruit!");
        var n = discover(s, 3);
        m.schools.forEach(function (e) { if (e.status === "watch") bump(s, e, 4); });
        if (!n) say(s, "More coaches are paying attention.");
      } else if (s.stars < before) say(s, "You dropped to " + s.stars + " stars.");
    }

    function endPeriod(s) {
      var m = s.market, period = PERIODS[m.kind][m.step];
      m.news = [];
      if (period.games) highSchoolGames(s, period);
      m.schools.forEach(function (e) {
        if (e.status === "gone") return;
        if (m.verbal === e.school) { bump(s, e, 2); return; }
        var contacted = ["call", "film", "camp", "visit"].some(function (a) { return m.done[a + e.school]; });
        var drift = clamp(gapFor(s, e) * 0.7, -5, 4) + gauss(s) * 2.5 - (contacted ? 0 : 2) - (m.verbal ? 7 : 0) + (fitOf(s, e) - 55) * 0.05;
        if (m.kind === "hs") {
          /* a school keeps chasing players around its own level, and loses interest in ones far above or below it */
          var g = gapFor(s, e), target = 82 - (g < 2 ? (2 - g) * 2.4 : (g - 2) * 1.0) - (1 - visibility(s)) * 36 + placeTerm(s, e) + (fitOf(s, e) - 55) * 0.15 + (contacted ? 3 : 0);
          drift = clamp((target - e.interest) * 0.4, -8, 8) + gauss(s) * 2 - (m.verbal ? 7 : 0);
        }
        bump(s, e, Math.round(drift));
      });
      /* Other quarterbacks take spots while you wait. */
      shuffle(s, offers(s)).forEach(function (e) {
        if (m.verbal === e.school || offers(s).length < 2) return;
        var p = Math.min(5, college(e.school).prestige + ({ d1: 1, d2: 0, juco: -1 }[college(e.school).tier || "d1"]));
        var risk = (m.kind === "hs" ? 0.03 : 0.07) + Math.max(0, p - 2) * 0.045;
        if (m.kind === "hs") risk *= clamp((6 - s.stars) * 0.25, 0.25, 1); // a highly rated quarterback is the one they are all chasing
        if (m.kind === "hs" && m.step === 0) risk = 0;
        if (chance(s, risk * (e.interest >= 80 ? 0.4 : 1))) { e.status = "gone"; say(s, e.school + " took another quarterback."); }
      });
      if (m.kind === "hs") {
        m.gpa = Math.max(1.5, Math.round((m.gpa - 0.06) * 100) / 100);
        /* the best programs sweeten offers to win a quarterback, and want an answer */
        var bids = 0;
        offers(s).forEach(function (e) {
          if (bids < 2 && e.status === "offer" && e.interest >= 75 && m.verbal !== e.school && chance(s, 0.2)) {
            e.nil = Math.round(e.nil * 1.12) + 3; bids++; say(s, e.school + " sweetened its NIL offer to " + api.money(e.nil) + ".");
          }
        });
      }
      m.step++;
      if (m.kind === "hs") {
        m.buzz = 1 + ((m.buzz || 1) - 1) * 0.6;
        offers(s).forEach(function (e) {
          if (e.deadline === undefined || m.verbal === e.school || e.deadline > m.step) return;
          if (chance(s, (e.interest >= 80 ? 0.2 : 0.35) * clamp((6 - s.stars) * 0.3, 0.3, 1))) { e.status = "gone"; e.deadline = undefined; say(s, e.school + " pulled its offer after you didn't commit."); }
          else { e.deadline = m.step + 1; say(s, e.school + " is losing patience. Last call."); }
        });
        if (m.step < PERIODS.hs.length) discover(s, 1);
      }
      m.actions = ACTIONS[m.kind]; m.done = {}; m.focus = null; m.reach = REACHES; m.tried = {};
      review(s);
      if (m.step >= PERIODS[m.kind].length) {
        if (m.kind === "hs") signingDay(s);
        else {
          m.step = PERIODS.portal.length - 1; m.final = true; m.actions = 0;
          if (m.must && !offers(s).length) { // somebody always takes a junior college quarterback
            var lastChance = m.schools.filter(function (e) { return e.status !== "gone"; }).sort(function (a, b) { return worth(college(a.school)) - worth(college(b.school)); })[0] || addSchool(s, 1, 50, "d2");
            lastChance.status = "walkon";
          }
          say(s, offers(s).length ? (m.must ? "The window is closing. Pick your new school." : "The window is closing. Pick an offer or go back.") : "The window closed with no offers.");
        }
      }
    }

    function signingDay(s) {
      var m = s.market;
      var list = offers(s).sort(function (a, b) { return (m.verbal === b.school ? 1 : 0) - (m.verbal === a.school ? 1 : 0) || worth(college(b.school)) - worth(college(a.school)); })
        .map(function (e) { return offerFrom(s, e); });
      if (!list.length) {
        var last = m.schools.filter(function (x) { return x.status !== "gone"; }).sort(function (a, b) { return worth(college(a.school)) - worth(college(b.school)); })[0];
        if (!last) { // nobody was watching: a small school close to home takes a walk-on
          var pool = D.COLLEGES.filter(function (c) { return (c.tier || "d1") !== "d1"; }).sort(function (a, b) { return distOf(s, a) - distOf(s, b) || worth(a) - worth(b); });
          last = addCollege(s, pool[0], 50);
        }
        last.status = "walkon";
        list = [offerFrom(s, last)];
      }
      list.forEach(function (o) { o.gpa = m.gpa; });
      if (s.hs) s.hs.season = m.season;
      s.offers = list;
      s.market = null;
      s.phase = "commit";
    }

    function sign(s, e) {
      var m = s.market, offer = offerFrom(s, e);
      if (m.kind === "hs") {
        offer.early = true; offer.gpa = m.gpa;
        if (s.hs) s.hs.season = m.season;
        s.market = null;
        api.enroll(s, offer);
      } else {
        s.market = null;
        if (!m.must) s.transfers = (s.transfers || 0) + 1; // moving up from junior college is expected
        api.transfer(s, offer);
      }
    }

    function stay(s) {
      var m = s.market, text;
      if (m.keep) {
        s.money += m.keep.nil; s.trust = clamp(s.trust + 5, 0, 100);
        text = "You're staying. " + s.school.name + " thanked you with " + api.money(m.keep.nil) + " in NIL money, and the coach noticed.";
      } else {
        s.trust = clamp(s.trust - 8, 0, 100);
        text = "You're back at " + s.school.name + ". The coach hasn't forgotten that you looked around.";
      }
      s.market = null; s.offers = []; s.phase = "offseason";
      s.queue.push({ k: "msg", title: "Staying Put", blocks: [{ t: "text", text: text }] });
    }

    /* Hands-off recruiting: sensible choices every month until signing day. */
    function skip(s) {
      var guard = 0;
      while (s.market && s.phase === "recruit" && guard++ < 12) {
        var m = s.market;
        m.focus = null;
        if (m.gpa < 3) perform(s, "study");
        perform(s, "train");
        s.market.schools.filter(function (e) { return e.status !== "gone"; })
          .sort(function (a, b) { return worth(college(b.school)) + b.interest - worth(college(a.school)) - a.interest; })
          .forEach(function (e) {
            if (!s.market || s.market.actions < 1 || gapFor(s, e) < -4) return;
            m.focus = e.school;
            perform(s, e.visited || !m.visits || e.interest < 45 ? "call" : "visit");
          });
        endPeriod(s);
      }
    }

    /* ---------- screens ---------- */
    function interestWord(v) { return v >= 80 ? "Pursuing" : v >= 65 ? "Interested" : v >= 50 ? "Calling" : v >= 30 ? "Letters" : "Radar"; }
    function statusWord(s, e) {
      if (s.market.verbal === e.school) return "COMMITTED";
      return { offer: "OFFER", walkon: "WALK-ON", gone: "Closed", watch: interestWord(e.interest) }[e.status];
    }

    function schoolView(s, v, e) {
      var m = s.market, c = college(e.school), b = v.blocks, f = fit(s.arch, e.scheme);
      var known = knows(e), fp = known ? fitParts(s, e) : null;
      v.title = c.name;
      if (m.news.length) b.push({ t: "text", text: m.news[m.news.length - 1] + (m.news.length > 1 ? " (" + (m.news.length - 1) + " more in your Inbox)" : ""), tone: "dim" });
      b.push({ t: "bars", rows: [["Interest in you", Math.round(e.interest), 100, statusWord(s, e), offered(e) ? "good" : e.status === "gone" ? "bad" : ""]] });
      var rows = [["Level", tierOf(c).name], ["Prestige", api.stars(c.prestige)], ["Conference", c.conf + (api.HS.COLLEGE_ST[c.name] ? ", " + api.HS.COLLEGE_ST[c.name] + (isHome(s, c) ? " (your home state)" : "") : "")],
        ["Scheme", e.scheme + " (" + fitText(f) + ")"], ["Offense / Defense", e.off + " / " + e.def],
        ["Academics", "Needs " + minGpa(c).toFixed(1) + " GPA (yours " + gpaOf(s).toFixed(2) + ")"],
        ["QB1", known ? e.starter.name + ", " + e.starter.ovr + " OVR " + api.yearName(e.starter.yr) : "Visit to find out"],
        ["QB coach", known ? e.coach + " of 5" : "Visit to find out"],
        ["NIL a year", e.status === "walkon" ? "None for walk-ons" : offered(e) || known ? api.money(e.nil) : "Unknown"]];
      if (e.promise) rows.push(["Promise", "First shot at the starting job"]);
      if (fp) rows.push(["Fit with what you want", fp.total + " of 100"]);
      if (fp) m.prios.forEach(function (k) { rows.push(["  " + PRIOS[k], Math.round(fp.parts[k]) + ""]); });
      if (e.deadline !== undefined && offered(e) && m.verbal !== e.school) {
        var last = PERIODS.hs[Math.min(PERIODS.hs.length - 1, Math.max(0, e.deadline - 1))];
        rows.push(["Offer expires", "After " + last.name]);
      }
      b.push({ t: "kv", rows: rows });
      var list = schoolActions(s, e);
      if (list.length) {
        b.push({ t: "heading", text: m.final ? "Decision time" : "Actions left: " + m.actions });
        b.push({ t: "choices", items: list });
      } else b.push({ t: "text", text: "Their quarterback spot is closed to you." });
      v.actions.push(btn("mk:back", "Back to the board", { primary: true }));
    }

    function browseView(s, v) {
      var m = s.market, b = v.blocks;
      var hsb = m.kind === "hs";
      v.title = hsb ? "Send film" : "Find more schools";
      if (m.news.length) b.push({ t: "text", text: m.news[m.news.length - 1] + (m.news.length > 1 ? " (" + (m.news.length - 1) + " more in your Inbox)" : ""), tone: "dim" });
      var rest = D.COLLEGES.filter(function (c) { return !onBoard(s, c.name) && !(s.school && s.school.name === c.name); })
        .sort(function (a, z) { return hsb ? reachChance(s, z) - reachChance(s, a) || distOf(s, a) - distOf(s, z) || worth(a) - worth(z) : worth(z) - worth(a); });
      if (hsb) {
        var left = m.reach === undefined ? REACHES : m.reach;
        b.push({ t: "text", text: "Real recruiting runs the other way: schools find you. You can still email film to a few programs a month. Most won't answer, and a reply only means they've heard of you, not that they want you. Close to home and a strong year help most. Film sends left this month: " + left + "." });
        if (rest.length) b.push({ t: "table", head: ["School", "Lvl", "State", "Chance"],
          rows: rest.map(function (c) { return [c.name + (m.tried && m.tried[c.name] ? " (sent)" : ""), level(c), api.HS.COLLEGE_ST[c.name] || "", chanceWord(reachChance(s, c))]; }),
          act: rest.map(function (c) { return "mk:reach:" + c.name; }) });
      } else {
        function pw(c) { var g = m.score - need(m.kind, c); return g >= 8 ? "Strong" : g >= -2 ? "Match" : g >= -8 ? "Reach" : "Long shot"; }
        b.push({ t: "text", text: "Any school can scout you. Reach out and they'll look at your film. " + rest.length + " schools aren't watching yet." });
        if (rest.length) b.push({ t: "table", head: ["School", "Lvl", "State", "Chance"],
          rows: rest.map(function (c) { return [c.name, level(c), api.HS.COLLEGE_ST[c.name] || "", pw(c)]; }),
          act: rest.map(function (c) { return "mk:add:" + c.name; }) });
      }
      v.actions.push(btn("mk:closebrowse", "Back to the board", { primary: true }));
      return v;
    }

    function view(s, v) {
      repair(s);
      var m = s.market, hs = m.kind === "hs", period = PERIODS[m.kind][m.step], b = v.blocks;
      var e = m.focus && entry(s, m.focus);
      if (e) return schoolView(s, v, e);
      if (m.browse) return browseView(s, v);
      v.title = hs ? period.name + ": " + period.title : "Transfer Portal: " + period.title;
      if (hs && period.games) {
        var gl = (m.sched || []).filter(function (g) { return g.period === m.step; }), ng = nextGame(m);
        if (ng) {
          b.push({ t: "big", text: "Game " + (m.season.g + 1) + (ng.round !== undefined ? " | " + ROUNDS[ng.round] : ""), tone: "gold" });
          b.push({ t: "text", text: (ng.home ? "Home vs " : "Away at ") + ng.opp + ". Play it yourself: your passing, running and mistakes decide your grade, your stars and who calls." });
          b.push({ t: "choices", items: [btn("mk:hsplay", "PLAY THE GAME", { desc: "Real football. This is what scouts see." })] });
        }
      }
      if (m.news.length) b.push({ t: "text", text: m.news[m.news.length - 1] + (m.news.length > 1 ? " (" + (m.news.length - 1) + " more in your Inbox)" : ""), tone: "dim" });
      if (hs && !period.games && m.step < 5 && !(m.season && m.season.g)) b.push({ t: "text", text: "Your senior season kicks off in the fall. Every game you play yourself counts toward your recruit grade, so the stars can rise or fall." });
      if (hs && period.games) {
        var gl = (m.sched || []).filter(function (g) { return g.period === m.step; }), ng = nextGame(m);
        b.push({ t: "heading", text: "Friday nights" });
        b.push({ t: "table", head: ["Game", "Result"], rows: gl.map(function (g) {
          return [(g.round !== undefined ? ROUNDS[g.round] + ": " : "") + (g.home ? "vs " : "at ") + g.opp, g.played ? (g.my > g.their ? "W " : "L ") + g.my + "-" + g.their : "-"];
        }) });
        if (ng) b.push({ t: "choices", items: [btn("mk:hssim", "Sim this game instead", { desc: "Quick result from your rating. Less swing in your stars." })] });
        else b.push({ t: "text", text: gl.length ? "That's every game this month." : "No games this month." });
      }
      if (hs) {
        var se = m.season, hsr = s.hs;
        var rows = [["Recruit grade", m.score.toFixed(1) + " (" + s.stars + " star)"]];
        if (hsr) rows.push(["Quarterback rank", "#" + api.HS.natRank(m.score) + " nationally, #" + api.HS.stateRank(m.score, hsr.st) + " in " + hsr.state],
          ["High school", hsr.name + ", " + hsr.city + " (" + hsr.region + ")"]);
        if (se && se.g) rows.push(["Senior season", se.w + "-" + se.l + ", " + se.yds + " yds, " + se.td + " TD, " + se.int + " INT" + (se.po ? " | " + se.po : "")]);
        rows.push(["What you want", m.prios.map(function (k) { return PRIOS[k]; }).join(" and ")],
          ["High school GPA", m.gpa.toFixed(2)], ["Offers", String(offers(s).length) + " of " + m.schools.filter(function (x) { return x.status !== "gone"; }).length + " schools"],
          ["Visits left", String(m.visits)], ["Actions this month", String(m.actions)], ["Commitment", m.verbal || "Open"]);
        b.push({ t: "kv", rows: rows });
        if (period.early) b.push({ t: "text", text: "Early signing is open: pick a school with an offer to sign now, or wait for February." });
      } else {
        b.push({ t: "kv", rows: m.why.map(function (r, i) { return [r[0], (i && r[1] > 0 ? "+" : "") + r[1]]; })
          .concat([["Market value", String(m.score)], [period.name + " of 3, actions", String(m.actions)], ["Visits left", String(m.visits)]]) });
        if (m.transfers) b.push({ t: "text", text: "You've transferred before, so schools are warier." });
        if (m.must) b.push({ t: "text", text: s.flags.campCut ? "You were cut at camp. Find a team that wants a quarterback." : "Junior college lasts two years. Find a four year school." });
        else b.push({ t: "text", text: m.keep
          ? s.school.name + " wants you back: " + api.money(m.keep.nil) + " in NIL money if you stay."
          : s.school.name + " isn't fighting to keep you. Coming back will cost coach trust." });
      }
      var live = m.schools.filter(function (x) { return x.status !== "gone"; });
      var FILTERS = [["all", "All", live.length], ["offers", "Offers", live.filter(offered).length],
        ["d1", "Division I", live.filter(function (x) { return (college(x.school).tier || "d1") === "d1"; }).length],
        ["lower", "D2 and JUCO", live.filter(function (x) { return (college(x.school).tier || "d1") !== "d1"; }).length],
        ["home", "In-state", live.filter(function (x) { return isHome(s, college(x.school)); }).length]];
      var flt = m.filter || "all";
      b.push({ t: "heading", text: "Your board - tap a school" });
      b.push({ t: "options", items: FILTERS.map(function (f) { return { id: "mk:filter:" + f[0], label: f[1] + " " + f[2], on: flt === f[0] }; }) });
      var board = m.schools.filter(function (x) {
        var c = college(x.school), t = c.tier || "d1";
        return flt === "all" ? true : flt === "offers" ? offered(x) : flt === "d1" ? t === "d1" && x.status !== "gone" : flt === "lower" ? t !== "d1" && x.status !== "gone" : isHome(s, c) && x.status !== "gone";
      }).sort(function (a, z) {
        function rank(x) { return m.verbal === x.school ? 3 : offered(x) ? 2 : x.status === "gone" ? 0 : 1; }
        return rank(z) - rank(a) || worth(college(z.school)) * (offered(z) ? 1 : 0) - worth(college(a.school)) * (offered(a) ? 1 : 0) || z.interest - a.interest;
      });
      if (!board.length) b.push({ t: "text", text: flt === "offers" ? "No offers yet. Camps, film and a big season will change that." : "Nothing here." });
      else b.push({ t: "table", head: ["School", "Lvl", "Int", "Fit", "Status"],
        rows: board.map(function (x) { return [x.school + (isHome(s, college(x.school)) ? " *" : ""), level(college(x.school)), x.status === "gone" ? "-" : String(Math.round(x.interest)), knows(x) && x.status !== "gone" ? String(fitOf(s, x)) : "?", statusWord(s, x)]; }),
        act: board.map(function (x) { return "mk:open:" + x.school; }) });
      if (hs || m.kind === "portal") b.push({ t: "text", text: "* is in your home state. Fit shows once you've researched or visited a school." });
      var mine = personalActions(s);
      if (mine.length) { b.push({ t: "heading", text: "Work on yourself" }); b.push({ t: "choices", items: mine }); }
      if (hs) {
        v.actions.push(btn("mk:end", m.step === PERIODS.hs.length - 1 ? "Go to Signing Day" : (period.games && nextGame(m) ? "Sim every remaining game in " : "End ") + period.name, { primary: !(period.games && nextGame(m)) }));
        v.actions.push(btn("mk:skip", "Skip to Signing Day", { confirm: "Let your coach handle the rest of recruiting?" }));
      } else {
        if (!m.final) v.actions.push(btn("mk:end", "End " + period.name, { primary: true }));
        if (!m.must) v.actions.push(btn("mk:stay", "Stay at " + s.school.name, { primary: !!m.final }));
      }
      return v;
    }

    /* Extra lines for an offer card on signing day. */
    function offerLines(s, o) {
      if (!o.scheme) return [];
      var lines = ["Scheme: " + o.scheme + " (" + fitText(fit(s.arch, o.scheme)) + ")",
        o.visited ? "QB coach " + o.coach + " of 5" : "QB coach: never visited",
        o.walkOn ? "No NIL money" : "NIL " + api.money(o.nil) + " a year"];
      if (o.match !== undefined) lines.push("Fit with what you want: " + o.match + " of 100");
      if (o.home) lines.push("In your home state");
      if (o.loyal) lines.unshift("You committed here");
      return lines;
    }

    return { hsResult: hsResult, openHigh: openHigh, openPortal: openPortal, perform: perform, view: view, offerLines: offerLines,
      fit: fit, scheme: scheme, marketValue: marketValue };
  }

  root.QBRecruit = QBRecruit;
  if (typeof module !== "undefined" && module.exports) module.exports = QBRecruit;
})(typeof window !== "undefined" ? window : globalThis);

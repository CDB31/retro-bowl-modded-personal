/* QB Career: game rules. No DOM and no game-engine calls, so it also runs in Node.
   view(state, tab) describes a screen; act(state, actionId, payload) changes the state. */
(function (root) {
  "use strict";
  var D = root.QBData || (typeof require === "function" ? require("./data.js") : null);
  var L = root.QBLeague || (typeof require === "function" ? require("./league.js") : null);
  var Market = root.QBRecruit || (typeof require === "function" ? require("./recruit.js") : null);
  var HS = root.QBHighSchools || (typeof require === "function" ? require("./hs.js") : null);
  var Lv = root.QBLevels || (typeof require === "function" ? require("../playbook/levels.js") : null);
  var Inbox = root.QBInbox || (typeof require === "function" ? require("./inbox.js") : null);
  var Rec = root.QBRecords || (typeof require === "function" ? require("./records.js") : null);
  var Life = root.QBLife || (typeof require === "function" ? require("./life.js") : null);
  var X = root.QBX || (typeof require === "function" ? require("./xt.js") : null);
  var Staff = root.QBStaff || (typeof require === "function" ? require("./staff.js") : null);
  var Rivals = root.QBRivals || (typeof require === "function" ? require("./rivals.js") : null);
  var Awards = root.QBAwards || (typeof require === "function" ? require("./awards.js") : null);
  var Injury = root.QBInjury || (typeof require === "function" ? require("./injury.js") : null);
  var OffField = root.QBOffField || (typeof require === "function" ? require("./offfield.js") : null);
  var Story = root.QBStory || (typeof require === "function" ? require("./story.js") : null);
  var HL = root.QBHighlights || (typeof require === "function" ? require("./highlights.js") : null);
  var Share = root.QBShare || (typeof require === "function" ? require("./share.js") : null);

  var ATTRS = ["skill", "str", "spd", "sta", "pow", "iq"];
  var ATTR_NAMES = { skill: "Accuracy", str: "Arm Strength", spd: "Speed", sta: "Stamina", pow: "Strength", iq: "Football IQ" };
  /* Pips per attribute, and how much each one counts toward the overall. */
  var CAP = { skill: 10, str: 10, spd: 7, sta: 10, pow: 10, iq: 10 };
  var WEIGHT = { skill: 0.28, str: 0.22, iq: 0.18, spd: 0.12, sta: 0.1, pow: 0.1 };
  /* College programs stop short of the top level of every attribute. */
  var COLLEGE_CAP = { skill: 9, str: 9, spd: 6, sta: 9, pow: 9, iq: 9 };
  var YEAR_NAMES = ["", "Freshman", "Sophomore", "Junior", "Senior"];
  var SLOTS = 5; // one session for each practice day
  var DIFFICULTY = ["Dynamic", "Easy", "Medium", "Hard", "Extreme"];
  var LENGTHS = ["2 min", "3 min", "4 min", "5 min"];

  /* ---------- helpers ---------- */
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
  function randomName(s) { return pick(s, D.FIRST_NAMES) + " " + pick(s, D.LAST_NAMES); }
  function college(name) { return D.COLLEGES.filter(function (c) { return c.name === name; })[0]; }
  function nflTeam(uid) { return D.NFL[uid]; }
  function lerpTable(table, x) {
    if (x >= table[0][0]) return table[0][1];
    for (var i = 1; i < table.length; i++) {
      if (x >= table[i][0]) {
        var a = table[i - 1], b = table[i];
        return b[1] + (a[1] - b[1]) * ((x - b[0]) / (a[0] - b[0]));
      }
    }
    return table[table.length - 1][1];
  }
  function pips(a) { return ATTRS.reduce(function (n, k) { return n + a[k]; }, 0); }
  /* Overall (0-99) of a set of pips. */
  function rate(a) { return ATTRS.reduce(function (n, k) { return n + WEIGHT[k] * a[k] / CAP[k]; }, 0) * 99; }
  function rawOvr(s) { return rate(s.rb); }
  function ovr(s) { return Math.round(rawOvr(s)); }
  /* Half stars from 0.5 to 5, the way the game rates its players. */
  function starRating(o) { return clamp(Math.round(o / 99 * 10), 1, 10) / 2; }
  function starText(o) { var n = starRating(o); return new Array(Math.floor(n) + 1).join("\u2605") + (n % 1 ? "\u00bd" : ""); }
  /* Keeps the 0-99 numbers the simulation reads in step with the pips. */
  function sync(s) {
    var r = s.rb;
    s.attr = { acc: r.skill * 9.9, arm: r.str * 9.9, spd: r.spd * 99 / 7, sta: r.sta * 9.9, pow: r.pow * 9.9, iq: r.iq * 9.9 };
    s.pot = Math.round(rate(s.max));
  }
  /* Adds or removes pips one at a time until the overall is as close to the target as it can get. */
  function fitRatings(s, values, floor, ceiling, target, only) {
    for (var guard = 0; guard < 120; guard++) {
      var diff = target - rate(values), up = diff > 0;
      var open = (only || ATTRS).filter(function (k) {
        return (up ? values[k] < ceiling[k] : values[k] > floor[k]) && WEIGHT[k] * 99 / CAP[k] < 2 * Math.abs(diff);
      });
      if (!open.length) break;
      values[pick(s, open)] += up ? 1 : -1;
    }
    return values;
  }
  function copy(a) { var o = {}; ATTRS.forEach(function (k) { o[k] = a[k]; }); return o; }
  var ONE = { skill: 1, str: 1, spd: 1, sta: 1, pow: 1, iq: 1 };
  function makeRatings(s, base, potential, mod) {
    var rb = {};
    ATTRS.forEach(function (k) { rb[k] = clamp(Math.round(base / 99 * CAP[k]) + (mod[k] || 0), 1, CAP[k]); });
    s.rb = fitRatings(s, rb, ONE, CAP, base);
    s.max = fitRatings(s, copy(s.rb), s.rb, CAP, potential);
  }
  /* Higher rated players need more XP per level, as in the game. */
  function startLevel(s) { return clamp(Math.round(rawOvr(s) * 0.37) - 17, 1, 20); }
  function xpNeeded(s) { return s.xl * 85; }
  /* How far college coaching can take you: short of your potential. The rest unlocks in the NFL. */
  function setCeiling(s) {
    var lim = {}, c = copy(s.rb);
    ATTRS.forEach(function (k) { lim[k] = Math.max(s.rb[k], Math.min(s.max[k], COLLEGE_CAP[k])); });
    var potential = rate(s.max), gap = 7 + (Math.round(potential) * 7 + (s.stars || 3)) % 4;
    var goal = Math.max(potential - gap, rawOvr(s) + 5);
    var room = function (k) { return (lim[k] - c[k]) / CAP[k]; };
    while (rate(c) < goal) {
      var open = ATTRS.filter(function (k) { return c[k] < lim[k]; });
      if (!open.length) break;
      c[open.sort(function (a, b) { return room(b) - room(a) || WEIGHT[b] - WEIGHT[a]; })[0]]++;
    }
    s.cmax = c;
  }
  /* The most each attribute can reach right now. */
  function limits(s) {
    if (!isCollege(s)) return s.max;
    if (!s.cmax) setCeiling(s);
    return s.cmax;
  }
  function canUpgrade(s) { var top = limits(s); return ATTRS.filter(function (k) { return s.rb[k] < top[k]; }); }
  function addXP(s, amount) {
    if (amount < 0) { s.xp = Math.max(0, s.xp + Math.round(amount)); return 0; }
    if (!canUpgrade(s).length) return 0;
    var age = isCollege(s) ? 1.5 : s.age <= 25 ? 0.95 : s.age <= 28 ? 0.7 : s.age <= 31 ? 0.45 : 0.2;
    var tired = s.energy < 25 ? 0.4 : s.energy < 45 ? 0.75 : 1;
    var coached = isCollege(s) && s.school && s.school.dev || 1; // scheme fit and QB coach
    var got = Math.round(amount * age * tired * coached * (s.life ? Life.mods(s).xp : 1));
    s.xp += got;
    while (s.xp >= xpNeeded(s)) { s.xp -= xpNeeded(s); s.xl++; s.sp++; }
    return got;
  }
  function upgrade(s, k) {
    if (!(s.sp > 0) || canUpgrade(s).indexOf(k) < 0) return false;
    s.rb[k]++; s.sp--; sync(s);
    return true;
  }
  /* Spends every point, favoring what matters most and what lags behind. */
  function autoSpend(s) {
    var score = function (k) { return WEIGHT[k] * (1.2 - s.rb[k] / CAP[k]); };
    while (s.sp > 0 && canUpgrade(s).length) upgrade(s, canUpgrade(s).sort(function (a, b) { return score(b) - score(a); })[0]);
  }
  /* A big offseason leap: skill points to spend right away and more room to grow. */
  function breakout(s, extra) {
    var odds = isCollege(s) ? 0.15 : s.age <= 25 ? 0.1 : s.age <= 28 ? 0.06 : s.age <= 31 ? 0.02 : 0;
    if (!odds || !chance(s, odds + extra)) return false;
    var gain = ri(s, 3, 5), top = limits(s);
    for (var guard = 0; guard < 60 && pips(s.max) - pips(s.rb) < gain + 2; guard++) {
      var open = ATTRS.filter(function (k) { return s.max[k] < CAP[k]; });
      if (!open.length) break;
      s.max[pick(s, open)]++;
    }
    /* In college the ceiling moves up with you, still short of the top level. */
    for (var more = 0; isCollege(s) && more < 60 && pips(top) - pips(s.rb) < gain; more++) {
      var higher = ATTRS.filter(function (k) { return top[k] < Math.min(s.max[k], COLLEGE_CAP[k]); });
      if (!higher.length) break;
      top[pick(s, higher)]++;
    }
    gain = Math.min(gain, pips(top) - pips(s.rb));
    if (gain < 1) return false;
    s.sp += gain; s.spHold = undefined; sync(s);
    s.pop = clamp(s.pop + 8, 0, 100); s.trust = clamp((s.trust || 50) + 6, 0, 100);
    s.queue.push({ k: "msg", title: "Breakout Offseason!", blocks: [
      { t: "big", text: "+" + gain + " SKILL POINTS", tone: "gold" },
      { t: "text", text: "Something clicked. You came back a different quarterback, and your ceiling went up too." }] });
    return true;
  }
  /* Older saves: convert to today's six pip ratings at about the same overall. */
  function migrate(s) {
    if (!s || (!s.rb && !s.attr) || (s.rb && s.rb.pow !== undefined)) return s;
    var now, potential, only;
    if (!s.rb) { // 0-99 ratings
      var a = s.attr;
      now = a.acc * 0.34 + a.arm * 0.24 + a.iq * 0.24 + a.spd * 0.1 + a.sta * 0.08;
      potential = s.pot;
      s.rb = { skill: clamp(Math.round(a.acc / 10), 1, 10), str: clamp(Math.round(a.arm / 10), 1, 10),
        spd: clamp(Math.round((a.spd - 20) / 12.5) + 1, 1, 7), sta: clamp(Math.round(a.sta / 10), 1, 10),
        pow: clamp(Math.round((a.arm + a.sta) / 20) - 1, 1, 10), iq: clamp(Math.round(a.iq / 10), 1, 10) };
    } else { // four pip ratings
      now = (s.rb.skill + s.rb.str + s.rb.spd + s.rb.sta) * 99 / 37;
      potential = (s.max.skill + s.max.str + s.max.spd + s.max.sta) * 99 / 37;
      s.rb.pow = clamp(Math.round((s.rb.str + s.rb.sta) / 2) - 1, 1, 10);
      s.rb.iq = clamp(s.rb.skill - 1, 1, 10);
      only = ["pow", "iq"];
    }
    if (only) fitRatings(s, s.rb, ONE, CAP, now, only);
    fitRatings(s, s.rb, ONE, CAP, now);
    s.max = fitRatings(s, copy(s.rb), s.rb, CAP, Math.max(potential, now));
    if (s.xl === undefined) { s.xp = 0; s.xl = startLevel(s); s.sp = 0; }
    s.xp = Math.min(s.xp, xpNeeded(s) - 1);
    sync(s);
    return s;
  }
  function stars(prestige) { var o = ""; for (var i = 0; i < 5; i++) o += i < prestige ? "★" : "·"; return o; }
  function money(k) { return k >= 1000 ? "$" + (k / 1000).toFixed(1) + "M" : "$" + Math.round(k) + "K"; }
  function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
  function isCollege(s) { return s.level === "college"; }
  function emptyStats() { return { g: 0, gs: 0, att: 0, cmp: 0, yds: 0, td: 0, int: 0, ratt: 0, ryds: 0, rtd: 0, fum: 0, w: 0, l: 0, t: 0 }; }

  function passerRating(q) {
    if (!q.att) return 0;
    var a = clamp((q.cmp / q.att - 0.3) * 5, 0, 2.375);
    var b = clamp((q.yds / q.att - 3) * 0.25, 0, 2.375);
    var c = clamp((q.td / q.att) * 20, 0, 2.375);
    var d = clamp(2.375 - (q.int / q.att) * 25, 0, 2.375);
    return ((a + b + c + d) / 6) * 100;
  }
  function gameGrade(q, won, college) {
    /* College offenses score more, so the same line earns a little less there. */
    var g = (college ? 8 : 12) + passerRating(q) * 0.55 + q.ryds * 0.075 + q.rtd * 4 - (q.fum || 0) * 5 + (won ? 7 : -2);
    var w = clamp((q.att + (q.ratt || 0)) / 8, 0, 1);
    return Math.round(clamp(60 * (1 - w) + g * w, 0, 100));
  }
  function letter(g) { return g >= 88 ? "A+" : g >= 80 ? "A" : g >= 72 ? "B" : g >= 62 ? "C" : g >= 50 ? "D" : "F"; }
  /* Mail from around the league. */
  function mail(s, from, subject, body, kind) { Inbox.mail(s, from, subject, body, kind); }
  function recordMail(s) { return function (from, subject, body) { mail(s, from, subject, body, "record"); }; }
  /* The career-layer modules (staff, rivals, awards, injuries, deals) write mail through this. */
  function mailer(s) { return function (from, subject, body, kind) { mail(s, from, subject, body, kind); }; }
  function statLine(q) {
    return q.cmp + "/" + q.att + ", " + q.yds + " yds, " + q.td + " TD, " + q.int + " INT" +
      (q.ratt ? " | " + q.ratt + " car, " + q.ryds + " yds" + (q.rtd ? ", " + q.rtd + " TD" : "") : "");
  }

  /* ---------- new career ---------- */
  function newState(seed) {
    return { v: 1, rs: (seed === undefined ? Math.floor(Math.random() * 2147483647) : seed) | 0, phase: "create", queue: [], opts: { difficulty: 0, length: 0 } };
  }

  function create(s, p) {
    var arch = D.ARCHETYPES.filter(function (a) { return a.id === p.arch; })[0] || D.ARCHETYPES[0];
    var rec = D.RECRUIT.filter(function (r) { return r.stars === Number(p.stars); })[0] || D.RECRUIT[1];
    s.name = { first: cleanName(p.first, "Johnny"), last: cleanName(p.last, "Retro") };
    s.arch = arch.id;
    s.stars = rec.stars;
    s.hs = (p.state && p.region && p.school && HS.find(p.state, p.region, p.school)) || HS.random(function () { return rnd(s); }, p.state);
    makeRatings(s, rec.base, ri(s, rec.pot[0], rec.pot[1]), arch.mod);
    s.xp = 0; s.xl = startLevel(s); s.sp = 0; s.cmax = undefined;
    sync(s);
    s.age = 18; s.energy = 90; s.pop = rec.stars * 7; s.char = 60; s.money = 0;
    s.level = "college"; s.year = 1; s.calYear = 2026;
    s.history = []; s.awards = []; s.news = [];
    s.college = emptyStats(); s.nfl = emptyStats();
    s.flags = {}; s.ban = 0; s.injury = 0; s.plan = ["study", "film", "pass"]; s.recentEvents = [];
    s.gpaHist = []; s.gameSeq = 0;
    setCeiling(s);
    s.transfers = 0; s.school = null; s.market = null;
    Story.ensure(s).on = !!p.story;
    R.openHigh(s);
  }
  function cleanName(v, fallback) {
    v = String(v || "").replace(/[^A-Za-z' .-]/g, "").trim().slice(0, 12);
    return v || fallback;
  }

  function joinSchool(s, offer, transfer) {
    var c = college(offer.school);
    var fit = offer.scheme ? R.fit(s.arch, offer.scheme) : 0;
    s.school = { name: c.name, off: offer.off, def: offer.def, scheme: offer.scheme, coach: offer.coach, nil: offer.nil || 0,
      dev: offer.scheme ? 1 + fit * 0.07 + (offer.coach - 3) * 0.05 : 1 };
    var starter = { name: offer.starter.name, ovr: offer.starter.ovr, yr: offer.starter.yr, trust: 66, form: [], injured: 0, pot: Math.min(88, offer.starter.ovr + ri(s, 3, 9)) };
    s.rival = starter;
    s.third = makeRecruit(s, starter.ovr - ri(s, 9, 17));
    s.third.yr = ri(s, 1, 3);
    s.extra = [];
    var more = c.prestige >= 4 ? 2 : c.prestige === 3 ? 1 : (chance(s, 0.4) ? 1 : 0);
    for (var qi = 0; qi < more; qi++) { var ex = makeRecruit(s, starter.ovr - ri(s, 9, 20)); ex.yr = ri(s, 1, 3); s.extra.push(ex); }
    orderRoom(s);
    s.school.walkOn = !!offer.walkOn;
    s.starter = false;
    s.depthRank = depth(s);
    var gap = ovr(s) - starter.ovr;
    s.trust = offer.walkOn ? 28 : clamp(48 + Math.round(gap * 0.8), 38, 60);
    if (transfer) s.trust = clamp(48 + Math.round(gap * 0.5), 40, 58);
    /* what you were promised, how you arrived and whether the offense suits you */
    s.trust = clamp(s.trust + fit * 3 + (offer.promise ? 10 : 0) + (offer.loyal ? 4 : 0) + (offer.early ? 4 : 0) + (offer.match !== undefined ? Math.round((offer.match - 55) / 10) : 0), 25, 72);
    newClasses(s);
    if (offer.gpa) addGrades(s, Math.round((offer.gpa - 3.1) * 7));
  }
  /* Signing out of high school. */
  function enroll(s, offer) {
    var hsSeason = s.market && s.market.kind === "hs" && s.market.season;
    if (hsSeason && hsSeason.att) Rec.season(s, "hs", hsSeason, recordMail(s));
    var adj = levelAdjust(s, "college");
    joinSchool(s, offer);
    s.rk = { y: s.calYear, m: rookieStart(s) };
    s.queue.push({ k: "msg", title: "College Is A Step Up", blocks: [{ t: "big", text: adj[0] + " \u2192 " + adj[1] + " OVR", tone: "gold" },
      { t: "text", text: "Your high school numbers do not carry over. Everyone on a college roster was the best player on their team, so the same skills rate lower here. " + (s.rk.m >= 6 ? "As a freshman you will have to be clearly better than the incumbent to start, and the speed of the game will cost you early." : "Even as a highly rated recruit you still have to beat out the incumbent, and the speed of the game will cost you early.") }] });
    if (offer.early) addXP(s, 80);
    var blocks = [{ t: "big", text: s.school.name.toUpperCase(), tone: "gold" },
      { t: "text", text: s.name.first + " " + s.name.last + " is headed to " + s.school.name + ". Keep your GPA at 2.0 or higher, and win the quarterback job." }];
    if (offer.early) blocks.push({ t: "text", text: "You enrolled early and got a head start in spring practice." });
    if (offer.gpa && offer.gpa < 2.3) { s.ban = 2; blocks.push({ t: "text", text: "Your high school grades only just cleared you. You sit out the first 2 games.", tone: "bad" }); }
    s.queue.push({ k: "msg", title: "Committed!", blocks: blocks });
    startSeason(s);
  }
  function transferTo(s, offer) {
    joinSchool(s, offer, true);
    s.offers = []; s.phase = "offseason";
    if (s.flags.campCut) { // cut at camp: no spring, the new school's camp is about to start
      s.flags.campCut = false;
      s.queue.push({ k: "msg", title: "Transferred", blocks: [{ t: "big", text: s.school.name.toUpperCase(), tone: "gold" }, { t: "text", text: "New home: " + s.school.name + ". Their camp is open, and there's a quarterback room waiting for you." }] });
      startSeason(s);
      return;
    }
    s.queue.push({ k: "msg", title: "Transferred", blocks: [{ t: "big", text: s.school.name.toUpperCase(), tone: "gold" }, { t: "text", text: "New home: " + s.school.name + ". Now pick your spring focus." }] });
  }
  function makeRecruit(s, o) {
    return { name: randomName(s), ovr: clamp(o, 42, 84), yr: 1, trust: 45, form: [], injured: 0, pot: clamp(o + ri(s, 6, 16), 55, 89) };
  }
  function newClasses(s) {
    s.classes = shuffle(s, D.CLASSES).slice(0, 3).map(function (n) { return { name: n, grade: ri(s, 76, 84) }; });
    s.midtermDone = false; s.finalsDone = false;
  }

  /* ---------- grades ---------- */
  function gradePoint(g) { return clamp((g - 52) / 11, 0, 4); }
  function gpa(s) { return avg(s.classes.map(function (c) { return gradePoint(c.grade); })); }
  function cumGpa(s) { return s.gpaHist.length ? avg(s.gpaHist) : gpa(s); }
  function addGrades(s, v) { s.classes.forEach(function (c) { c.grade = clamp(c.grade + v, 20, 100); }); }
  function studyBlock(s) {
    var order = s.classes.slice().sort(function (a, b) { return a.grade - b.grade; });
    [6.5, 4.5, 3].forEach(function (g, i) { if (order[i]) order[i].grade = clamp(order[i].grade + g, 20, 100); });
  }
  function classDrift(s) {
    var diff = college(s.school.name).academics;
    s.classes.forEach(function (c) { c.grade = clamp(c.grade - (1 + diff * 0.55 + rnd(s)), 20, 100); });
  }

  function takeExam(s, kind, how) {
    var lines = [];
    if (how === "cram") { addGrades(s, 5); s.energy = clamp(s.energy - 18, 0, 100); lines.push("You crammed. It helped, and you're wiped."); }
    if (how === "cheat") {
      if (chance(s, 0.28)) {
        addGrades(s, -28); s.ban += 4; s.char = clamp(s.char - 20, 0, 100); s.pop = clamp(s.pop - 10, 0, 100); s.flags.scandal = true;
        lines.push("CAUGHT CHEATING. Suspended 4 games. Scouts will ask about this.");
      } else { addGrades(s, 11); s.char = clamp(s.char - 4, 0, 100); lines.push("You got away with it. This time."); }
    }
    s.classes.forEach(function (c) { c.grade = clamp(c.grade + gauss(s) * 3, 20, 100); });
    var g = gpa(s);
    var rows = s.classes.map(function (c) { return [c.name, letterClass(c.grade), String(Math.round(c.grade))]; });
    if (kind === "midterm") {
      s.midtermDone = true;
      if (g < 1.5) { s.ban += 1; s.flags.lowGpa = true; lines.push("Your grades are in the danger zone. You are ineligible for the next game while the staff sets up tutoring."); addGrades(s, 4); }
      else if (g < 2) { s.flags.lowGpa = true; addGrades(s, 3); lines.push("Academic warning. The staff assigns you a tutor, and you are still eligible."); }
      else lines.push("You're eligible. Keep it up.");
    } else {
      s.finalsDone = true; s.gpaHist.push(g);
      if (g < 1.5) { s.flags.postBan = true; s.flags.lowGpa = true; lines.push("You failed the semester. No postseason games for you."); }
      else if (g < 2) { s.flags.lowGpa = true; lines.push("A rough semester, but the academic office clears you on probation."); }
      else lines.push("Semester passed. Cleared for the postseason.");
      if (g >= 3.6) { s.flags.highGpa = true; }
    }
    s.queue.unshift({ k: "msg", title: kind === "midterm" ? "Midterm Grades" : "Final Grades", blocks: [
      { t: "table", head: ["Class", "Grade", "%"], rows: rows },
      { t: "big", text: "GPA " + g.toFixed(2) },
      { t: "text", text: lines.join(" ") }] });
  }
  function letterClass(g) { return g >= 90 ? "A" : g >= 80 ? "B" : g >= 70 ? "C" : g >= 60 ? "D" : "F"; }

  /* ---------- season setup ---------- */
  function startSeason(s) {
    s.season = { stats: emptyStats(), grades: [], w: 0, l: 0, t: 0, results: [], champion: false, confChamp: false, sbGrade: 0 };
    Life.ensure(s).used = 0;
    s.week = 0; s.post = null; s.flags.postBan = false; s.energy = clamp(s.energy + 40, 0, 100);
    s.form = []; s.injury = 0;
    if (isCollege(s)) s.money += s.school.nil || 0;
    if (isCollege(s)) collegeSchedule(s); else nflSchedule(s);
    L.fresh(s);
    s.inj = null; s.rust = 0;
    layerStart(s);
    s.camp = { step: 0, pts: 0, log: [], drills: shuffle(s, [0, 1, 2, 3, 4, 5]).slice(0, 3), scrimDone: false };
    s.phase = "camp";
    s.rival.injured = 0; s.rival.form = [];
  }

  /* Staff, rivals and the trophy race for the new season. */
  function layerStart(s) {
    var tier = isCollege(s) ? "college" : "pro", team = myTeamName(s), cands = [], names;
    Staff.seasonStart(s, tier, team, isCollege(s) ? s.school.scheme : null, mailer(s));
    if (isCollege(s)) {
      var me = college(s.school.name), primary = D.RIVALS[me.name], tid = L.tierOf(s);
      if (primary) cands.push({ key: primary, name: primary });
      D.COLLEGES.forEach(function (c) { if ((c.tier || "d1") === tid && c.name !== me.name && c.name !== primary) cands.push({ key: c.name, name: c.name }); });
      names = D.COLLEGES.filter(function (c) { return (c.tier || "d1") === tid; }).map(function (c) { return c.name; });
    } else {
      var mine = nflTeam(s.teamUid);
      D.NFL.filter(function (t) { return t.uid !== mine.uid && t.conf === mine.conf && t.div === mine.div; })
        .sort(function (a, b) { return X.hash(team + a.uid) - X.hash(team + b.uid); }).forEach(function (t) { cands.push({ key: t.uid, name: t.name }); });
      names = D.NFL.map(function (t) { return t.name; });
    }
    var r = Rivals.ensure(s, tier, team, cands);
    s.schedule.forEach(function (g) { g.rival = !g.bye && !!Rivals.find(s, g.opp); });
    Awards.startRace(s, tier, names, true);
  }

  function collegeSchedule(s) {
    var me = college(s.school.name), tier = D.TIERS[L.tierOf(s)];
    var rivalName = D.RIVALS[me.name];
    var pool = D.COLLEGES.filter(function (c) { return (c.tier || "d1") === tier.id && c.name !== me.name && c.name !== rivalName; });
    var weighted = pool.map(function (c) { return { c: c, k: Math.abs(c.prestige - me.prestige) + rnd(s) * 2.2 }; })
      .sort(function (a, b) { return a.k - b.k; });
    var opps = shuffle(s, weighted.slice(0, tier.games - (rivalName ? 1 : 0)).map(function (x) { return x.c.name; }));
    if (rivalName) opps.push(rivalName);
    s.schedule = opps.map(function (name, i) {
      return collegeGame(s, name, "Week " + (i + 1), name === rivalName);
    });
  }
  function collegeGame(s, name, label, rivalry) {
    var them = L.strength(s, name);
    return { opp: name, label: label, rivalry: !!rivalry, home: chance(s, 0.5), off: them.off + ri(s, -2, 2), def: them.def + ri(s, -2, 2) };
  }

  /* Most starting quarterbacks are solid, a few are great, and a few are not good at all. */
  function nflQbOvr(s, off) {
    var v = 67 + off * 0.8 + ri(s, -6, 7);
    if (chance(s, 0.2)) v += ri(s, 7, 15);
    if (chance(s, 0.12)) v -= ri(s, 4, 9);
    return clamp(Math.round(v), 58, 95);
  }
  function initNflTeams(s) {
    if (s.teams) return;
    s.teams = D.NFL.map(function (t) {
      return { off: t.off, def: t.def, qb: randomName(s), qbOvr: nflQbOvr(s, t.off), qbAge: ri(s, 23, 36) };
    });
  }
  function rating(x) { return 58 + x * 3.5; }
  function nflGame(s, uid, label) {
    var t = s.teams[uid];
    return { opp: uid, label: label, home: chance(s, 0.5), off: Math.round(rating(t.off) * 0.7 + t.qbOvr * 0.3), def: Math.round(rating(t.def)) };
  }
  function nflSchedule(s) {
    var me = nflTeam(s.teamUid);
    var div = D.NFL.filter(function (t) { return t.uid !== me.uid && t.conf === me.conf && t.div === me.div; });
    var others = shuffle(s, D.NFL.filter(function (t) { return !(t.conf === me.conf && t.div === me.div); })).slice(0, 11);
    var opps = shuffle(s, div.concat(div).concat(others)).map(function (t) { return t.uid; });
    var bye = ri(s, 5, 12);
    s.schedule = [];
    for (var w = 1, i = 0; w <= 18; w++) {
      if (w === bye) s.schedule.push({ bye: true, label: "Week " + w });
      else s.schedule.push(nflGame(s, opps[i++], "Week " + w));
    }
  }

  function currentGame(s) { return s.post ? s.post.game : s.schedule[s.week]; }
  function oppName(g) { return typeof g.opp === "number" ? nflTeam(g.opp).name : g.opp; }
  function myTeamName(s) { return isCollege(s) ? s.school.name : nflTeam(s.teamUid).name; }
  /* Your own defence is made of named players too: a loaded unit plays above its team number, a thin one below. */
  function defEdge(s) {
    var d = L.defenders(s, L.myId(s)), sum = 0, n = 0;
    Object.keys(d).forEach(function (k) { d[k].slice(0, k === "6" ? 2 : k === "7" ? 2 : 1).forEach(function (p) { sum += p.delta; n++; }); });
    return n ? clamp(Math.round(sum / n * 1.6), -5, 6) : 0;
  }
  function myStrength(s) {
    if (isCollege(s)) return { off: s.school.off, def: s.school.def + defEdge(s) };
    var t = s.teams[s.teamUid];
    return { off: Math.round(rating(t.off)), def: Math.round(rating(t.def)) + defEdge(s) };
  }
  /* Star defenders on the other side, as short lines for the scouting report. */
  function starLines(s, g) {
    var out = [];
    L.stars(s, g.opp).forEach(function (p) {
      var role = { DL: "pass rusher", LB: "linebacker", CB: "shutdown corner", S: "ball-hawking safety" }[p.pos];
      out.push(p.name + " (" + p.pos + ", " + p.ovr + " overall), a " + role);
    });
    return out;
  }

  /* ---------- depth chart ---------- */
  function formAdj(f) { return f && f.length ? (avg(f.slice(-3)) - 65) * 0.16 : 0; }
  /* Ratings mean less the higher you climb: a 90 in high school is a 77 in college, and about a 66 in the pros. */
  var LEVEL_SCALE = { college: 0.86, nfl: 0.87 };
  function scalePips(a, f) { if (!a) return a; ATTRS.forEach(function (k) { a[k] = clamp(Math.round(a[k] * f), 1, CAP[k]); }); return a; }
  function levelAdjust(s, to) {
    var before = ovr(s), f = LEVEL_SCALE[to] || 1;
    scalePips(s.rb, f); scalePips(s.max, f);
    ATTRS.forEach(function (k) { if (s.max[k] < s.rb[k]) s.max[k] = s.rb[k]; });
    if (s.cmax) { scalePips(s.cmax, f); ATTRS.forEach(function (k) { if (s.cmax[k] < s.rb[k]) s.cmax[k] = s.rb[k]; if (s.cmax[k] > s.max[k]) s.cmax[k] = s.max[k]; }); }
    sync(s);
    return [before, ovr(s)];
  }
  /* A newcomer has to beat the incumbent by more than usual. The later he was picked, the bigger the gap. */
  function rookieStart(s) {
    if (s.level === "college") return Math.max(0, 6 - ((s.stars || 3) - 3) * 2);
    var p = s.draftPick;
    return !p ? 12 : p <= 5 ? 0 : p <= 32 ? 3 : p <= 96 ? 6 : p <= 160 ? 9 : 11;
  }
  /* The extra margin the rookie still carries, fading over his first two seasons. */
  function rookieMargin(s) {
    if (!s.rk) return 0;
    var age = s.calYear - s.rk.y;
    return age <= 0 ? s.rk.m : age === 1 ? s.rk.m * 0.5 : 0;
  }
  /* First-year ratings cost a pip or two in games: the speed of the game, the reads, the playbook. */
  function rookiePenalty(s) {
    if (!s.rk || s.level === "hs") return null;
    var age = s.calYear - s.rk.y, big = s.level === "nfl" ? 2 : 1;
    if (age > 1) return null;
    var f = age === 0 ? 1 : 0.5;
    var o = { iq: Math.round(big * f * 1.5), skill: Math.round(big * f), str: 0, spd: 0, sta: 0, pow: 0 };
    if (s.level === "nfl") { o.str = Math.round(f * 0.5); o.sta = Math.round(f * 0.5); }
    return o;
  }
  function myEval(s) { return rawOvr(s) + (s.trust - 50) * 0.2 + formAdj(s.form) - rookieMargin(s); }
  function rivalEval(r) { return r.ovr + (r.trust - 50) * 0.2 + formAdj(r.form); }
  /* The rest of the quarterback room, best first once orderRoom has run. */
  function others(s) { return [s.rival, s.third].concat(s.extra || []).filter(Boolean); }
  function orderRoom(s) {
    var o = others(s).sort(function (a, b) { return rivalEval(b) - rivalEval(a); });
    s.rival = o[0]; s.third = o[1] || s.third; s.extra = o.slice(2);
  }
  /* Where you sit on the depth chart: 1 is the starter. */
  function depth(s) {
    if (s.starter) return 1;
    var me = myEval(s), n = 1;
    others(s).forEach(function (o) { if (rivalEval(o) > me) n++; });
    return Math.max(2, n);
  }
  function roomLabel(n) { return n === 1 ? "QB1" : n === 2 ? "QB2" : n === 3 ? "third string" : "QB" + n + ", bottom of the room"; }

  function status(s) {
    if (s.ban > 0 || (s.post && s.flags.postBan)) return "banned";
    if (s.injury > 0 && !(s.inj && s.inj.through)) return "injured";
    if (onSquad(s)) return "backup";
    if (s.starter || (s.rival.injured > 0 && depth(s) <= 2)) return "starter";
    return "backup";
  }

  function depthCheck(s) {
    if (s.injury > 0 || s.ban > 0 || onSquad(s)) return;
    var me = myEval(s), him = rivalEval(s.rival);
    if (!s.starter && me > him + 2.5) {
      s.starter = true;
      s.queue.push({ k: "msg", title: "You're The Starter!", blocks: [{ t: "text", text: "Coach calls you into the office: \"It's your team now.\" You passed " + s.rival.name + " on the depth chart." }] });
    } else if (s.starter && him > me + 2 && s.form.length >= 2 && avg(s.form.slice(-2)) < 57 && s.rival.injured === 0) {
      s.starter = false; s.flags.backup = true; s.rival.form = [];
      s.queue.push({ k: "msg", title: "Benched", blocks: [{ t: "text", text: s.rival.name + " is taking over. Win the job back in practice." }] });
    }
  }

  /* ---------- camp ---------- */
  var DRILLS = [
    { name: "Conditioning", attr: "sta" },
    { name: "Deep Ball", attr: "arm" },
    { name: "Two Minute Drill", attr: "acc" },
    { name: "Scramble Drill", attr: "spd" },
    { name: "Read The Defense", attr: "iq" },
    { name: "Goal Line Keeper", attr: "pow" }
  ];
  var APPROACH = { safe: { bonus: 0, spread: 3, name: "Play It Safe" }, normal: { bonus: 1, spread: 7, name: "Run The Offense" }, risk: { bonus: 2, spread: 14, name: "Go For It" } };

  function campDrill(s, how) {
    var c = s.camp, d = DRILLS[c.drills[c.step]], a = APPROACH[how] || APPROACH.normal;
    var you = Math.round(clamp(s.attr[d.attr] + a.bonus + gauss(s) * a.spread - (s.energy < 40 ? 4 : 0), 20, 99));
    var him = Math.round(clamp(s.rival.ovr + gauss(s) * 6, 20, 99));
    c.pts += (you - him) * 0.17;
    c.log.push([d.name, String(you), String(him)]);
    c.step++;
    addXP(s, (you > him ? 30 : 16) + (a === APPROACH.risk ? 6 : 0));
  }

  function finishCamp(s) {
    var pts = clamp(s.camp.pts, -10, 10);
    var had = s.starter;
    var me = myEval(s) + pts, him = rivalEval(s.rival);
    /* A returning starter keeps the job unless clearly beaten. */
    s.starter = had ? me >= him - 3 : me > him;
    s.trust = clamp(s.trust + pts * 1.2, 0, 100);
    if (had && !s.starter) s.flags.backup = true;
    orderRoom(s);
    var rank = depth(s); s.depthRank = rank;
    var title = s.starter ? "You Win The Job" : rank >= 3 ? "Third String" : "You're The Backup";
    var text = s.starter
      ? "You are QB1 for " + myTeamName(s) + ". " + s.rival.name + " is right behind you."
      : rank >= 3 ? "You are " + roomLabel(rank) + " behind " + s.rival.name + " (" + Math.round(s.rival.ovr) + " OVR) and " + (rank > 3 ? "others" : s.third.name) + ". You'll barely see the field unless you pass somebody. Win reps in practice or the staff may cut you."
      : s.rival.name + " (" + Math.round(s.rival.ovr) + " OVR) starts. Practice hard, watch film and be ready: the job can change any week.";
    var bars = [["You", Math.round(me), 110, s.starter ? "good" : ""]];
    others(s).forEach(function (o) { bars.push([o.name, Math.round(rivalEval(o) + (o === s.rival ? 0 : 0)), 110, ""]); });
    s.queue.push({ k: "msg", title: title, blocks: [{ t: "bars", rows: bars }, { t: "text", text: text }] });
    s.phase = "week";
    if (isCollege(s) && collegeCut(s)) return;
    campCut(s, me - him);
  }
  /* A college coach with too many quarterbacks cuts the one who is clearly last, especially a walk-on. */
  function collegeCut(s) {
    var rank = depth(s), room = others(s);
    if (s.starter || rank < 3 || rank <= room.length || s.flags.campCut) return false;
    var worst = Math.min.apply(null, room.map(rivalEval)), gap = worst - myEval(s);
    var p = (gap >= 10 ? 0.5 : gap >= 6 ? 0.2 : 0) * (s.school.walkOn ? 1.6 : 0.3) * (s.trust < 40 ? 1.2 : s.trust > 55 ? 0.5 : 1);
    if (!chance(s, clamp(p, 0, 0.85))) return false;
    s.flags.campCut = true;
    s.queue.length = 0;
    s.queue.push({ k: "msg", title: "Cut From The Team", blocks: [{ t: "big", text: "You were cut", tone: "bad" }, { t: "text", text: s.school.name + " has too many quarterbacks and you're last in the room. The staff tells you they'll release you and help you find somewhere to play. You're in the transfer portal, and you have to take a spot somewhere." }] });
    R.openPortal(s);
    return true;
  }
  /* Cut down day. Camp invites and late picks have to earn a roster spot. */
  function campCut(s, margin) {
    if (isCollege(s) || !s.contract || s.cutYear === s.calYear) return;
    var lagging = depth(s) >= 3 && margin < -8 && s.contract.role !== "Starter";
    if (s.year !== 1 && !lagging) return;
    var fringe = lagging || s.contract.role === "Camp invite" || (s.draftPick >= 190 && s.contract.role !== "Starter");
    if (!fringe) return;
    var roll = margin + gauss(s) * 4 + (s.draftPick ? (200 - Math.min(s.draftPick, 240)) * 0.06 : 0) + (s.trust - 40) * 0.08;
    if (roll >= -9) {
      s.contract.role = "Backup";
      s.queue.push({ k: "msg", title: "Cut Down Day", blocks: [{ t: "text", text: "You made the 53 man roster as the " + (s.rival.ovr > ovr(s) ? "backup" : "backup with a shot") + "." }] });
    } else if (roll >= -22 && s.contract.role !== "Practice Squad") {
      s.contract = { years: 1, salary: 260 + ri(s, 0, 60), role: "Practice Squad" };
      s.starter = false; s.trust = clamp(s.trust, 0, 40);
      s.queue.push({ k: "msg", title: "Cut Down Day", blocks: [{ t: "big", text: "Practice squad", tone: "gold" }, { t: "text", text: myTeamName(s) + " released you from the roster, then signed you to the practice squad. You practice every day and can be called up." }] });
    } else {
      var notes = [nflTeam(s.teamUid).name + " cut you at the end of camp."];
      s.cutYear = s.calYear;
      s.queue.length = 0;
      freeAgency(s, notes);
    }
  }

  /* ---------- training and weekly plan ---------- */
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function onSquad(s) { return !isCollege(s) && !!s.contract && s.contract.role === "Practice Squad"; }
  /* How this week's opponent plays. Fixed for the week, so scouting always tells the truth. */
  function oppTrait(s, g) {
    if (!g || g.bye) return null;
    return D.TRAITS[hash(String(g.opp) + "|" + s.calYear + "|" + (s.week || 0)) % D.TRAITS.length];
  }
  function canBook(s, k) {
    var a = D.ACTIVITIES[k];
    if (!a || (a.college && !isCollege(s)) || (a.ps && !onSquad(s))) return false;
    if (a.game) { var g = currentGame(s); if (!g || g.bye) return false; }
    return true;
  }
  function comboHits(plan, trait) {
    var has = function (k) { return plan.indexOf(k) >= 0; };
    return D.COMBOS.filter(function (c) {
      return c.need.every(function (n) {
        if (n === "*drill") return !!(trait && trait.drill && has(trait.drill) && has("scout"));
        if (n === "*learn") return has("study") || has("mentor");
        return has(n);
      });
    });
  }
  function weekEdge(plan, focus, trait, hits) {
    var e = 0;
    if (trait) {
      if (trait.focus !== "balanced" && focus === trait.focus) e += 2;
      else if (focus === trait.bad) e -= 1;
      if (trait.drill && plan.indexOf(trait.drill) >= 0) e += 1;
      if (plan.indexOf("scout") >= 0) e += 1;
    }
    if (hits.some(function (c) { return c.id === "locked"; })) e += 1;
    return clamp(e, -2, 4);
  }

  /* Five sessions a week instead of three, so each one pays a little less. */
  var XP_SCALE = 0.5;
  function weekTwist(s) { return D.TWISTS[hash("twist|" + s.calYear + "|" + (s.week || 0) + "|" + (s.name ? s.name.last : "")) % D.TWISTS.length]; }
  var OUTDOOR = ["pass", "quick", "deep", "run"];
  function applyActivity(s, id, twist) {
    var a = D.ACTIVITIES[id];
    if (!a) return;
    var tw = twist ? twist.id : "none";
    var rainy = tw === "rain" && OUTDOOR.indexOf(id) >= 0, indoor = tw === "rain" && (id === "film" || id === "lift" || id === "mind");
    function xp(v) { addXP(s, v * XP_SCALE * (rainy ? 0.6 : indoor ? 1.3 : 1)); }
    if (id === "study") studyBlock(s);
    if (id === "film") { xp(14); s.trust = clamp(s.trust + 1.8, 0, 100); }
    if (id === "pass") { xp(24); s.trust = clamp(s.trust + 0.6, 0, 100); }
    if (id === "lift") { xp(18); s.trust = clamp(s.trust + 0.3, 0, 100); }
    if (id === "run") { xp(18); s.trust = clamp(s.trust + 0.3, 0, 100); }
    if (id === "quick") { xp(17); s.trust = clamp(s.trust + 0.5, 0, 100); }
    if (id === "deep") { xp(19); s.trust = clamp(s.trust + 0.4, 0, 100); }
    if (id === "recv") { xp(11); applyFx(s, { wr: tw === "chemistry" ? 10 : 5 }); }
    if (id === "oline") { xp(5); applyFx(s, { ol: tw === "chemistry" ? 12 : 6 }); }
    if (id === "mentor") { xp(21); s.trust = clamp(s.trust + 1.2, 0, 100); }
    if (id === "scoutteam") { xp(17); s.trust = clamp(s.trust + 2.5, 0, 100); }
    if (id === "ice" && s.injury > 0) s.injury = Math.max(0, s.injury - 1);
    if (s.wk && s.wk[id] !== undefined) s.wk[id]++; // this week's edge in the next game
    if (id === "media") { var k = tw === "crowd" ? 2 : 1; s.pop = clamp(s.pop + 3 * k, 0, 100); if (!isCollege(s)) s.money += 40 * k; }
    s.energy = clamp(s.energy + a.energy + (tw === "fresh" && (id === "rest" || id === "ice") ? 6 : 0), 0, 100);
  }
  var COMBO_FX = {
    dialed: function (s) { s.wk.film++; s.trust = clamp(s.trust + 1.5, 0, 100); },
    ironarm: function (s) { addXP(s, 10); s.wk.lift++; },
    reset: function (s) { s.energy = clamp(s.energy + 12, 0, 100); },
    glue: function (s) { applyFx(s, { team: 5, ol: 2, wr: 2 }); },
    spotlight: function (s) { s.pop = clamp(s.pop + 4, 0, 100); if (!isCollege(s)) s.money += 30; },
    student: function (s) { addXP(s, 14); if (isCollege(s)) addGrades(s, 2); },
    twoadays: function (s) { addXP(s, 16); s.energy = clamp(s.energy - 6, 0, 100); },
    pitch: function (s) { addXP(s, 16); applyFx(s, { wr: 4 }); }
  };

  /* Autopilot: scores every possible week and books the best one. It reacts to energy,
     grades, injuries, trust, the opponent and your autopilot style. */
  var BASE = { film: 5.5, pass: 7, lift: 4.5, run: 3.5, rest: 0, media: 1.5, scout: 1, quick: 4.5, deep: 5, recv: 4, oline: 2, ice: 0, mentor: 5, mind: 2.5, study: 0, scoutteam: 9 };
  var XP_ACTS = ["film", "pass", "lift", "run", "quick", "deep", "recv", "mentor", "scoutteam"];
  /* The menu for one practice day, for this player right now. */
  function dayMenu(s, i) { return D.DAYS[i].opts.filter(function (k) { return canBook(s, k); }); }
  function smartPlan(s) {
    var g = currentGame(s), trait = oppTrait(s, g), style = s.autoStyle || "balanced";
    var gp = isCollege(s) ? gpa(s) : 4, lowE = Math.max(0, 55 - s.energy);
    var weight = function (k) {
      var v = BASE[k] || 0;
      if (k === "rest") v += lowE * 0.32;
      if (k === "ice") v += Math.max(0, 62 - s.energy) * 0.18 + (s.injury > 0 ? 15 : 0);
      if (k === "study") v = Math.max(0, 3.3 - gp) * 11 + (gp < 2.3 ? 10 : 0) + (style === "scholar" ? 9 : 0);
      if ((k === "lift" || k === "run") && s.injury > 0) v -= 4;
      if ((k === "film" || k === "mentor" || k === "scoutteam") && s.trust < 55) v += (55 - s.trust) / 9;
      if (k === "media") v += style === "spotlight" ? 6 : s.pop < 25 ? 1.5 : 0;
      if (k === "recv" && style === "spotlight") v += 3;
      if (style === "grind" && XP_ACTS.indexOf(k) >= 0) v *= 1.3;
      if (style === "grind" && (k === "lift" || k === "run")) v += 4;
      if (style === "grind" && (k === "rest" || k === "ice")) v *= 0.6;
      if (style === "scholar" && k !== "study" && XP_ACTS.indexOf(k) >= 0) v *= 0.9;
      return v;
    };
    var plan = [], seen = {}, en = s.energy;
    for (var i = 0; i < SLOTS; i++) {
      var best = null, left = SLOTS - i - 1;
      dayMenu(s, i).forEach(function (k) {
        var rep = seen[k] || 0, v = weight(k) * (rep === 0 ? 1 : rep === 1 ? 0.6 : 0.3);
        if (trait && k === "scout" && !seen.scout) v += 7;                       // learn the opponent early
        if (trait && trait.drill && k === trait.drill && !seen[k]) v += seen.scout ? 6 : 1.5; // then drill the answer
        var after = en + D.ACTIVITIES[k].energy;
        if (after < 42) v -= (42 - after) * 1.2;
        if (left && after + D.ACTIVITIES[k].energy * 0 < 28) v -= 8;
        var hits = comboHits(plan.concat(k), trait).length - comboHits(plan, trait).length;
        v += hits * 2.4;
        if (!best || v > best.v + 1e-9) best = { k: k, v: v };
      });
      var pick = best ? best.k : dayMenu(s, i)[0];
      plan.push(pick); seen[pick] = (seen[pick] || 0) + 1; en += D.ACTIVITIES[pick].energy;
    }
    var focus = "balanced";
    if (plan.indexOf("scout") >= 0 && trait) focus = trait.focus; else if (style === "spotlight") focus = "air"; else if (s.energy < 45) focus = "control";
    return { plan: plan, focus: focus };
  }
  /* Keep the plan five days long and legal. Anything missing or no longer on the menu gets the autopilot's choice. */
  function normPlan(s) {
    var base = null;
    if (!Array.isArray(s.plan)) s.plan = [];
    for (var i = 0; i < SLOTS; i++) {
      if (s.plan[i] && dayMenu(s, i).indexOf(s.plan[i]) >= 0) continue;
      base = base || smartPlan(s);
      s.plan[i] = base.plan[i];
    }
    s.plan.length = SLOTS;
    if (!s.focus || !D.FOCUS[s.focus]) s.focus = "balanced";
    return s.plan;
  }
  /* A new week starts with the coach's suggestion already on the board. */
  function freshWeek(s) {
    var key = s.calYear + ":" + (s.week || 0) + ":" + s.level;
    if (s.planWeek === key) return;
    s.planWeek = key;
    var sp = smartPlan(s);
    s.plan = sp.plan.slice(); s.focus = sp.focus;
  }
  function autoPlan(s) { return smartPlan(s).plan; }

  function advanceWeek(s, fast) {
    var g = currentGame(s), trait = oppTrait(s, g), plan, focus;
    if (fast) { var sp = smartPlan(s); plan = sp.plan; focus = sp.focus; s.plan = plan.slice(); s.focus = focus; }
    else { plan = normPlan(s).slice(); focus = s.focus || "balanced"; }
    var twist = weekTwist(s);
    if (focus === "auto") focus = plan.indexOf("scout") >= 0 && trait ? trait.focus : "balanced";
    var hits = comboHits(plan, trait);
    s.wk = { film: 0, lift: 0, run: 0, mind: 0, focus: focus, trait: trait ? trait.id : null, scouted: plan.indexOf("scout") >= 0, combos: hits.map(function (c) { return c.id; }), edge: weekEdge(plan, focus, trait, hits) };
    if (s.bonusEdge) { s.wk.edge = clamp(s.wk.edge + s.bonusEdge, -2, 5); s.bonusEdge = 0; }
    plan.forEach(function (id) { applyActivity(s, id, twist); });
    tickLater(s, fast);
    s.combos = s.combos || {};
    hits.forEach(function (c) {
      if (COMBO_FX[c.id]) COMBO_FX[c.id](s);
      if (!s.combos[c.id] && !fast) s.queue.push({ k: "msg", title: "Combo Discovered", blocks: [{ t: "big", text: c.name, tone: "gold" }, { t: "text", text: c.text }] });
      s.combos[c.id] = (s.combos[c.id] || 0) + 1;
    });
    if (onSquad(s) && !g.bye && chance(s, 0.004 + s.trust / 9000 + Math.max(0, ovr(s) - s.rival.ovr + 3) * 0.0014 + (s.rival.injured > 0 ? 0.07 : 0) + (plan.indexOf("scoutteam") >= 0 ? 0.005 : 0))) promote(s);
    s.energy = clamp(s.energy + 30, 0, 100);
    Life.weekly(s);
    if (fast) Life.auto(s);
    if (isCollege(s)) {
      classDrift(s);
      if (gpa(s) < 2.3) s.trust = clamp(s.trust - 1.5, 0, 100);
    }
    s.rival.ovr = Math.min(s.rival.pot, s.rival.ovr + 0.08);
    depthCheck(s);
    if (!fast) {
      if (chance(s, 0.3) && !(chance(s, 0.5) && queueDilemma(s))) queueEvent(s);
      if (isCollege(s) && s.year >= 3 && s.week === 8) queueScoutTalk(s);
    }
    var gg = currentGame(s);
    if (gg && gg.rival && !gg.bye) Rivals.weekStart(s, gg.opp, s.calYear + ":" + s.week, mailer(s));
    if (!fast && isCollege(s) && !s.post) {
      var deal = OffField.nilOffer(s, { prestige: college(s.school.name).prestige, tier: L.tierOf(s), week: s.week, game: gg });
      if (deal) s.queue.push(deal);
    }
    s.phase = "gameday";
  }

  /* The call-up: practice squad to the active roster. */
  function promote(s) {
    s.contract = { years: Math.max(1, s.contract.years), salary: 780 + ri(s, 0, 80), role: "Backup" };
    s.trust = clamp(s.trust + 6, 0, 100);
    s.queue.push({ k: "msg", title: "Called Up!", blocks: [{ t: "big", text: "Active roster", tone: "gold" }, { t: "text", text: myTeamName(s) + " signed you from the practice squad. You're on the game day roster now." }] });
  }

  function queueEvent(s) {
    var lv = s.level;
    var pool = D.EVENTS.filter(function (e) { return (e.lv === "any" || e.lv === lv) && s.recentEvents.indexOf(e.id) < 0; });
    if (!pool.length) return;
    var e = pick(s, pool);
    s.recentEvents.push(e.id);
    if (s.recentEvents.length > 6) s.recentEvents.shift();
    s.queue.push({ k: "event", id: e.id });
  }
  /* ---------- dilemmas: tough calls with a price on both sides ---------- */
  var DIL_COND = {
    yr2: function (s) { return !isCollege(s) || s.year >= 2; },
    early: function (s) { return isCollege(s) && s.year <= 2; },
    backup: function (s) { return !s.starter && s.level !== "recruit"; },
    starter: function (s) { return !!s.starter; },
    lowgpa: function (s) { return isCollege(s) && gpa(s) < 2.6; },
    hurt: function (s) { return s.injury > 0; },
    losing: function (s) { return !!s.season && s.season.l >= s.season.w + 2; },
    winning: function (s) { return !!s.season && s.season.w >= s.season.l + 3; },
    famous: function (s) { return s.pop >= 55; },
    expiring: function (s) { return !isCollege(s) && !!s.contract && s.contract.years <= 1; },
    vet: function (s) { return !isCollege(s) && s.age >= 26; },
    season: function (s) { return !!s.season && !s.post; },
    draftelig: function (s) { return isCollege(s) && s.year >= 3 && L.tierOf(s) !== "juco"; },
    late: function (s) { return !!s.season && s.week >= 6; },
    old: function (s) { return !isCollege(s) && s.age >= 33; }
  };
  /* The same coach and teammates show up in every story of a career. */
  function cast(s) {
    if (!s.cast) s.cast = { coach: "Coach " + pick(s, D.LAST_NAMES), wr: randomName(s), mate: randomName(s) };
    return s.cast;
  }
  function fillText(s, text) {
    var c = cast(s), g = s.season && !s.post ? currentGame(s) : null;
    return String(text).replace(/\{(\w+)\}/g, function (m, k) {
      if (k === "coach") return c.coach;
      if (k === "wr") return c.wr;
      if (k === "mate") return c.mate;
      if (k === "rival") return s.rival ? s.rival.name : "the starter";
      if (k === "team") return myTeamName(s);
      if (k === "opp") return g && !g.bye ? oppName(g) : "next week's opponent";
      return m;
    });
  }
  function queueDilemma(s) {
    s.recentDil = s.recentDil || [];
    var pool = D.DILEMMAS.filter(function (d) {
      return (d.lv === "any" || d.lv === s.level) && s.recentDil.indexOf(d.id) < 0 && (d.need || []).every(function (n) { return DIL_COND[n] && DIL_COND[n](s); });
    });
    if (!pool.length) return false;
    /* Each career leans toward two story themes, and stories you haven't lived yet come first. */
    if (!s.themes) { var all = ["money", "scandal", "team", "media", "health", "heart", "school", "char"]; s.themes = []; while (s.themes.length < 2) { var t = pick(s, all); if (s.themes.indexOf(t) < 0) s.themes.push(t); } }
    s.seenDil = s.seenDil || [];
    var fresh = pool.filter(function (d) { return s.seenDil.indexOf(d.id) < 0; });
    if (!fresh.length) { s.seenDil = []; fresh = pool; }
    var weighted = [];
    fresh.forEach(function (d) { for (var i = 0, n = d.tag && s.themes.indexOf(d.tag) >= 0 ? 3 : 1; i < n; i++) weighted.push(d); });
    var d = pick(s, weighted);
    s.seenDil.push(d.id);
    s.recentDil.push(d.id);
    if (s.recentDil.length > 10) s.recentDil.shift();
    s.queue.push({ k: "dilemma", id: d.id });
    return true;
  }
  function dilFx(s, fx) {
    var out = {};
    Object.keys(fx).forEach(function (k) { out[k] = k === "money" && !isCollege(s) ? fx[k] * 10 : fx[k]; });
    return out;
  }
  /* Retro Bowl style: show direction and size, not numbers. */
  var ARROW_NAMES = { energy: "Energy", pop: "Fans", trust: "Coach", char: "Character", money: "Money", grades: "Grades", ol: "Line", wr: "Receivers", coach: "Coaches", team: "Locker room", injury: "Health", ban: "Availability", stock: "Draft stock", edge: "Game plan" };
  function arrowText(s, fx, risky) {
    var parts = [], skill = 0;
    Object.keys(fx).forEach(function (k) {
      var v = fx[k];
      if (SKILL_FX.indexOf(k) >= 0) { skill += v; return; }
      if (!ARROW_NAMES[k] || (k === "grades" && !isCollege(s))) return;
      if (k === "injury" || k === "ban") v = -v;
      if (k === "stock" && !isCollege(s)) return;
      var big = Math.abs(v) >= (k === "money" ? 40 : k === "stock" ? 0.5 : 7);
      parts.push(ARROW_NAMES[k] + " " + (v > 0 ? (big ? "++" : "+") : (big ? "--" : "-")));
    });
    if (skill) parts.push("Skills " + (skill > 0 ? "+" : "-"));
    return (parts.join(", ") || "Nothing changes") + (risky ? " (risky)" : "");
  }
  function scheduleLater(s, then) { (s.later = s.later || []).push({ id: then.id, w: then.weeks }); }
  function tickLater(s, fast) {
    if (!s.later || !s.later.length) return;
    var keep = [];
    s.later.forEach(function (x) {
      if (--x.w > 0) return keep.push(x);
      var f = D.FOLLOWUPS[x.id];
      if (!f) return;
      var o = chance(s, f.p) ? f.hit : f.miss;
      if (!o) return;
      if (o.fx) applyFx(s, o.fx);
      if (!fast) s.queue.push({ k: "msg", title: o.title, blocks: [{ t: "text", text: fillText(s, o.text) }].concat(o.fx ? [{ t: "text", text: arrowText(s, o.fx), tone: "dim" }] : []) });
    });
    s.later = keep;
  }

  /* Events describe football gains by skill; they all pay out as XP. */
  var SKILL_FX = ["iq", "acc", "arm", "spd", "sta"];
  function fxXP(fx) { return SKILL_FX.reduce(function (n, k) { return n + (fx[k] || 0) * 30; }, 0); }
  function applyFx(s, fx) {
    if (fx.grades && isCollege(s)) addGrades(s, fx.grades);
    ["energy", "pop", "trust", "char"].forEach(function (k) { if (fx[k]) s[k] = clamp(s[k] + fx[k], 0, 100); });
    var xp = fxXP(fx);
    if (xp) addXP(s, xp);
    if (fx.money) s.money = Math.max(0, s.money + fx.money);
    if (fx.injury) s.injury = Math.max(0, s.injury + fx.injury);
    if (fx.ban) s.ban = Math.max(0, s.ban + fx.ban);
    if (fx.stock) s.flags.stockAdj = (s.flags.stockAdj || 0) + fx.stock;
    if (fx.edge) s.bonusEdge = (s.bonusEdge || 0) + fx.edge;
    ["ol", "wr", "coach", "team"].forEach(function (k) { if (fx[k]) { Life.ensure(s); Life.chemFx(s, k, fx[k]); } });
    if (fx.char && fx.char <= -6) s.flags.scandal = true;
  }

  function queueScoutTalk(s) {
    var q = shuffle(s, interviewPool(s))[0];
    s.queue.push({ k: "scout", team: pick(s, D.NFL).uid, q: D.INTERVIEW.indexOf(q) });
  }

  /* ---------- games ---------- */
  /* Carries and yards by speed (1-7 pips). Dual threats get designed runs, most of all in college. */
  function rushing(s, speed, dual, extra, power) {
    var college = isCollege(s);
    var plan = [0, 1, 1, 2, 3, 4, 5, 6][speed] + (dual ? 5 : 0);
    var att = Math.max(0, Math.round(plan * (college ? 1.05 : 0.72)) + ri(s, -1, 2));
    var per = clamp((college ? 2.4 : 2.5) + (speed - 3) * 0.65 + (dual ? 0.5 : 0) + (power - 5) * 0.12 + gauss(s) * 1.8, -1.5, 12);
    var yds = Math.round(att * per * (per > 0 ? 1 + 0.08 * (extra || 0) : 1));
    var odds = att * (college ? 0.036 : 0.032) * speed / 6;
    var td = (chance(s, Math.min(0.7, odds)) ? 1 : 0) + (chance(s, clamp(odds - 0.35, 0, 0.45)) ? 1 : 0);
    return { att: att, yds: att ? yds : 0, td: att ? td : 0 };
  }

  /* Strength and stamina keep a quarterback healthy: this scales every injury chance. */
  function durability(s) { return clamp((1.55 - (s.rb.pow + s.rb.sta) * 0.05) * (s.life ? Life.mods(s).inj : 1), 0.5, 1.6); }
  function injuryRisk(s) { var d = durability(s); return d <= 0.75 ? "Low" : d <= 1.05 ? "Average" : d <= 1.25 ? "High" : "Very high"; }

  function simStats(s, qbOvr, spd, oppDef, off, energy, mine) {
    var ref = isCollege(s) ? 70 : 80;
    var week = (mine && s.wk) || { film: 0, run: 0 };
    var fc = week.focus || "balanced";
    var perf = clamp(65 + (qbOvr - ref) * 1.35 - (oppDef - ref) * 0.45 + (off - ref) * 0.2 - Math.max(0, 50 - energy) * 0.22 + week.film * 1.5 + (week.edge || 0) * 2.2 + gauss(s) * 10, 15, 105);
    var dual = !!mine && s.arch === "dual";
    var att = ri(s, 24, 38) - (dual ? 4 : 0);
    var pct = clamp(0.4 + perf * 0.0034 + gauss(s) * 0.04 + (fc === "short" ? 0.03 : 0), 0.32, 0.84);
    var cmp = Math.round(att * pct);
    var yds = Math.max(0, Math.round(att * clamp((isCollege(s) ? 2.7 : 2.5) + perf * 0.066 + gauss(s) * 0.7, 3.2, 12.5) * (fc === "air" ? 1.07 : fc === "short" ? 0.93 : fc === "control" ? 0.95 : 1)));
    var tdRate = clamp((perf - 33) * (isCollege(s) ? 0.0018 : 0.0014), 0.004, 0.115);
    var intRate = clamp(0.078 - perf * 0.0008, 0.004, 0.09) * (mine ? clamp(1 - (s.rb.iq - 6) * 0.05, 0.75, 1.3) * (1 - 0.08 * (week.mind || 0)) * (fc === "air" ? 1.15 : fc === "control" ? 0.78 : 1) : 1);
    var td = 0, picks = 0, i;
    for (i = 0; i < att; i++) { if (chance(s, tdRate)) td++; else if (chance(s, intRate)) picks++; }
    td = Math.min(td, cmp);
    var run = rushing(s, clamp(Math.round(spd * 7 / 99), 1, 7), dual, week.run + (fc === "ground" ? 1 : 0), mine ? s.rb.pow : 5);
    var ratt = run.att, ryds = run.yds, rtd = run.td;
    return { perf: perf, q: { att: att, cmp: cmp, yds: yds, td: td, int: picks, ratt: ratt, ryds: ryds, rtd: rtd, fum: chance(s, 0.07) ? 1 : 0 } };
  }

  function simScore(s, g, perf, q) {
    var me = myStrength(s);
    var base = isCollege(s) ? 3 : 0;
    var my = Math.round(19.5 + base + (me.off - g.def) * 0.45 + (perf - 65) * 0.3 + gauss(s) * 6);
    my = Math.max(my, (q.td + q.rtd) * 7 + (chance(s, 0.5) ? 3 : 0), 0);
    var their = Math.max(0, Math.round(23 + base + (g.off - me.def) * 0.6 + (q.int - 1) * 2 + gauss(s) * 8));
    if (my === their) { if (chance(s, 0.5)) my += 3; else their += 3; }
    return [my, their];
  }

  /* Result of a game the player does not control. */
  function simGame(s) {
    var g = currentGame(s), st = status(s), me = myStrength(s);
    if (st === "starter") {
      var mine = simStats(s, ovr(s) - Injury.ovrPenalty(s), s.attr.spd, g.def, me.off, s.energy, true);
      var sc = simScore(s, g, mine.perf, mine.q);
      return { my: sc[0], opp: sc[1], qb: mine.q, started: true };
    }
    var other = s.rival.injured > 0 ? s.third : s.rival;
    var his = simStats(s, other.ovr, 60, g.def, me.off, 90);
    var score = simScore(s, g, his.perf, his.q);
    var res = { my: score[0], opp: score[1], qb: null, started: false, other: his.q };
    if (st === "backup" && !onSquad(s)) {
      var rank = depth(s);
      var hurt = chance(s, rank <= 2 ? 0.045 : 0.01);
      if (hurt || (res.my - res.opp >= 17 && chance(s, rank <= 2 ? 0.75 : 0.2))) {
        var relief = simStats(s, ovr(s), s.attr.spd, g.def - (hurt ? 0 : 6), me.off, 90, true);
        var frac = hurt ? 0.55 : 0.28;
        var q = relief.q;
        Object.keys(q).forEach(function (k) { q[k] = Math.round(q[k] * frac); });
        q.cmp = Math.min(q.cmp, q.att); q.td = Math.min(q.td, q.cmp);
        res.qb = q; res.relief = hurt ? "injury" : "mopup";
        res.my = Math.max(res.my, (q.td + q.rtd) * 7);
        if (res.my === res.opp) res.my += 3;
      }
    }
    return res;
  }

  function addStats(t, q) {
    ["att", "cmp", "yds", "td", "int", "ratt", "ryds", "rtd", "fum"].forEach(function (k) { t[k] += q[k] || 0; });
  }
  function addRecord(t, my, opp) { if (my > opp) t.w++; else if (my < opp) t.l++; else t.t++; }

  function finishGame(s, res, played, fast) {
    var g = currentGame(s), st = status(s), notes = [];
    var won = res.my > res.opp, tie = res.my === res.opp;
    var postG = !!s.post; // playoff games are tracked apart from the regular season
    if (postG) { s.season.pst = s.season.pst || emptyStats(); addRecord(s.season.pst, res.my, res.opp); }
    else addRecord(s.season, res.my, res.opp);
    var grade = null, xpGot = 0;
    var career = isCollege(s) ? s.college : s.nfl;

    if (res.qb) {
      grade = gameGrade(res.qb, won, isCollege(s));
      if (res.started) grade = clamp(grade + Life.mods(s).grade, 0, 100);
      Life.gameResult(s, won, res.started);
      (postG ? [s.season.pst, career.post || (career.post = emptyStats())] : [s.season.stats, career]).forEach(function (t) {
        t.g++; addStats(t, res.qb);
        if (res.started) { t.gs++; addRecord(t, res.my, res.opp); }
      });
      if (res.started) {
        var lvl = Rec.levelOf(s);
        Rec.game(s, lvl, res.qb, "vs " + oppName(g), recordMail(s));
      }
      if (res.started) { s.season.grades.push(grade); s.form.push(grade); if (s.form.length > 5) s.form.shift(); }
      var swing = clamp((grade - 63) * (res.started ? 0.18 : 0.28), res.started ? -8 : -3, 10);
      s.trust = clamp(s.trust + swing, 0, 100);
      s.pop = clamp(s.pop + (grade - 62) * 0.07 + (won && res.started ? 0.8 : 0), 0, 100);
      var earned = res.started ? clamp(Math.round((grade - 35) * 1.6), 15, 110) + (won ? 15 : 0) : 20;
      xpGot = addXP(s, earned * (played ? 1.2 : 1) * Staff.devBonus(s));
      s.energy = clamp(s.energy - (res.started ? 10 : 3), 0, 100);
      if (res.relief === "injury") {
        s.rival.injured = ri(s, 1, 3);
        notes.push(s.rival.name + " got hurt and you finished the game. You start while he's out.");
      }
      if (res.relief === "mopup") notes.push("You got mop-up snaps late.");
    } else {
      xpGot = addXP(s, 10);
      if (st === "banned") notes.push("You were ineligible.");
      else if (st === "injured") notes.push("You were out injured.");
      else notes.push("You watched from the sideline.");
    }

    /* The other quarterback's week. */
    if (!res.started && res.other) {
      var rg = gameGrade(res.other, won, isCollege(s));
      s.rival.form.push(rg); if (s.rival.form.length > 5) s.rival.form.shift();
      s.rival.trust = clamp(s.rival.trust + (rg - 63) * 0.15, 20, 90);
    }

    if (s.ban > 0) s.ban--;
    if (res.started && res.qb) {
      var worse = Injury.played(s, mailer(s));
      if (worse && worse.perm && s.rb[worse.perm] > 1) { s.rb[worse.perm]--; s.max[worse.perm] = Math.max(s.rb[worse.perm], s.max[worse.perm] - 1); sync(s); notes.push("The injury left a mark: " + Injury.ATTR[worse.perm] + " -1."); }
      if (worse) notes.push("You made the injury worse: " + worse.games + " more game" + (worse.games > 1 ? "s" : "") + " out.");
    }
    if (s.injury > 0) s.injury--;
    else if (s.rival.injured > 0 && res.relief !== "injury") s.rival.injured--;
    Injury.tick(s, mailer(s));

    if (res.started) {
      var risk = (s.wk ? 1 - 0.2 * s.wk.lift : 1) * 0.016 + (s.energy < 30 ? 0.07 : 0) + (res.qb.ratt > 9 ? 0.012 : res.qb.ratt > 5 ? 0.006 : 0) + (isCollege(s) ? 0 : Math.max(0, s.age - 32) * 0.004);
      risk *= durability(s);
      if (res.injured || chance(s, Injury.risk(risk, res.hits))) {
        Injury.hurt(s, { ratt: res.qb.ratt, hits: res.hits, type: res.injured && res.injured.type, games: res.injured && res.injured.games }, mailer(s));
        notes.push("INJURY: " + s.inj.name + ". You will miss " + s.injury + " game" + (s.injury > 1 ? "s" : "") + (s.inj.pt ? " unless you play through it." : "."));
        s.flags.newInjury = true;
      }
    }

    if (!s.post) {
      L.ensure(s);
      L.playWeek(s, { game: g, my: res.my, their: res.opp, qb: res.qb, other: res.other });
    }
    var line = [g.label, (g.home ? "vs " : "at ") + oppName(g), (won ? "W " : tie ? "T " : "L ") + res.my + "-" + res.opp, grade === null ? "-" : letter(grade)];
    s.season.results.push(line);
    mail(s, "Team", (won ? "W " : tie ? "T " : "L ") + res.my + "-" + res.opp + " " + (g.home ? "vs " : "at ") + oppName(g), g.label + ". " + (res.qb ? "Your line: " + statLine(res.qb) + ". Grade " + letter(grade) + "." : "You did not play."), "game");

    var blocks = [
      { t: "big", text: (won ? "WIN " : tie ? "TIE " : "LOSS ") + res.my + " - " + res.opp, tone: won ? "good" : "bad" },
      { t: "text", text: (g.home ? "vs " : "at ") + oppName(g) + (played ? " (you played it)" : "") }];
    if (res.qb) blocks.push({ t: "kv", rows: [["Your line", statLine(res.qb)], ["Passer rating", passerRating(res.qb).toFixed(1)], ["Game grade", letter(grade) + " (" + grade + ")"]] });
    else if (res.other) blocks.push({ t: "kv", rows: [["Starting QB", statLine(res.other)]] });
    blocks.push({ t: "xp", level: s.xl, have: s.xp, need: xpNeeded(s), got: xpGot });
    if (notes.length) blocks.push({ t: "text", text: notes.join(" ") });
    if (!fast) {
      s.queue.push({ k: "msg", title: g.label + " Final", blocks: blocks });
      if (res.started && chance(s, 0.22)) {
        var opts = [];
        D.PRESS.forEach(function (p, i) { if (p.when === "any" || (p.when === "win") === won) opts.push(i); });
        s.queue.push({ k: "press", i: pick(s, opts) });
      }
    }
    if (g.rivalry && res.started && won) s.pop = clamp(s.pop + 6, 0, 100);
    /* the career layer: rivals, race, deals, highlights, health */
    if (g.rival && !g.bye) Rivals.result(s, g.opp, res.my, res.opp, s.calYear, mailer(s));
    if (res.started && res.qb) {
      Staff.bond(s, grade);
      OffField.repGame(s, grade, won, !!g.rival || !!s.post);
      HL.add(s, res.highlights, { year: s.calYear, level: s.level, opp: oppName(g), my: res.my, their: res.opp, big: !!g.rival || !!s.post, played: !!played }, res.qb);
    }
    if (!s.post) {
      Awards.week(s, { started: !!res.started, grade: grade || 0, won: won, qb: res.qb }, mailer(s));
      if (isCollege(s) && s.year >= 2 && res.started) Awards.logStock(s, stock(s), projectedPick(stock(s)), (won ? "W " : "L ") + res.my + "-" + res.opp + " " + letter(grade));
    }
    if (res.started && !s.post && s.season.l >= s.season.w + 3 && s.week >= 4 && s.season.results.length >= 3 && /^L/.test(String(s.season.results[s.season.results.length - 1][2])) && /^L/.test(String(s.season.results[s.season.results.length - 2][2])))
      Staff.midseason(s, isCollege(s) ? "college" : "pro", myTeamName(s), true, mailer(s));
    if (!fast) {
      if (Injury.needsDecision(s)) s.queue.push({ k: "inj" });
      if (res.started && !s.post) {
        var mi = OffField.mediaItem(s, { big: !!g.rival, hot: grade >= 85, cold: grade < 50 });
        if (mi) s.queue.push(mi);
      }
    } else Injury.decided(s);
    advanceCalendar(s, won);
  }

  function advanceCalendar(s, won) {
    if (s.post) return advancePostseason(s, won);
    s.week++;
    if (isCollege(s) && s.week === 6 && !s.midtermDone) s.queue.push({ k: "exam", kind: "midterm" });
    if (isCollege(s) && s.year >= 3 && (s.week === 4 || s.week === 10)) queueMock(s);
    if (s.week >= s.schedule.length) {
      if (isCollege(s)) s.queue.push({ k: "exam", kind: "finals" });
      else startNflPlayoffs(s);
    } else s.phase = "week";
  }

  /* ---------- postseason ---------- */
  function startCollegePostseason(s) {
    L.ensure(s);
    var conf = college(s.school.name).conf, top = L.groupTable(s, conf).slice(0, 2).map(function (t) { return t.id; });
    if (top.indexOf(s.school.name) >= 0 && s.season.l <= 4) {
      var opp = top.filter(function (n) { return n !== s.school.name; })[0];
      s.post = { type: "conf", game: collegeGame(s, opp, "Conference Title") };
      s.phase = "week";
      s.queue.push({ k: "msg", title: "Title Game Bound", blocks: [{ t: "text", text: s.school.name + " is headed to the " + conf + " championship against " + opp + "." }] });
    } else selection(s);
  }
  function teamRank(s) { L.ensure(s); return L.rankOf(s); }
  /* A ranked opponent for the postseason, from a slice of the poll. */
  function rankedOpp(s, from, to, beaten) {
    var pool = L.rankings(s).slice(from, to).map(function (t) { return t.id; })
      .filter(function (n) { return n !== s.school.name && (beaten || []).indexOf(n) < 0; });
    return pool.length ? pick(s, pool) : L.rankings(s).filter(function (t) { return t.id !== s.school.name; })[0].id;
  }
  /* The 12 team College Football Playoff: the five highest ranked conference champions get bids,
     seven at-large teams fill the rest, and the four best champions earn byes. */
  function cfpField(s) {
    var rk = L.rankings(s), pos = {}, ids = rk.map(function (t) { return t.id; });
    ids.forEach(function (id, i) { pos[id] = i; });
    var champs = [];
    L.groups(s).forEach(function (c) {
      var tb = L.groupTable(s, c).filter(function (t) { return pos[t.id] !== undefined; });
      if (!tb.length) return;
      var lead = tb[0].id;
      if (c === college(s.school.name).conf) {
        if (s.season.confChamp) lead = s.school.name;
        else if (s.season.confLost) lead = s.season.confLost;
      }
      champs.push(lead);
    });
    champs.sort(function (a, b) { return pos[a] - pos[b]; });
    var five = champs.slice(0, 5), field = five.slice();
    ids.forEach(function (id) { if (field.length < 12 && field.indexOf(id) < 0) field.push(id); });
    var byes = five.slice(0, 4);
    var rest = field.filter(function (id) { return byes.indexOf(id) < 0; }).sort(function (a, b) { return pos[a] - pos[b]; });
    return { field: byes.concat(rest), champs: five };
  }
  /* Bracket slots in tree order. Neighbouring slots meet. A pair {a,b} is a first round game. */
  function bracketSlots(f) {
    if (f.length === 12) return [f[0], { a: f[7], b: f[8] }, f[3], { a: f[4], b: f[11] }, f[2], { a: f[5], b: f[10] }, f[1], { a: f[6], b: f[9] }];
    if (f.length === 8) return [f[0], f[7], f[3], f[4], f[2], f[5], f[1], f[6]];
    return [f[0], f[3], f[1], f[2]];
  }
  function simWinner(s, a, b) {
    var x = L.strength(s, a), y = L.strength(s, b);
    var d = (x.off + x.def - y.off - y.def) / 2;
    return chance(s, 1 / (1 + Math.exp(-d / 6))) ? a : b;
  }
  function mySlot(slots, me) {
    for (var i = 0; i < slots.length; i++) if (slots[i] === me || (slots[i] && slots[i].a && (slots[i].a === me || slots[i].b === me))) return i;
    return -1;
  }
  /* Settles every first round game I'm not in. With `won`, mine too. */
  function settlePairs(s, p, won) {
    p.slots = p.slots.map(function (x) {
      if (!x || !x.a) return x;
      var mine = x.a === p.me || x.b === p.me;
      return mine ? (won ? p.me : x) : simWinner(s, x.a, x.b);
    });
  }
  function bracketOpp(s, p) {
    var i = mySlot(p.slots, p.me), x = p.slots[i];
    if (x && x.a) return x.a === p.me ? x.b : x.a;
    return p.slots[i ^ 1];
  }
  function nextBracketGame(s, p) {
    p.game = collegeGame(s, bracketOpp(s, p), p.rounds[p.idx]);
  }
  function selection(s) {
    var rank = teamRank(s), tier = D.TIERS[L.tierOf(s)], me = s.school.name, field = null, champs = [];
    if (tier.id === "d1") { var c = cfpField(s); field = c.field; champs = c.champs; }
    else if (rank <= tier.field) field = L.rankings(s).slice(0, tier.field).map(function (t) { return t.id; });
    var seed = field ? field.indexOf(me) + 1 : 0;
    if (seed) {
      var rounds = tier.rounds, idx = seed <= tier.bye ? 1 : 0, left = rounds.length - idx;
      s.post = { type: "playoff", rounds: rounds, idx: idx, beaten: [], seed: seed, field: field, champs: champs, me: me, slots: bracketSlots(field) };
      if (idx) settlePairs(s, s.post, false);
      nextBracketGame(s, s.post);
      s.phase = "week";
      var nm = tier.id === "d1" ? "College Football Playoff" : "playoff";
      s.queue.push({ k: "msg", title: tier.id === "d1" ? "CFP Selection" : "Playoff Selection", blocks: [{ t: "big", text: "No. " + seed + " seed" }, { t: "text", text: (idx ? "You earned a first round bye in the " + nm + ". Win " : "You're in the " + nm + " field. Win ") + (left === 1 ? "one" : left === 2 ? "two" : left === 3 ? "three" : "four") + " and you're national champions." }] });
    } else if (s.season.w >= tier.bowl) {
      var bowl = pick(s, ["Sunshine Bowl", "Pioneer Bowl", "Liberty Lake Bowl", "Copper Canyon Bowl", "Harbor Bowl"]);
      s.post = { type: "bowl", game: collegeGame(s, rankedOpp(s, Math.max(tier.field, rank - 8), Math.max(tier.field + 12, rank + 8)), bowl) };
      s.phase = "week";
      s.queue.push({ k: "msg", title: "Bowl Bound", blocks: [{ t: "text", text: "You're ranked #" + rank + (tier.id === "d1" ? ", just outside the playoff," : "") + " and going to the " + bowl + "." }] });
    } else endSeason(s);
  }
  function startNflPlayoffs(s) {
    L.ensure(s);
    var conf = nflTeam(s.teamUid).conf, field = L.seeds(s, conf).slice(0, 7).map(function (t) { return t.id; });
    var seed = field.indexOf(s.teamUid) + 1;
    if (seed) {
      var rounds = ["Wild Card", "Divisional Round", "Conference Title", "Retro Bowl"];
      var idx = seed === 1 ? 1 : 0;
      s.post = { type: "nfl", rounds: rounds, idx: idx, seed: seed, field: field, beaten: [] };
      s.post.game = playoffOpp(s, rounds, idx, []);
      s.phase = "week";
      s.queue.push({ k: "msg", title: "Playoffs!", blocks: [{ t: "big", text: "No. " + seed + " seed" }, { t: "text", text: idx ? "You clinched a first round bye. Three wins from a ring." : "You're in. Four wins from a ring." }] });
    } else endSeason(s);
  }
  function playoffOpp(s, rounds, idx, beaten) {
    L.ensure(s);
    var conf = nflTeam(s.teamUid).conf, pool;
    if (idx === 3) pool = L.seeds(s, 1 - conf).slice(0, 5).map(function (t) { return t.id; });
    else {
      var field = s.post && s.post.field || L.seeds(s, conf).slice(0, 7).map(function (t) { return t.id; });
      var seed = field.indexOf(s.teamUid) + 1;
      pool = idx === 0 && seed > 1 ? [field[8 - seed]] : field.slice();
      pool = pool.filter(function (u) { return u !== s.teamUid && beaten.indexOf(u) < 0; });
      if (!pool.length) pool = field.filter(function (u) { return u !== s.teamUid && beaten.indexOf(u) < 0; });
    }
    return nflGame(s, pick(s, pool), rounds[idx]);
  }
  function advancePostseason(s, won) {
    var p = s.post;
    if (p.type === "conf") {
      if (won) { s.season.confChamp = true; s.awards.push(s.calYear + " Conference Champion"); }
      else s.season.confLost = p.game.opp;
      s.post = null; return selection(s);
    }
    if (p.type === "bowl") { if (won) s.season.bowlWin = p.game.label; return endSeason(s); }
    if (!won) return endSeason(s);
    if (p.idx >= p.rounds.length - 1) {
      s.season.champion = true;
      s.awards.push(s.calYear + (p.type === "nfl" ? " Retro Bowl Champion" : " National Champion"));
      s.flags.champ = true;
      var last = s.season.results[s.season.results.length - 1];
      if (p.type === "nfl" && last && (last[3] === "A" || last[3] === "A+")) s.awards.push(s.calYear + " Retro Bowl MVP");
      return endSeason(s);
    }
    p.idx++;
    if (p.type === "nfl") { p.beaten.push(p.game.opp); p.game = playoffOpp(s, p.rounds, p.idx, p.beaten); }
    else {
      p.beaten = (p.beaten || []).concat(p.game.opp);
      if (p.slots) {
        if (p.slots.some(function (x) { return x && x.a; })) settlePairs(s, p, true);
        else { p.slots = [0, 1, 2, 3, 4, 5, 6, 7].slice(0, p.slots.length / 2).map(function (k) { var a = p.slots[2 * k], b = p.slots[2 * k + 1]; return a === p.me || b === p.me ? p.me : simWinner(s, a, b); }); }
        nextBracketGame(s, p);
      } else p.game = collegeGame(s, rankedOpp(s, 0, Math.min(8, D.TIERS[L.tierOf(s)].field), p.beaten), p.rounds[p.idx]);
    }
    s.phase = "week";
  }

  /* ---------- season end ---------- */
  function seasonGrade(s) { return s.season.grades.length ? Math.round(avg(s.season.grades)) : 0; }
  function endSeason(s) {
    var st = s.season.stats, grade = seasonGrade(s), won = [];
    function award(n) { won.push(n); s.awards.push(s.calYear + " " + n); }
    var raceEnd = Awards.finish(s, { champion: !!s.season.champion, confChamp: !!s.season.confChamp, bowlWin: !!s.season.bowlWin }, mailer(s));
    var lvl = isCollege(s) ? "college" : "pro";
    Awards.honors(s, lvl, { grade: grade, st: st, wins: s.season.w, rank: s.race ? s.race.rank : 99, raceWin: !!(raceEnd && raceEnd.you), year: s.year, year2: s.calYear }).forEach(award);
    if (isCollege(s)) { if (cumGpa(s) >= 3.5 && st.gs >= 6) award("Academic All-American"); }
    else s.money += OffField.income(s, s.contract.salary);
    s.history.push({ year: s.calYear, level: s.level, yr: s.year, team: myTeamName(s), rec: s.season.w + "-" + s.season.l + (s.season.t ? "-" + s.season.t : ""),
      gs: st.gs, yds: st.yds, td: st.td, int: st.int, ryds: st.ryds, rtd: st.rtd, grade: grade, ovr: ovr(s), post: s.season.pst && s.season.pst.g ? s.season.pst : null,
      cmp: st.cmp, att: st.att, g: st.g });
    var rl = Rec.levelOf(s);
    Rec.season(s, rl, st, recordMail(s));
    Rec.career(s, rl, isCollege(s) ? s.college : s.nfl, recordMail(s));
    if (st.att > 80 && st.int / st.att > 0.035) s.flags.picks = true;
    if (isCollege(s) && st.gs < 4) s.flags.backup = true;

    var blocks = [
      { t: "big", text: s.season.w + "-" + s.season.l, tone: s.season.w > s.season.l ? "good" : "bad" },
      { t: "kv", rows: [["Starts", String(st.gs)], ["Passing", st.cmp + "/" + st.att + ", " + st.yds + " yds"], ["TD / INT", st.td + " / " + st.int], ["Rushing", st.ryds + " yds, " + st.rtd + " TD"], ["Season grade", grade ? letter(grade) + " (" + grade + ")" : "-"], ["Overall", String(ovr(s))]] }];
    if (s.season.champion) blocks.unshift({ t: "big", text: isCollege(s) ? "NATIONAL CHAMPIONS!" : "RETRO BOWL CHAMPIONS!", tone: "gold" });
    if (s.season.bowlWin) blocks.push({ t: "text", text: "You won the " + s.season.bowlWin + "." });
    if (won.length) blocks.push({ t: "text", text: "Awards: " + won.join(", ") });
    s.queue.push({ k: "msg", title: s.calYear + " Season Review", blocks: blocks });
    s.post = null;
    s.season.done = true;
    s.phase = isCollege(s) ? "offseason" : "nflOffseason";
  }

  /* Junior college is two years. Then you have to move on to a four year school. */
  function mustTransfer(s) { return isCollege(s) && L.tierOf(s) === "juco" && s.year >= 2; }

  /* ---------- college offseason ---------- */
  function spring(s, focus) {
    var cfg = { books: { boost: 1.0, gpa: 0.55, text: "Hit the books" }, balanced: { boost: 2.0, gpa: 0, text: "Balanced" }, ball: { boost: 3.0, gpa: -0.55, text: "Football first" } }[focus];
    addXP(s, cfg.boost * 150);
    var g = clamp(gpa(s) + cfg.gpa + gauss(s) * 0.25, 0, 4);
    s.gpaHist.push(g);
    var text = "Spring semester GPA: " + g.toFixed(2) + ".";
    /* Real programs hand out tutors and probation long before a suspension. Losing a starter takes a collapse. */
    if (g >= 2.3) s.flags.probation = false;
    if (g < 2) {
      s.flags.lowGpa = true;
      if (g < 1.4 && s.flags.probation) { s.ban = Math.max(s.ban, 2); text += " After a second collapse you are ruled ineligible for the first 2 games of next season."; }
      else if (s.flags.probation && g < 1.7) { s.ban = Math.max(s.ban, 1); text += " Still on academic probation, you sit out the season opener."; }
      else { s.flags.probation = true; text += " You're placed on academic probation. The staff assigns a tutor. Another bad semester would cost you games."; addGrades(s, 4); }
    }
    s.year++; s.calYear++; s.age++;
    progressRoom(s);
    newClasses(s);
    s.queue.push({ k: "msg", title: "Spring Report", blocks: [{ t: "big", text: "Overall " + ovr(s) }, { t: "text", text: text }] });
    breakout(s, focus === "ball" ? 0.05 : 0);
    startSeason(s);
  }

  function progressRoom(s) {
    var c = college(s.school.name), p = c.prestige, shift = D.TIERS[L.tierOf(s)].shift;
    var news = [], keep = [];
    others(s).forEach(function (r) {
      r.yr++; r.ovr = Math.min(r.pot, r.ovr + (r === s.rival ? ri(s, 1, 5) : ri(s, 2, 6)));
      if (r.yr > 4) news.push(r.name + " graduated.");
      else if ((r === s.rival && s.starter && chance(s, 0.4)) || (r !== s.rival && r.yr >= 2 && chance(s, 0.15))) news.push(r.name + " entered the transfer portal.");
      else keep.push(r);
    });
    var target = 2 + (p >= 4 ? 2 : p === 3 ? 1 : chance(s, 0.4) ? 1 : 0);
    var lvl = [0, 52, 58, 62, 66, 72][p] - shift;
    while (keep.length < target) { var nr = makeRecruit(s, lvl + ri(s, -5, 3)); keep.push(nr); }
    if (chance(s, 0.25)) {
      var star = makeRecruit(s, [0, 56, 62, 68, 74, 78][p] - shift + ri(s, -2, 5));
      news.push(star.name + " (" + Math.round(star.ovr) + " OVR) joined the QB room. Competition!");
      keep.push(star);
    }
    keep.forEach(function (r) { if (r.yr === 1 && !r.fresh) r.fresh = 1; });
    var sorted = keep.sort(function (a, b) { return rivalEval(b) - rivalEval(a); });
    /* a crowded room sheds its bottom man */
    if (sorted.length > target + 1) news.push(sorted.pop().name + " left the program.");
    s.rival = sorted[0]; s.rival.trust = Math.max(s.rival.trust, 50);
    s.third = sorted[1]; s.extra = sorted.slice(2);
    var base = L.baseOf(college(s.school.name));
    s.school.off = clamp(s.school.off + ri(s, -4, 4), base - 7, base + 6);
    s.school.def = clamp(s.school.def + ri(s, -4, 4), base - 7, base + 6);
    news.forEach(function (n) { mail(s, "Quarterbacks coach", Inbox.subjectOf(n), n, "school"); });
  }

  /* ---------- draft ---------- */
  var STOCK_PICK = [[96, 1], [92, 3], [89, 8], [86, 18], [83, 32], [79, 55], [75, 90], [71, 130], [67, 175], [63, 224], [56, 330]];
  /* Scouts care most about what you did on the field, and recently. */
  function stockInfo(s) {
    var notes = [];
    var starts = s.college.gs;
    var done = s.history.filter(function (h) { return h.level === "college"; });
    var graded = done.filter(function (h) { return h.gs > 0; });
    var sum = 0, n = 0;
    graded.forEach(function (h) { sum += h.grade * h.gs; n += h.gs; });
    var live = isCollege(s) && s.season && !s.season.done;
    if (live) { s.season.grades.forEach(function (g) { sum += g; n++; }); }
    var prod = n ? (sum / n - 66) * 0.4 * clamp(n / 14, 0, 1) * ({ d1: 1, d2: 0.75, juco: 0.55 }[L.tierOf(s)] || 1) : 0; // big numbers against weaker teams impress scouts less
    var exp = Math.min(starts, 36) * 0.1 - Math.max(0, 10 - starts) * 1.0;
    if (starts < 6) notes.push("Scouts have barely seen you play");
    /* Playing time in the last two seasons. An unplayed year in progress is projected. */
    var recent = done.length ? done[done.length - 1].gs : 0, cur = 0;
    if (live) {
      var played = s.week, total = s.schedule ? s.schedule.length : 12;
      cur = played >= 4 ? s.season.stats.gs / played * total : (s.starter ? total - 1 : 2);
    }
    var gsRecent = (live ? cur + recent : recent + (done.length > 1 ? done[done.length - 2].gs : 0));
    var bench = 0;
    if (s.year >= 3 && gsRecent < 9) {
      bench = Math.min(11, (9 - gsRecent) * 1.2);
      notes.push(gsRecent < 4 ? "You have been a backup. Teams want a quarterback who plays" : "Little recent playing time hurts you");
    }
    var awards = 0;
    s.awards.forEach(function (a) {
      if (/Golden Arm/.test(a)) awards += 3.5; else if (/All-American/.test(a) && !/Academic/.test(a)) awards += 1.8;
      else if (/National Champion/.test(a)) awards += 1.5; else if (/All-Conference|Freshman|Academic/.test(a)) awards += 0.5;
    });
    if (s.flags.scandal) notes.push("Character concerns");
    if (L.tierOf(s) !== "d1") notes.push("Smaller program: fewer scouts watching");
    var v = rawOvr(s) * 0.58 + s.pot * 0.36 + prod + exp - bench + Math.min(awards, 8) + (s.char - 60) * 0.07 + (s.pop - 50) * 0.015 +
      (college(s.school.name).prestige - 3) * 0.6 + (s.flags.stockAdj || 0) + OffField.stockBonus(s) - D.TIERS[L.tierOf(s)].stock - 10;
    return { v: v, notes: notes };
  }
  function stock(s) { return stockInfo(s).v; }
  function projectedPick(v) { return Math.round(lerpTable(STOCK_PICK, v)); }
  function roundOf(pickNo) { return Math.ceil(pickNo / 32); }
  function projectionText(pickNo) {
    if (pickNo > 240) return "Undrafted";
    if (pickNo <= 5) return "Top 5 pick";
    if (pickNo <= 32) return "Round 1 (picks " + Math.max(1, pickNo - 5) + "-" + Math.min(32, pickNo + 5) + ")";
    if (pickNo > 224) return "Round 7 or undrafted";
    var r = roundOf(pickNo);
    return "Round " + r + (pickNo % 32 > 24 && r < 7 ? "-" + (r + 1) : "");
  }

  function makeClass(s) {
    var used = {};
    s.qbClass = [];
    for (var i = 0; i < 5; i++) {
      var n = randomName(s); if (used[n]) n = randomName(s); used[n] = 1;
      s.qbClass.push({ name: n, school: pick(s, D.COLLEGES.filter(function (c) { return c.prestige >= 2 && (c.tier || "d1") === "d1"; })).name, stock: [86, 81, 76, 71, 65][i] + ri(s, -4, 4) });
    }
  }
  function board(s) {
    if (!s.qbClass || s.qbClassYear !== s.calYear) { s.qbClassYear = s.calYear; makeClass(s); }
    var list = s.qbClass.map(function (q) { return { name: q.name, school: q.school, stock: q.stock }; });
    list.push({ name: s.name.first + " " + s.name.last, school: s.school.name, stock: stock(s), you: true });
    list.sort(function (a, b) { return b.stock - a.stock; });
    return list;
  }
  function boardBlock(s) {
    var list = board(s), hi = -1;
    var rows = list.map(function (q, i) { if (q.you) hi = i; return [String(i + 1), q.name, q.school, projectionText(projectedPick(q.stock)).replace(/ \(.*\)/, "")]; });
    return { t: "table", head: ["QB", "Name", "School", "Projection"], rows: rows, hi: hi };
  }
  function queueMock(s) {
    board(s);
    s.qbClass.forEach(function (q) { q.stock = clamp(q.stock + gauss(s) * 1.6, 58, 92); });
    s.queue.push({ k: "mock" });
  }

  function interviewPool(s) {
    var starts = s.college.gs;
    return D.INTERVIEW.filter(function (q) {
      if (!q.need) return true;
      if (q.need === "backup") return s.flags.backup && starts > 0;
      return !!s.flags[q.need];
    });
  }

  function declare(s) {
    initNflTeams(s);
    board(s);
    s.flags.stockAdj = s.flags.stockAdj || 0;
    s.draft = { step: 0, log: [], teams: [], ti: 0, qi: 0, early: s.year < 4 };
    /* IQ test questions, answers shuffled; index of the right one is stored. */
    s.draft.iq = shuffle(s, D.IQ_TEST.map(function (_, i) { return i; })).slice(0, 3).map(function (i) {
      var order = shuffle(s, [1, 2, 3]);
      if (s.rb.iq >= 8) { var wrong = order.filter(function (k) { return k !== 1; })[0]; order.splice(order.indexOf(wrong), 1); }
      return { i: i, order: order };
    });
    s.phase = "combine";
    if (!OffField.ensure(s).agent && !s.biz.agentAsked) s.queue.push(OffField.agentItem(s));
    s.queue.push({ k: "msg", title: "You Declared!", blocks: [
      { t: "text", text: "College is over. Next: the Scouting Combine, team interviews, and Draft Day." },
      { t: "kv", rows: [["Current projection", projectionText(projectedPick(stock(s)))]] }] });
  }

  function combineDrill(s, how) {
    var step = s.draft.step;
    var key = ["spd", "arm", "acc"][step];
    var allOut = how === "allout";
    var perf = clamp(s.attr[key] + (allOut ? 1 : 0) + gauss(s) * (allOut ? 8 : 3), 20, 99);
    var label = ["40 Yard Dash", "Throw Velocity", "Accuracy Gauntlet"][step];
    var value = [(5.35 - perf * 0.0095).toFixed(2) + " sec", Math.round(42 + perf * 0.19) + " mph", Math.round(clamp(perf * 0.2, 4, 20)) + " / 20"][step];
    var delta = clamp((perf - s.attr[key]) * 0.14 + (perf - 74) * 0.025, -1.6, 1.8);
    s.flags.stockAdj += delta;
    s.draft.log.push([label, value, delta > 0.35 ? "Up" : delta < -0.35 ? "Down" : "Even"]);
    s.draft.step++;
  }
  function combineAnswer(s, choice) {
    var item = s.draft.iq[s.draft.step - 3];
    var right = item.order[choice] === 1;
    s.flags.stockAdj += right ? 0.9 : -0.6;
    s.draft.log.push(["Whiteboard " + (s.draft.step - 2), right ? "Correct" : "Missed", right ? "Up" : "Down"]);
    s.draft.step++;
    if (s.draft.step >= 6) {
      s.queue.push({ k: "msg", title: "Combine Results", blocks: [
        { t: "table", head: ["Drill", "Result", "Stock"], rows: s.draft.log },
        { t: "kv", rows: [["New projection", projectionText(projectedPick(stock(s)))]] }] });
      startInterviews(s);
    }
  }

  var TRAITS = { lead: "leaders", conf: "confidence", humble: "humble players", smart: "football minds", tough: "grinders" };
  function startInterviews(s) {
    var p = projectedPick(stock(s));
    var order = draftOrder(s);
    s.draft.order = order;
    /* Teams picking near the projection that could use a quarterback come calling. */
    var center = (clamp(p, 1, 224) - 1) % 32;
    var cands = order.map(function (uid, i) { return { uid: uid, k: Math.abs(i - center) + (s.teams[uid].qbOvr - 66) * 0.55 + rnd(s) * 6 }; })
      .sort(function (a, b) { return a.k - b.k; }).slice(0, 3);
    s.draft.teams = cands.map(function (c) {
      var fav = pick(s, Object.keys(TRAITS));
      var qs = shuffle(s, interviewPool(s));
      qs.sort(function (a, b) { return (b.need ? 1 : 0) - (a.need ? 1 : 0) + (rnd(s) - 0.5) * 1.5; });
      return { uid: c.uid, fav: fav, score: 0, qs: qs.slice(0, 3).map(function (q) { return { i: D.INTERVIEW.indexOf(q), order: shuffle(s, [0, 1, 2]) }; }) };
    });
    s.draft.ti = 0; s.draft.qi = 0;
    s.phase = "interviews";
  }
  function answerScore(traits, fav) {
    var v = 0;
    Object.keys(traits).forEach(function (t) { v += traits[t] * (t === fav ? 2 : 0.7); });
    return v;
  }
  function interviewAnswer(s, choice) {
    var d = s.draft, team = d.teams[d.ti], item = team.qs[d.qi];
    var ans = D.INTERVIEW[item.i].a[item.order[choice]];
    team.score += answerScore(ans[1], team.fav);
    d.qi++;
    if (d.qi >= team.qs.length) {
      var verdict = team.score >= 13 ? "They love you." : team.score >= 8 ? "Good meeting." : team.score >= 4 ? "They seem unsure." : "That went badly.";
      s.flags.stockAdj += clamp((team.score - 8) * 0.16, -1.2, 1.4);
      s.queue.push({ k: "msg", title: nflTeam(team.uid).name, blocks: [{ t: "big", text: verdict }] });
      d.ti++; d.qi = 0;
      if (d.ti >= d.teams.length) s.phase = "mockFinal";
    }
  }

  function draftOrder(s) {
    return D.NFL.map(function (t) { return { uid: t.uid, k: s.teams[t.uid].off + s.teams[t.uid].def + rnd(s) * 7 }; })
      .sort(function (a, b) { return a.k - b.k; }).map(function (x) { return x.uid; });
  }

  function runDraft(s) {
    var d = s.draft, v = stock(s);
    var target = Math.round(projectedPick(v) * clamp(1 + gauss(s) * 0.12, 0.8, 1.3));
    target = Math.max(1, target);
    var mine = null, team = null;
    /* A team you impressed may jump on you a little early. */
    var fans = d.teams.filter(function (t) { return t.score >= 10 && s.teams[t.uid].qbOvr < 88; });
    fans.forEach(function (t) {
      var slot = d.order.indexOf(t.uid) + 1;
      for (var r = 0; r < 7; r++) {
        var n = r * 32 + slot;
        if (n >= target - 14 && n <= target + 8 && (mine === null || n < mine)) { mine = n; team = t.uid; }
      }
    });
    if (mine === null && target <= 224) {
      for (var n = target; n <= 224; n++) {
        var uid = d.order[(n - 1) % 32];
        if (n <= 64 && s.teams[uid].qbOvr >= 88) continue;
        mine = n; team = uid; break;
      }
    }
    if (mine === null && target <= 250 && chance(s, 0.25)) { mine = ri(s, 193, 224); team = d.order[(mine - 1) % 32]; }
    d.pick = mine; d.team = team; d.round = 0; var worldQbs = null;
    /* Where the other quarterbacks go. */
    var taken = {}; if (mine) taken[mine] = 1;
    d.others = s.qbClass.map(function (q) {
      var n = Math.max(1, Math.round(projectedPick(q.stock) * clamp(1 + gauss(s) * 0.15, 0.7, 1.3)));
      while (taken[n]) n++;
      taken[n] = 1;
      return { name: q.name, school: q.school, pick: n };
    }).filter(function (q) { return q.pick <= 224; }).sort(function (a, b) { return a.pick - b.pick; });
    L.runDraft(s, s.calYear, { userPick: mine || 0, userTeam: team, qbs: d.others }); // the whole class goes to the league
    s.phase = "draftDay";
  }

  /* pick number -> yearly salary in $K */
  var ROOKIE_PAY = [[300, 800], [224, 900], [105, 1200], [64, 1900], [32, 3400], [10, 5800], [1, 10500]];
  function draftNext(s) {
    var d = s.draft;
    d.round++;
    if (d.pick && roundOf(d.pick) === d.round) {
      d.revealed = true;
      s.queue.push({ k: "msg", title: "The Pick Is In", blocks: [
        { t: "big", text: nflTeam(d.team).name.toUpperCase(), tone: "gold" },
        { t: "text", text: "With pick #" + d.pick + " (round " + d.round + "), " + nflTeam(d.team).name + " selects " + s.name.first + " " + s.name.last + ", QB, " + s.school.name + "!" }] });
      var salary = Math.round(lerpTable(ROOKIE_PAY, d.pick));
      joinNfl(s, d.team, { years: 4, salary: salary }, d.pick);
    } else if (d.round >= 7) {
      var sv = stock(s), calls = sv >= 59 ? 3 : sv >= 55.5 ? 2 : sv >= 52 ? 1 : 0;
      if (!calls) {
        s.queue.push({ k: "msg", title: "Undrafted", blocks: [{ t: "text", text: "Seven rounds went by without your name, and the phone never rang. A few teams invited you to a tryout, but nobody offered a contract." }] });
        return springMarket(s);
      }
      s.offers = shuffle(s, D.NFL).filter(function (t) { return s.teams[t.uid].qbOvr < 90; }).slice(0, calls)
        .map(function (t, i) { return (sv < 58 && i === 0) || (calls === 1 && sv < 53.5) ? psOffer(s, t.uid) : { uid: t.uid, years: 2, salary: 780 + ri(s, 0, 120), role: "Camp invite" }; });
      if (sv < 61 && !s.offers.some(function (o) { return o.role === "Practice Squad"; })) s.offers.push(psOffer(s, shuffle(s, D.NFL.filter(function (t) { return s.offers.every(function (o) { return o.uid !== t.uid; }); }))[0].uid));
      s.phase = "udfa";
      s.queue.push({ k: "msg", title: "Undrafted", blocks: [{ t: "text", text: "Seven rounds went by without your name. " + (calls > 1 ? "Then the phone starts ringing." : "One team called with a camp invite. It may be your only shot.") }] });
    }
  }

  /* ---------- NFL ---------- */
  function joinNfl(s, uid, contract, pickNo) {
    var rookie = s.level === "college";
    var adj = null;
    var unlocked = 0;
    if (rookie) { adj = levelAdjust(s, "nfl"); unlocked = pips(s.max) - pips(s.cmax || s.rb); s.cmax = undefined; }
    if (rookie) { s.level = "nfl"; s.year = 1; s.calYear++; s.age++; s.flags = {}; s.gpaHist = []; s.ban = 0; s.injury = 0; s.draftPick = pickNo || 0; s.rk = { y: s.calYear, m: rookieStart(Object.assign({}, s, { level: "nfl", draftPick: pickNo || 0 })) }; s.energy = 90; s.plan = ["film", "pass", "lift"]; s.recentEvents = []; }
    s.teamUid = uid; s.contract = contract;
    var t = s.teams[uid];
    s.rival = { name: t.qb, ovr: t.qbOvr, age: t.qbAge, trust: 60, form: [], injured: 0, pot: t.qbOvr + (t.qbAge < 27 ? 5 : 0) };
    s.third = { name: randomName(s), ovr: ri(s, 62, 69), age: ri(s, 22, 30), trust: 45, form: [], injured: 0, pot: 74 };
    var base = !pickNo ? 32 : pickNo <= 5 ? 62 : pickNo <= 32 ? 55 : pickNo <= 96 ? 46 : 38;
    if (!rookie) base = contract.role === "Starter" ? 66 : contract.role === "Compete" ? 52 : contract.role === "Practice Squad" ? 36 : 42;
    s.trust = base; s.starter = false;
    if (contract.role === "Starter") {
      s.starter = true;
      s.rival = { name: randomName(s), ovr: Math.min(ovr(s) - ri(s, 5, 12), 76), age: ri(s, 23, 34), trust: 45, form: [], injured: 0, pot: 78 };
    }
    startSeason(s);
    if (adj) {
      var pm = rookieMargin(s);
      s.queue.push({ k: "msg", title: "Welcome To The Pros", blocks: [{ t: "big", text: adj[0] + " \u2192 " + adj[1] + " OVR", tone: "gold" },
        { t: "text", text: "Everyone here was a college star, so your ratings drop to match the new level. " + (pm >= 9 ? "You were a late pick and the roster is built around other people: expect the bench, a few snaps, and a long road." : pm >= 6 ? "Rookies rarely start. The speed and the reads take a year to catch up." : pm >= 3 ? "A first-round arm gets a look, but the vet is still the vet." : "You were picked to start, but the game will still be faster than anything you have seen.") }] });
    }
    if (unlocked > 0) {
      s.queue.push({ k: "msg", title: "Pro Coaching", blocks: [{ t: "big", text: unlocked + " NEW LEVELS", tone: "gold" },
        { t: "text", text: "NFL coaches can take you further than college could. Your full potential is now open: earn XP to reach it." }] });
    }
  }

  function nflOffseason(s, focus) {
    var xp = { mind: 320, body: 260, rest: 60 }[focus];
    s.age++; s.year++; s.calYear++;
    addXP(s, xp + ri(s, 0, 60));
    if (focus === "rest") { s.pop = clamp(s.pop + 5, 0, 100); s.energy = 100; }
    breakout(s, focus === "rest" ? 0 : 0.02);
    var notes = [], soft = focus === "rest" ? 0.65 : focus === "body" ? 0.75 : 1;
    if (s.age >= 32) {
      var k = s.age - 31;
      var wear = { spd: (0.9 + k * 0.65) / 14, str: k * 0.1, sta: k * 0.09, pow: k * 0.09, iq: 0, skill: Math.max(0, k - 2) * 0.1 };
      ATTRS.forEach(function (a) { if (s.rb[a] > 1 && chance(s, wear[a] * soft)) s.rb[a]--; });
      ATTRS.forEach(function (a) { s.max[a] = Math.min(s.max[a], s.rb[a] + (k < 3 ? 1 : 0)); });
      sync(s);
      notes.push("Age " + s.age + ": your body is slowing down.");
    }
    if (onSquad(s)) s.psYears = (s.psYears || 0) + 1;
    s.contract.years--;
    tickTeams(s);
    var wasStarter = s.starter;
    var cut = s.contract.years > 0 && ((!wasStarter && ovr(s) < s.rival.ovr - 5 && s.trust < 45 && chance(s, 0.55)) || (s.age >= 35 && ovr(s) < 74 && chance(s, 0.5)));
    /* Update the quarterback room. */
    s.rival.age = (s.rival.age || 28) + 1;
    s.rival.ovr = clamp(s.rival.ovr + (s.rival.age < 27 ? ri(s, 0, 4) : s.rival.age > 33 ? -ri(s, 1, 4) : ri(s, -1, 1)), 60, 95);
    if (wasStarter) {
      var shaky = seasonGradeFromHistory(s) < 63 || s.age >= 35;
      if (shaky && chance(s, 0.55)) {
        s.rival = { name: randomName(s), ovr: ri(s, 72, 82), age: 22, trust: 52, form: [], injured: 0, pot: ri(s, 82, 92) };
        notes.push("Your team drafted " + s.rival.name + " (" + s.rival.ovr + " OVR). You'll have to hold him off.");
      } else if (s.rival.ovr > ovr(s) - 3 && chance(s, 0.6)) {
        s.rival = { name: randomName(s), ovr: ri(s, 64, 75), age: ri(s, 24, 33), trust: 45, form: [], injured: 0, pot: 78 };
      }
    } else if (s.rival.age > 37 || chance(s, 0.12)) {
      notes.push(s.rival.name + " is gone. The job is open.");
      s.rival = { name: randomName(s), ovr: ri(s, 68, 78), age: ri(s, 24, 31), trust: 52, form: [], injured: 0, pot: 82 };
    }
    s.energy = 95;
    if (s.age >= 43) return retire(s, "At " + s.age + ", your body made the decision for you.");
    if (s.contract.years <= 0 || cut) {
      if (cut) notes.push(nflTeam(s.teamUid).name + " released you.");
      return freeAgency(s, notes);
    }
    if (notes.length) s.queue.push({ k: "msg", title: "Offseason News", blocks: [{ t: "text", text: notes.join(" ") }] });
    startSeason(s);
  }
  function tickTeams(s) {
    s.teams.forEach(function (t) {
      t.off = clamp(t.off + ri(s, -2, 2) + (t.off < 3 ? 1 : t.off > 8 ? -1 : 0), 1, 10);
      t.def = clamp(t.def + ri(s, -2, 2) + (t.def < 3 ? 1 : t.def > 8 ? -1 : 0), 1, 10);
      t.qbAge++;
      if (t.qbAge > 34 && chance(s, (t.qbAge - 34) * 0.22)) { t.qb = randomName(s); t.qbOvr = ri(s, 68, 82); t.qbAge = ri(s, 22, 24); }
      else t.qbOvr = clamp(t.qbOvr + ri(s, -2, 2) + (t.qbAge < 27 ? 1 : t.qbAge > 33 ? -2 : 0), 64, 95);
    });
  }
  function seasonGradeFromHistory(s) {
    var h = s.history[s.history.length - 1];
    return h && h.gs ? h.grade : 60;
  }

  function marketValue(s) {
    var h = s.history[s.history.length - 1];
    var perf = h && h.level === "nfl" && h.gs >= 4 ? (h.grade - 66) * 0.4 : -2;
    return ovr(s) + perf - Math.max(0, s.age - 33) * 1.6 + OffField.valueBonus(s);
  }
  /* How badly a team needs a quarterback right now. */
  function qbNeed(s, uid) {
    var t = s.teams[uid];
    return (80 - t.qbOvr) * 0.5 + Math.max(0, t.qbAge - 32) * 1.5 + (t.off + t.def < 8 ? 2 : 0);
  }
  function psOffer(s, uid) {
    return { uid: uid, years: 1, salary: 250 + ri(s, 0, 90), bonus: 0, role: "Practice Squad", need: "Practice squad: no game days, but call-ups happen" };
  }
  function faOffer(s, uid, v, bump) {
    var starterOvr = s.teams[uid].qbOvr, need = qbNeed(s, uid);
    var role = v >= 82 || ovr(s) >= starterOvr + 4 ? "Starter" : ovr(s) >= starterOvr - 4 && v >= 68 ? "Compete" : "Backup";
    var base = v >= 88 ? ri(s, 42000, 60000) : v >= 84 ? ri(s, 34000, 52000) : v >= 75 ? ri(s, 15000, 30000) : v >= 68 ? ri(s, 4000, 11000) : ri(s, 1100, 2400);
    if (role === "Backup") base = Math.min(base, ri(s, 1500, 7000));
    var salary = Math.round(base * clamp(1 + need * 0.018, 0.92, 1.18) * (bump || 1));
    var years = role === "Backup" || s.age >= 35 ? 1 : ri(s, 2, 4);
    var bonus = salary >= 8000 ? Math.round(salary * years * 0.18) : 0;
    return { uid: uid, years: years, salary: salary, bonus: bonus, role: role, need: need > 6 ? "Desperate for a quarterback" : need > 2 ? "Needs help at quarterback" : "Looking for depth" };
  }
  function freeAgency(s, notes) {
    var v = marketValue(s);
    var n = v >= 88 ? 6 : v >= 84 ? 5 : v >= 80 ? 4 : v >= 75 ? 3 : v >= 68 ? 2 : v >= 61 ? 1 : 0;
    var teams = shuffle(s, D.NFL.filter(function (t) { return t.uid !== s.teamUid; }));
    teams.sort(function (a, b) { return qbNeed(s, b.uid) - qbNeed(s, a.uid) + (rnd(s) - 0.5) * 9; });
    s.offers = teams.slice(0, n).map(function (t) { return faOffer(s, t.uid, v); });
    /* Practice squad spots: a way to stay in the league when the active roster is out of reach. */
    var ps = (s.psYears || 0) < 3 && v < 75 ? (v >= 58 ? 2 : v >= 50 ? 1 : 0) : 0;
    teams.slice(n, n + ps).forEach(function (t) { s.offers.push(psOffer(s, t.uid)); });
    if (!s.offers.length) return springMarket(s);
    if (v >= 70 && !/released/.test(notes.join(" "))) { var re = faOffer(s, s.teamUid, v); re.resign = true; re.need = "Your current team"; if (s.starter) re.role = "Starter"; s.offers.unshift(re); }
    s.fa = { waited: false, v: v, asked: {} };
    s.phase = "freeAgency";
    s.queue.push({ k: "msg", title: "Free Agency", blocks: [{ t: "text", text: notes.concat(["You're a free agent. You have " + s.offers.length + (s.offers.length === 1 ? " offer" : " offers") + ". You can negotiate with a team once, or wait for the market to move, but offers can disappear."]).join(" ") }] });
  }
  /* Ask a team for more money. It might say yes, say no, or walk away. */
  function negotiate(s, i) {
    var o = s.offers[i]; if (!o || !s.fa || s.fa.asked[o.uid + ":" + i] || s.phase !== "freeAgency") return;
    s.fa.asked[o.uid + ":" + i] = true;
    var nego = OffField.negotiation(s), odds = 0.5 + qbNeed(s, o.uid) * 0.03 + (o.resign ? 0.08 : 0) + nego.odds;
    var r = rnd(s);
    if (r < odds) { o.salary = Math.round(o.salary * nego.raise); if (o.bonus) o.bonus = Math.round(o.bonus * nego.raise); o.note = "Raised after negotiating."; }
    else if (r > 0.9 && !o.resign) { s.offers.splice(i, 1); s.queue.push({ k: "msg", title: "Offer Pulled", blocks: [{ t: "text", text: nflTeam(o.uid).name + " moved on to another quarterback." }] }); if (!s.offers.length) faFallback(s); }
    else o.note = "They won't budge.";
  }
  /* Hold out: some offers dry up, and a team with a hurt starter might call. */
  function faWait(s) {
    if (!s.fa || s.fa.waited || s.phase !== "freeAgency") return;
    s.fa.waited = true;
    var lost = [];
    s.offers = s.offers.filter(function (o) { if (!o.resign && chance(s, 0.35)) { lost.push(nflTeam(o.uid).name); return false; } return true; });
    var late = [];
    if (chance(s, 0.55)) {
      var used = s.offers.map(function (o) { return o.uid; });
      var pool = D.NFL.filter(function (t) { return t.uid !== s.teamUid && used.indexOf(t.uid) < 0; });
      pool.sort(function (a, b) { return qbNeed(s, b.uid) - qbNeed(s, a.uid) + (rnd(s) - 0.5) * 4; });
      for (var k = 0; k < Math.min(2, pool.length); k++) {
        var o = faOffer(s, pool[k].uid, s.fa.v + 2, 1.1);
        if (chance(s, 0.5)) { o.role = "Starter"; o.need = "Their starter went down in camp"; }
        late.push(o); s.offers.push(o);
      }
    }
    var text = (lost.length ? "Pulled their offers: " + lost.join(", ") + ". " : "") + (late.length ? late.length + " late offers came in." : "No new offers came in.");
    s.queue.push({ k: "msg", title: "A Week Later", blocks: [{ t: "text", text: text }] });
    if (!s.offers.length) faFallback(s);
  }
  function faFallback(s) {
    if (s.fa && s.fa.v >= 61) {
      var teams = shuffle(s, D.NFL.filter(function (t) { return t.uid !== s.teamUid; }));
      s.offers = [{ uid: teams[0].uid, years: 1, salary: 780 + ri(s, 0, 100), bonus: 0, role: "Backup", need: "Camp invite" }];
      if ((s.psYears || 0) < 3) s.offers.push(psOffer(s, teams[1].uid));
      s.queue.push({ k: "msg", title: "One Call", blocks: [{ t: "text", text: "Every offer dried up. Late in the summer one team calls with a minimum deal." }] });
    } else retire(s, "The market dried up and no team offered a contract.");
  }
  /* Alternative professional path after an unsuccessful NFL market. */
  function springMarket(s) {
    s.fa = null; s.offers = [];
    s.phase = "springMarket";
    s.queue.push({ k: "msg", title: "Spring Football", blocks: [
      { t: "text", text: "The NFL market has dried up. You can pursue a CFL or UFL tryout instead of retiring. A roster spot is not guaranteed." }
    ] });
  }
  function springTryout(s, league) {
    if (s.phase !== "springMarket" || ["CFL", "UFL"].indexOf(league) < 0) return;
    var v = ovr(s) + (s.pop || 0) * 0.06 + (s.trust || 50) * 0.04;
    var roll = clamp(v + gauss(s) * 6, 0, 110);
    var threshold = league === "CFL" ? 65 : 62;
    if (roll < threshold) {
      s.queue.push({ k: "msg", title: league + " Tryout", blocks: [{ t: "text", text: "The team passed on signing you after the workout. You can try the other league or retire." }] });
      s.triedSpring = s.triedSpring || {};
      s.triedSpring[league] = true;
      return;
    }
    s.springPro = { league: league, year: (s.springPro && s.springPro.year || 0) + 1, games: 0, wins: 0, yds: 0, td: 0, int: 0 };
    s.phase = "springSeason";
    s.queue.push({ k: "msg", title: league + " Contract", blocks: [{ t: "text", text: "You earned a roster spot. Play through the spring season to put yourself back on the NFL radar." }] });
  }
  function springGame(s) {
    if (s.phase !== "springSeason" || !s.springPro) return;
    var p = s.springPro, ability = ovr(s) + (s.trust - 50) * 0.12;
    var grade = clamp(ability + gauss(s) * 10, 30, 98);
    var yards = Math.round(clamp(grade * 3.7 + gauss(s) * 35, 80, 450));
    var td = clamp(Math.round((grade - 40) / 15 + gauss(s) * 0.6), 0, 5);
    var ints = chance(s, clamp((90 - grade) / 100, 0.04, 0.65)) ? 1 : 0;
    var win = chance(s, clamp(0.5 + (grade - 65) / 100, 0.15, 0.85));
    p.games++; p.wins += win ? 1 : 0; p.yds += yards; p.td += td; p.int += ints;
    p.grade = (p.grade || 0) + grade;
    s.queue.push({ k: "msg", title: p.league + " Week " + p.games, blocks: [
      { t: "big", text: win ? "WIN" : "LOSS", tone: win ? "good" : "bad" },
      { t: "text", text: yards + " passing yards, " + td + " TD, " + ints + " INT. Game grade: " + Math.round(grade) },
      { t: "text", text: "Season: " + p.wins + "-" + (p.games - p.wins) + ", " + p.yds + " yards, " + p.td + " TD, " + p.int + " INT." }
    ] });
    if (p.games < 10) return;
    s.money += p.league === "CFL" ? 100 : 60;
    var avgGrade = p.grade / p.games;
    var chanceNfl = clamp(0.12 + (avgGrade - 60) * 0.018 + (p.wins - 5) * 0.025, 0.04, 0.8);
    if (chance(s, chanceNfl)) {
      var teams = shuffle(s, D.NFL).slice(0, 2);
      s.offers = teams.map(function (t) { return { uid: t.uid, years: 1, salary: 780 + ri(s, 0, 150), bonus: 0, role: "Camp invite", need: "Spring league standout" }; });
      s.phase = "udfa";
      s.queue.push({ k: "msg", title: "NFL Interest", blocks: [{ t: "text", text: "Your spring performance earned NFL camp offers. Choose a team or return to spring football." }] });
    } else {
      s.phase = "springReturn";
      s.queue.push({ k: "msg", title: "Spring Season Complete", blocks: [{ t: "text", text: "No NFL offer this time. You can return for another spring season or retire." }] });
    }
  }
  function signOffer(s, i) {
    var o = s.offers[i];
    if (!o) return;
    var contract = { years: o.years, salary: o.salary, role: o.role };
    if (o.bonus) s.money += o.bonus;
    s.fa = null;
    if (o.resign) {
      s.contract = contract;
      startSeason(s);
    } else joinNfl(s, o.uid, contract, s.level === "college" ? 0 : s.draftPick);
  }
  function requestTrade(s) {
    if (onSquad(s)) { s.queue.push({ k: "msg", title: "Trade Request", blocks: [{ t: "text", text: "Practice squad players can't be traded. Earn a call-up first." }] }); return; }
    var v = marketValue(s);
    if (v < 64) { s.trust = clamp(s.trust - 10, 0, 100); s.queue.push({ k: "msg", title: "Trade Request", blocks: [{ t: "text", text: "No team wanted to trade for you. The coaches heard about it." }] }); return; }
    var pool = D.NFL.filter(function (t) { return t.uid !== s.teamUid; });
    pool.sort(function (a, b) { return s.teams[a.uid].qbOvr - s.teams[b.uid].qbOvr + (rnd(s) - 0.5) * 8; });
    s.offers = pool.slice(0, 3).map(function (t) {
      return { uid: t.uid, years: Math.max(1, s.contract.years), salary: s.contract.salary, role: ovr(s) >= s.teams[t.uid].qbOvr + 2 ? "Starter" : "Compete" };
    });
    s.phase = "trade";
  }

  function hofScore(s) {
    var v = 0;
    s.awards.forEach(function (a) {
      if (/League MVP/.test(a)) v += 30; else if (/Retro Bowl Champion/.test(a)) v += 22; else if (/Retro Bowl MVP/.test(a)) v += 10;
      else if (/All-Pro/.test(a)) v += 12; else if (/Pro Bowl/.test(a)) v += 6; else if (/Rookie of/.test(a)) v += 4;
    });
    return Math.round(v + s.nfl.td / 8 + s.nfl.yds / 1500 + s.nfl.w / 5 + (s.life ? Life.legacy(s) : 0));
  }
  function retire(s, why) {
    if (s.nfl && s.nfl.g) Rec.career(s, "pro", s.nfl, recordMail(s));
    s.phase = "retired"; s.retireNote = why || "You hung up your cleats.";
  }

  /* Come out of retirement: a year away leaves some rust, then pick a league. */
  function comebackOk(s) { return s.phase === "retired" && s.age <= 44 && !!s.nfl && s.level === "nfl"; }
  function rust(s) {
    ATTRS.forEach(function (k) { if (s.rb[k] > 1 && chance(s, 0.3 + Math.max(0, s.age - 33) * 0.04)) s.rb[k]--; });
    ATTRS.forEach(function (k) { s.max[k] = Math.min(s.max[k], s.rb[k] + 1); });
    sync(s);
  }
  /* Sit out a year: the league keeps going without you. */
  function waitYear(s) {
    if (!comebackOk(s) || s.age > 43) return;
    s.retYears = (s.retYears || 0) + 1;
    s.age++; s.calYear++; rust(s); tickTeams(s);
    L.ensureDrafts(s);
    var dr = s.world && s.world.drafts[s.calYear - 1], first = dr && dr[0];
    var line = "A year goes by. You are " + s.age + ". " + (first ? "The " + (s.calYear - 1) + " draft opened with " + first[2] + " (" + first[3] + ", " + first[4] + ") going #1 to " + nflTeam(first[1]).name + ". " : "") + "The league keeps playing without you.";
    s.queue.push({ k: "msg", title: "Year " + s.retYears + " Away", blocks: [{ t: "text", text: line }] });
  }
  function comeback(s, league) {
    if (!comebackOk(s) || ["NFL", "CFL", "UFL"].indexOf(league) < 0) return;
    s.comebacks = (s.comebacks || 0) + 1;
    if (!s.retYears) { s.age++; s.calYear++; rust(s); tickTeams(s); }
    s.queue = []; s.offers = []; s.triedSpring = {}; s.springPro = null; s.injury = 0; s.energy = 100; s.fa = null; s.post = null;
    s.flags = {};
    var away = s.retYears || 1; s.retYears = 0;
    var line = "After " + (away > 1 ? away + " years" : "a year") + " away, " + (s.name ? s.name.first + " " + s.name.last : "you") + " is back at age " + s.age + ". The rust shows, and every team knows it.";
    if (league === "NFL") { s.queue.push({ k: "msg", title: "Comeback", blocks: [{ t: "text", text: line }] }); freeAgency(s, [line]); }
    else {
      s.phase = "springMarket";
      s.queue.push({ k: "msg", title: "Comeback", blocks: [{ t: "text", text: line + " You called the " + league + " about a tryout." }] });
      springTryout(s, league);
    }
  }

  /* ---------- fast forward ---------- */
  function fastForward(s) {
    var start = s.season.results.length, guard = 0, wasPost = !!s.post;
    var startStarter = s.starter;
    while (guard++ < 40) {
      if (s.queue.length || s.flags.newInjury) break;
      if (!!s.post !== wasPost) break;
      if (s.phase === "week") advanceWeek(s, true);
      else if (s.phase === "gameday") {
        if (currentGame(s).bye) byeWeek(s);
        else finishGame(s, simGame(s), false, true);
      } else break;
      if (s.starter !== startStarter) break;
    }
    s.flags.newInjury = false;
    var rows = s.season ? s.season.results.slice(start) : [];
    if (rows.length) s.queue.unshift({ k: "msg", title: "Sim Report", blocks: [{ t: "table", head: ["Game", "Opponent", "Result", "You"], rows: rows }] });
  }
  function byeWeek(s) {
    L.ensure(s);
    L.playWeek(s, null);
    s.energy = clamp(s.energy + 30, 0, 100);
    if (s.injury > 0) s.injury--;
    Injury.tick(s, mailer(s));
    Life.weekly(s);
    s.season.results.push([currentGame(s).label, "Bye week", "-", "-"]);
    advanceCalendar(s, false);
  }

  /* ---------- match hand-off to the real game ---------- */
  function wkOff(s) { return s.wk && s.wk.edge ? Math.round(s.wk.edge * 1.2) : 0; }
  function matchConfig(s, kind) {
    var me = myStrength(s), g = kind === "game" ? currentGame(s) : null, ic = Injury.cost(s);
    var rp = rookiePenalty(s) || {};
    function rated(k) { return Math.max(1, s.rb[k] - (ic[k] || 0) - (rp[k] || 0)); }
    var cfg = {
      id: s.pending.id, kind: kind, level: s.level,
      difficulty: s.opts.difficulty, length: s.opts.length,
      qb: { first: s.name.first, last: s.name.last, arch: s.arch, age: clamp(s.age, 21, 40), energy: s.energy,
        skill: rated("skill"), str: rated("str"), spd: rated("spd"), sta: rated("sta"), pow: rated("pow"), iq: rated("iq"), ovr: ovr(s) - Injury.ovrPenalty(s) - (rookiePenalty(s) ? Math.round(rookieMargin(s) * 0.6) : 0) },
      rookie: s.rk && s.level !== "hs" ? Math.round(rookieMargin(s) / 3) : 0,
      label: g ? g.label : "Scrimmage",
      bigGame: !!(g && (/Championship|Retro Bowl/.test(g.label) || g.rival || g.rivalry)),
      rivalry: !!(g && g.rival),
      /* for the game engine: the quarterback's health going in, and what week it is */
      injury: { proneness: durability(s), playingThrough: !!(s.inj && s.inj.through && s.injury > 0), tough: s.tough === undefined ? 50 : s.tough },
      calYear: s.calYear, week: s.week || 0,
      postseason: !!(g && s.post),
      home: g ? g.home : true
    };
    var tierName = isCollege(s) ? "college" : "pro", teamName = myTeamName(s);
    var lvl = Lv.context(tierName, teamName, s.arch, isCollege(s) ? s.school.scheme : null);
    Staff.ensure(s, tierName, teamName, isCollege(s) ? s.school.scheme : null);
    lvl = Staff.context(s, tierName, teamName, s.arch) || lvl;
    cfg.tier = tierName; cfg.scheme = lvl.scheme; cfg.coach = lvl.coach; cfg.fit = lvl.fit;
    function side(name, off, def, rec) {
      var c = college(name);
      return { name: name, tla: c ? c.tla : "SCT", c1: c ? c.c1 : "#555555", c2: c ? c.c2 : "#ffffff", off: off, def: def, record: rec };
    }
    L.ensure(s);
    var table = L.records(s);
    function record(id) { var t = table[id]; return t ? [t.w, t.l] : [0, 0]; }
    cfg.mates = L.fullLineup(s, (isCollege(s) ? s.school.name : s.teamUid) + "|" + s.calYear);
    var defs = g && !g.bye ? L.defenders(s, g.opp) : null;
    if (isCollege(s)) {
      cfg.my = side(s.school.name, me.off + Life.mods(s).off + wkOff(s), me.def, [s.season.w, s.season.l]);
      cfg.opp = g ? side(g.opp, g.off, g.def, record(g.opp)) : side("Scout Team", me.off - 5, me.def - 5, [0, 0]);
      if (defs) cfg.opp.defs = defs;
    } else {
      cfg.my = { uid: s.teamUid, off: me.off + Life.mods(s).off + wkOff(s), def: me.def, record: [s.season.w, s.season.l] };
      var opp = g ? g.opp : (s.teamUid + 1) % 32;
      cfg.opp = { uid: opp, off: g ? g.off : me.off - 4, def: g ? g.def : me.def - 4, record: record(opp) };
      if (g && !g.bye) cfg.opp.defs = L.defenders(s, opp);
    }
    return cfg;
  }

  /* A high school game uses the same game engine as college, with made-up teams. */
  var HS_COLORS = ["#b22234", "#1f4fa8", "#0b6b3a", "#6a1b9a", "#e08a00", "#222222", "#0a7d8c", "#8a1538"];
  function hsSide(full, off, def, rec) {
    var name = full.replace(/ (High School|HS)$/i, "").slice(0, 15);
    var h = 7, i;
    for (i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 99991;
    var w = name.split(" ");
    return { name: name, tla: (w.length > 1 ? w.map(function (x) { return x[0]; }).join("") : w[0]).slice(0, 4).toUpperCase(),
      c1: HS_COLORS[h % HS_COLORS.length], c2: h % 3 === 0 ? "#ffd400" : "#ffffff", off: off, def: def, record: rec };
  }
  function hsMatch(s, g, team) {
    s.pending = { id: ++s.gameSeq, kind: "hsgame" };
    var se = s.market.season, hsName = s.hs ? s.hs.name : "Your High School";
    if (!s.rivals || s.rivals.tier !== "hs" || s.rivals.team !== hsName) Rivals.markSchedule(s, s.market.sched || []);
    if (g.rival) { Rivals.weekStart(s, g.opp, s.calYear + ":hs:" + g.opp, mailer(s)); }
    var cfg = {
      id: s.pending.id, kind: "hsgame", level: "college", difficulty: s.opts.difficulty, length: s.opts.length,
      qb: { first: s.name.first, last: s.name.last, arch: s.arch, age: 21, energy: s.energy,
        skill: s.rb.skill, str: s.rb.str, spd: s.rb.spd, sta: s.rb.sta, pow: s.rb.pow, iq: s.rb.iq, ovr: ovr(s) },
      label: (g.round !== undefined ? ["First Round", "Quarterfinal", "Semifinal", "State Final"][g.round] : "Friday Night"),
      bigGame: !!g.rival || g.round >= 2, rivalry: !!g.rival, postseason: g.round !== undefined, home: g.home,
      injury: { proneness: durability(s), playingThrough: false, tough: s.tough === undefined ? 50 : s.tough }, calYear: s.calYear, week: se.g,
      mates: L.generated(s, "hs|" + (s.hs ? s.hs.name : ""), team.off, team.def, null),
      my: hsSide(s.hs ? s.hs.name : "Your High School", team.off, team.def, [se.w, se.l]),
      opp: hsSide(g.opp, g.off, g.def, team.oppRec || [0, 0])
    };
    var lvl = Lv.context("hs", hsName, s.arch);
    Staff.ensure(s, "hs", hsName, null);
    lvl = Staff.context(s, "hs", hsName, s.arch) || lvl;
    cfg.tier = "hs"; cfg.scheme = lvl.scheme; cfg.coach = lvl.coach; cfg.fit = lvl.fit;
    return { type: "match", cfg: cfg };
  }

  function startMatch(s, kind) {
    s.pending = { id: ++s.gameSeq, kind: kind };
    return { type: "match", cfg: matchConfig(s, kind) };
  }

  function sanitize(q) {
    var o = {};
    ["att", "cmp", "yds", "td", "int", "ratt", "ryds", "rtd", "fum"].forEach(function (k) { o[k] = Math.round(Number(q && q[k]) || 0); });
    return o;
  }
  function matchResult(s, r) {
    if (!s.pending || !r || r.id !== s.pending.id) return;
    var kind = s.pending.kind; s.pending = null;
    var q = sanitize(r.qb), my = Math.round(r.my) || 0, opp = Math.round(r.opp) || 0;
    if (kind === "scrimmage") return scrimmageDone(s, q, my > opp, true);
    if (kind === "hsgame") {
      Rec.game(s, "hs", q, "senior season", recordMail(s));
      var hg = (s.market.sched || []).filter(function (x) { return x.live; })[0];
      HL.add(s, r.highlights, { year: s.calYear, level: "hs", opp: hg ? hg.opp : "", my: my, their: opp, big: !!(hg && (hg.rival || hg.round >= 2)), played: true }, q);
      if (r.injured) { s.energy = clamp(s.energy - 12, 0, 100); mail(s, "Team Doctor", "A knock in the game", "You took a hard hit and got checked out, but you will be fine for next week.", "life"); }
      return R.hsResult(s, q, my, opp);
    }
    finishGame(s, { my: my, opp: opp, qb: q, started: true, injured: r.injured, hits: Math.max(0, Math.round(Number(r.hits) || 0)), highlights: Array.isArray(r.highlights) ? r.highlights : null }, true, false);
  }
  function scrimmageDone(s, q, won, real) {
    var grade = gameGrade(q, won);
    var bar = 62 + (s.rival.ovr - (isCollege(s) ? 68 : 78)) * 0.5;
    var pts = clamp((grade - bar) * (real ? 0.3 : 0.2), -8, 9);
    s.camp.pts += pts; s.camp.scrimDone = true;
    s.queue.push({ k: "msg", title: "Scrimmage Tape", blocks: [
      { t: "kv", rows: [["Your line", statLine(q)], ["Grade", letter(grade) + " (" + grade + ")"], ["Coaches wanted", "about " + Math.round(bar)], ["Camp battle", (pts >= 0 ? "+" : "") + pts.toFixed(1)]] }] });
    finishCamp(s);
  }

  /* ---------- actions ---------- */
  function act(s, id, payload) {
    migrate(s);
    var parts = String(id).split(":");
    if (parts[0] === "inbox") {
      if (parts[1] === "open") Inbox.open(s, parts[2]);
      else if (parts[1] === "del") Inbox.del(s, parts[2]);
      else if (parts[1] === "readall") Inbox.readAll(s);
      else if (parts[1] === "clear") Inbox.clearRead(s);
      return null;
    }
    if (parts[0] === "records") { s.recLevel = parts[1]; return null; }
    if (parts[0] === "lg") { // looking around the league changes nothing in the career
      var value = parts.slice(2).join(":");
      if (parts[1] === "open") { leagueAct(s, "team", parts[2]); leagueAct(s, "player", parts.slice(3).join(":")); }
      else leagueAct(s, parts[1], value);
      return null;
    }
    if (parts[0] === "level") {
      var head = s.queue[0], popup = head && head.k === "levelup";
      if (parts[1] === "later") { if (popup) { s.queue.shift(); s.spHold = s.xl; } }
      else if (parts[1] === "auto") autoSpend(s);
      else upgrade(s, parts[1]);
      offerLevelUp(s);
      return null;
    }
    var result = perform(s, id, payload);
    if (Story) Story.tick(s);
    offerLevelUp(s);
    return result;
  }
  /* Shown after whatever else is waiting, so reports come first. */
  function offerLevelUp(s) {
    if (!s.rb) return;
    var open = canUpgrade(s).length > 0;
    /* Points left over at the college ceiling wait for the NFL. */
    if (!open && !isCollege(s)) s.sp = 0;
    if (!s.sp || !open) s.queue = s.queue.filter(function (q) { return q.k !== "levelup"; });
    var waiting = s.queue.some(function (q) { return q.k === "levelup"; });
    if (!waiting && open && s.sp > 0 && s.spHold !== s.xl && s.phase !== "retired") s.queue.push({ k: "levelup" });
  }
  function perform(s, id, payload) {
    var parts = String(id).split(":"), a = parts[0], b = parts[1];
    var head = s.queue[0];
    if (head) {
      if (a === "next" && (head.k === "msg" || head.k === "mock")) s.queue.shift();
      else if (a === "exam" && head.k === "exam") {
        s.queue.shift(); takeExam(s, head.kind, b);
        if (head.kind === "finals") {
          var report = s.queue.shift();
          var before = s.queue.splice(0);
          startCollegePostseason(s);
          s.queue = [report].concat(before, s.queue);
        }
      } else if (a === "event" && head.k === "event") {
        var ev = D.EVENTS.filter(function (e) { return e.id === head.id; })[0];
        var o = ev.options[Number(b)];
        if (!o) return null;
        s.queue.shift(); applyFx(s, o.fx);
        if (o.risk && chance(s, o.risk.p)) { applyFx(s, o.risk.fx); s.queue.unshift({ k: "msg", title: "Uh Oh", blocks: [{ t: "text", text: o.risk.text }] }); }
      } else if (a === "dilemma" && head.k === "dilemma") {
        var dl = D.DILEMMAS.filter(function (e) { return e.id === head.id; })[0];
        var dopt = dl && dl.options[Number(b)];
        if (!dopt) return null;
        s.queue.shift(); applyFx(s, dilFx(s, dopt.fx));
        if (dopt.then) scheduleLater(s, dopt.then);
        if (dopt.risk && chance(s, dopt.risk.p)) { applyFx(s, dopt.risk.fx); s.queue.unshift({ k: "msg", title: "Uh Oh", blocks: [{ t: "text", text: fillText(s, dopt.risk.text) }] }); }
      } else if (a === "story" && head.k === "story") {
        if (!Story.choose(s, head, Number(b), applyFx)) return null;
      } else if (a === "inj" && head.k === "inj") {
        s.queue.shift();
        if (b === "through") Injury.through(s, mailer(s)); else { Injury.rest(s); }
      } else if (a === "off" && head.k === "off") {
        s.queue.shift();
        var done = OffField.act(s, head, parts);
        if (done) s.queue.unshift({ k: "msg", title: done.title, blocks: [{ t: "text", text: done.text }] });
      } else if (a === "scene" && head.k === "scene") {
        if (!Life.choose(s, head, Number(b))) return null;
      } else if (a === "press" && head.k === "press") {
        var pa = D.PRESS[head.i].a[Number(b)];
        if (!pa) return null;
        s.queue.shift(); applyFx(s, pa[1]);
      } else if (a === "scout" && head.k === "scout") {
        var sa = D.INTERVIEW[head.q].a[Number(b)];
        if (!sa) return null;
        s.queue.shift();
        var score = answerScore(sa[1], "lead");
        s.flags.stockAdj = (s.flags.stockAdj || 0) + clamp(score * 0.16, -0.4, 0.8);
      }
      return null;
    }

    if (s.pending && a !== "matchResult" && a !== "matchAbort") s.pending = null;

    switch (a) {
      case "create": if (s.phase === "create") create(s, payload || {}); break;
      case "commit":
        if (s.phase === "commit" && s.offers[b]) enroll(s, s.offers[b]);
        break;
      case "life": Life.act(s, b, parts.slice(2)); break;
      case "inj":
        if (s.injury > 0 && s.inj) { if (b === "through") Injury.through(s, mailer(s)); else Injury.rest(s); }
        break;
      case "awards": if (b === "proday") proDay(s, parts[2]); break;
      case "share": if (b === "import") importCareer(s, payload); break;
      case "mk": { var mr = R.perform(s, b, parts.slice(2).join(":")); if (mr && mr.type === "match") return mr; break; }
      case "drill": if (s.phase === "camp" && s.camp.step < 3) campDrill(s, b); break;
      case "scrim":
        if (s.phase === "camp" && s.camp.step >= 3) {
          if (b === "play") return startMatch(s, "scrimmage");
          if (b === "sim") { var m = simStats(s, ovr(s), s.attr.spd, myStrength(s).def - 5, myStrength(s).off, s.energy, true); Object.keys(m.q).forEach(function (k) { m.q[k] = Math.round(m.q[k] * 0.6); }); scrimmageDone(s, m.q, chance(s, 0.5), false); }
          else finishCamp(s);
        }
        break;
      case "day": {
        var bits = [parts[1], parts[2]], di = Number(bits[0]);
        if (s.phase === "week" && di >= 0 && di < SLOTS && dayMenu(s, di).indexOf(bits[1]) >= 0) { normPlan(s); s.plan[di] = bits[1]; }
        break;
      }
      case "focus": if (s.phase === "week" && D.FOCUS[b]) s.focus = b; break;
      case "preset":
        if (s.phase === "week" && b === "auto") { var pr = smartPlan(s); s.plan = pr.plan.slice(); s.focus = pr.focus; }
        break;
      case "advance": if (s.phase === "week") advanceWeek(s, false); break;
      case "ffwd": if (s.phase === "week" || s.phase === "gameday") fastForward(s); break;
      case "play": if (s.phase === "gameday" && status(s) === "starter") return startMatch(s, "game"); break;
      case "sim": if (s.phase === "gameday" && !currentGame(s).bye) finishGame(s, simGame(s), false, false); break;
      case "bye": if (s.phase === "gameday" && currentGame(s).bye) byeWeek(s); break;
      case "matchResult": matchResult(s, payload); break;
      case "matchAbort": s.pending = null; break;
      case "opt":
        if (b === "difficulty") s.opts.difficulty = (s.opts.difficulty + 1) % DIFFICULTY.length;
        if (b === "length") s.opts.length = (s.opts.length + 1) % LENGTHS.length;
        if (b === "autostyle") s.autoStyle = D.AUTO_STYLES[(D.AUTO_STYLES.indexOf(s.autoStyle || "balanced") + 1) % D.AUTO_STYLES.length];
        break;
      case "spring": if (s.phase === "offseason" && s.year < 4 && !mustTransfer(s)) spring(s, b); break;
      case "portal": if (s.phase === "offseason" && s.year < 4 && (!s.flags["portal" + s.year] || mustTransfer(s))) R.openPortal(s); break;
      case "declare": if (s.phase === "offseason" && s.year >= 3 && !mustTransfer(s)) declare(s); break;
      case "combine": if (s.phase === "combine" && s.draft.step < 3) combineDrill(s, b); break;
      case "iq": if (s.phase === "combine" && s.draft.step >= 3 && s.draft.iq[s.draft.step - 3].order[Number(b)]) combineAnswer(s, Number(b)); break;
      case "answer": if (s.phase === "interviews" && b >= 0 && b < 3) interviewAnswer(s, Number(b)); break;
      case "springTry": springTryout(s, b); break;
      case "springGame": springGame(s); break;
      case "springAgain":
        if (s.phase === "springReturn" || (s.phase === "udfa" && s.springPro)) {
          if (s.springPro && s.springPro.games >= 10) { s.age++; s.calYear++; }
          s.offers = []; s.phase = "springMarket"; s.triedSpring = {};
        }
        break;
      case "comeback": comeback(s, b); break;
      case "waitYear": waitYear(s); break;
      case "springRetire": if (s.phase === "springMarket" || s.phase === "springReturn") retire(s, "You retired from professional football."); break;
      case "startDraft": if (s.phase === "mockFinal") runDraft(s); break;
      case "draftNext": if (s.phase === "draftDay") draftNext(s); break;
      case "ask": if (s.phase === "freeAgency") negotiate(s, Number(b)); break;
      case "wait": faWait(s); break;
      case "sign": if (s.phase === "udfa" || s.phase === "freeAgency") signOffer(s, Number(b)); break;
      case "trade": if (s.phase === "nflOffseason" && !s.starter && s.contract.years > 1 && !s.flags["trade" + s.year]) { s.flags["trade" + s.year] = true; requestTrade(s); } break;
      case "acceptTrade":
        if (s.phase === "trade") {
          if (b === "stay") s.phase = "nflOffseason";
          else if (s.offers[b]) {
            var to = s.offers[b], t = s.teams[to.uid];
            s.teamUid = to.uid; s.contract.role = to.role; s.starter = to.role === "Starter"; s.trust = s.starter ? 62 : 50;
            s.rival = { name: t.qb, ovr: s.starter ? Math.min(t.qbOvr, ovr(s) - 3) : t.qbOvr, age: t.qbAge, trust: s.starter ? 48 : 58, form: [], injured: 0, pot: t.qbOvr + 3 };
            s.phase = "nflOffseason";
            s.queue.push({ k: "msg", title: "Traded!", blocks: [{ t: "text", text: "You're headed to " + nflTeam(to.uid).name + "." }] });
          }
        }
        break;
      case "train": if (s.phase === "nflOffseason") nflOffseason(s, b); break;
      case "retire": if ((s.phase === "nflOffseason" && s.age >= 29) || s.phase === "freeAgency") retire(s); break;
    }
    return null;
  }

  /* The pro day: one workout a year for a college player thinking about the draft. */
  function proDay(s, choice) {
    if (!isCollege(s) || s.year < 3 || s.flags["proday" + s.calYear] || s.phase !== "offseason") return;
    var r = Awards.proDay(s, choice); if (!r) return;
    s.flags["proday" + s.calYear] = true;
    s.flags.stockAdj = (s.flags.stockAdj || 0) + r.adj;
    Awards.logStock(s, stock(s), projectedPick(stock(s)), "Pro day");
    s.queue.push({ k: "msg", title: "Pro Day", blocks: [{ t: "text", text: r.text }, { t: "kv", rows: [["Projection now", projectionText(projectedPick(stock(s)))]] }] });
  }
  /* Replace this career with a pasted save code. The object stays the same one the screen holds. */
  function importCareer(s, code) {
    var r = Share.decode(code);
    if (!r.ok) { s.shareNote = r.error; return; }
    Object.keys(s).forEach(function (k) { delete s[k]; });
    Object.keys(r.state).forEach(function (k) { s[k] = r.state[k]; });
    s.pending = null;
    s.shareNote = "Career imported.";
  }
  function shareInfo(s) {
    var hi = headerInfo(s), rows = [];
    var ys = 0, td = 0, it = 0, w = 0, l = 0;
    (s.history || []).forEach(function (h) { ys += h.yds || 0; td += h.td || 0; it += h.int || 0; var m = /^(\d+)-(\d+)/.exec(h.rec || ""); if (m) { w += +m[1]; l += +m[2]; } });
    rows.push(["Overall", String(ovr(s))]);
    if (s.history && s.history.length) rows.push(["Seasons", String(s.history.length)], ["Record as starter", w + "-" + l], ["Passing", ys + " yds, " + td + " TD, " + it + " INT"]);
    if (s.biz) rows.push(["Image", OffField.label(s)]);
    return { name: hi.name, level: s.level, line: hi.info, rows: rows, awards: (s.awards || []).map(function (a) { return typeof a === "string" ? a : (a.name || a.title || ""); }).filter(Boolean).slice(-8) };
  }

  /* ---------- screens ---------- */
  function btn(id, label, extra) { var o = { id: id, label: label }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }

  /* What the main menu shows: the schedule as a timeline, your division, and a few meters. */
  function matchupInfo(s, ng, game) {
    var me2 = myStrength(s);
    return { label: ng.label, home: !!ng.home, mine: { name: myTeamName(s), rec: s.season.w + "-" + s.season.l, off: me2.off, def: me2.def }, opp: { name: oppName(ng), rec: recordText(s, ng.opp), off: ng.off, def: ng.def }, game: !!game };
  }
  /* Everything the career hub shows, read from the existing state. Nothing here is stored. */
  function teamLook(s) {
    var tla = "QB", c1 = "#ffe14d", c2 = "#0a1c66", name = "";
    if (s.level === "nfl" || s.level === "retired" || (s.phase === "retired" && s.teamUid !== undefined && s.teamUid !== null)) {
      var t = nflTeam(s.teamUid); if (t) { tla = t.tla; name = t.name; }
    } else if (s.level === "college" && s.school) {
      var c = college(s.school.name); if (c) { tla = c.tla; c1 = c.c1; c2 = c.c2; name = c.name; }
    } else if (s.hs) { name = s.hs.name; tla = String(name).split(/\s+/).map(function (w) { return w[0]; }).join("").slice(0, 3).toUpperCase() || "HS"; }
    return { abbr: tla, c1: c1, c2: c2, name: name };
  }
  function stageText(s) {
    if (s.phase === "retired") return "Retired";
    if (s.level === "hs" || s.phase === "recruit" || s.phase === "commit") return "High school senior";
    if (s.level === "college") return (YEAR_NAMES[s.year] || "College") + " in college";
    return "NFL, age " + s.age;
  }
  function weekText(s) {
    if (s.phase === "retired") return "RETIRED";
    if (s.post) return "PLAYOFFS";
    if (s.schedule && s.week < s.schedule.length && (s.phase === "week" || s.phase === "gameday")) return "WEEK " + (s.week + 1) + " OF " + s.schedule.length;
    return String(s.phase || "").replace(/([A-Z])/g, " $1").toUpperCase();
  }
  function dashboard(s, o) {
    var hi = headerInfo(s), look = teamLook(s);
    o.player = { name: hi.name, stage: stageText(s), ovr: hi.ovr || 0, stars: hi.stars || 0, age: s.age || 0, abbr: look.abbr, c1: look.c1, c2: look.c2, team: look.name, arch: s.arch || "" };
    o.record = s.season ? s.season.w + "-" + s.season.l : "0-0";
    o.week = weekText(s);
    var st = s.season && s.season.stats;
    if (st) {
      o.stats = [["CMP/ATT", st.cmp + "/" + st.att], ["PASS YDS", String(st.yds)], ["TD / INT", st.td + " / " + st.int], ["RUSH YDS", String(st.ryds || 0)], ["RUSH TD", String(st.rtd || 0)], ["STARTS", String(st.gs || 0)]];
    } else o.stats = [];
    var items = (s.inbox || []).slice().sort(function (a, b) { return (a.read ? 1 : 0) - (b.read ? 1 : 0); }).slice(0, 3);
    o.messages = items.map(function (m) { return { id: m.id, subject: m.subject || m.label || "Message", from: m.from || "", read: !!m.read }; });
    var todo = [], un = Inbox.unread(s);
    if (s.queue && s.queue.length) todo.push({ label: s.queue.length + (s.queue.length === 1 ? " decision waiting" : " decisions waiting"), tab: "career" });
    if (un) todo.push({ label: un + " unread " + (un === 1 ? "message" : "messages"), tab: "inbox" });
    if (s.sp > 0 && canUpgrade(s).length && s.phase !== "retired") todo.push({ label: s.sp + " skill " + (s.sp === 1 ? "point" : "points") + " to spend", tab: "training" });
    if (s.rb) {
      try {
        var lf = Life.ensure(s), nt = (lf.texts || []).filter(function (x) { return !x.done; }).length;
        if (nt) todo.push({ label: nt + " text " + (nt === 1 ? "reply" : "replies") + " waiting", tab: "life" });
      } catch (e) {}
    }
    if (s.injury > 0 && s.inj) todo.push({ label: "Injured: " + s.inj.name, tab: "player" });
    if (s.level === "nfl" && s.contract && s.contract.years <= 1 && s.phase !== "retired") todo.push({ label: "Contract ends after this season", tab: "player" });
    if (s.offers && s.offers.length && (s.phase === "offseason" || s.phase === "nflOffseason" || s.phase === "market")) todo.push({ label: s.offers.length + " offers on the table", tab: "career" });
    o.todo = todo;
  }
  function home(s) {
    var o = { nodes: [], cur: 0, table: null, title: "", fans: null, boxes: [], season: null, player: null, record: "0-0", week: "", stats: [], messages: [], todo: [] };
    if (!s.name || !s.rb) return o;
    var done = s.season ? s.season.results.map(function (r) { return { top: String(r[0]), mid: String(r[1]), res: String(r[2]), done: true }; }) : [];
    var rest = (s.schedule && !s.post && s.season) ? s.schedule.slice(s.week).map(function (g) { return { top: g.label, mid: g.bye ? "BYE" : (g.home ? "vs " : "at ") + oppName(g) }; }) : [];
    o.nodes = done.concat(rest); o.cur = done.length;
    try {
      if (s.season && s.league && (s.level === "nfl" || (s.level === "college" && s.school))) {
        var mine = L.myId(s), grp = L.groupOf(s, mine), rec = L.records(s);
        var rows = L.groupTable(s, grp, rec).slice(0, 5);
        o.title = String(grp);
        o.table = rows.map(function (t) { return { name: isCollege(s) ? t.id : L.teamName(s, t.id), w: t.w, l: t.l, t: t.t || 0, me: t.id === mine }; });
      }
    } catch (e) { o.table = null; }
    try {
      if (s.schedule && s.season && !s.post && s.week < s.schedule.length && (s.phase === "week" || s.phase === "gameday")) {
        var ng = currentGame(s);
        if (!ng.bye) o.next = matchupInfo(s, ng, s.phase === "gameday");
      }
    } catch (e2) { o.next = null; }
    if (s.season) o.season = { w: s.season.w, l: s.season.l, st: s.season.stats };
    o.fans = Math.round(s.pop || 0);
    try { dashboard(s, o); } catch (e3) { o.player = o.player || null; }
    o.boxes = [["ENERGY", Math.round(s.energy || 0) + "%"], ["TRUST", s.level === "hs" || s.phase === "recruit" ? "-" : Math.round(s.trust || 0) + ""], ["STATUS", s.starter ? "STARTER" : "BENCH"]];
    return o;
  }
  function headerInfo(s) {
    migrate(s);
    if (!s.name) return { name: "QB Career", info: "" };
    var info;
    if (s.phase === "commit" || s.phase === "recruit") info = s.stars + " star recruit" + (s.hs ? " | " + s.hs.name : "");
    else if (s.level === "college") info = YEAR_NAMES[s.year] + " | " + s.school.name;
    else info = (s.phase === "retired" ? "Retired" : "Age " + s.age) + " | " + nflTeam(s.teamUid).name;
    return { name: s.name.first + " " + s.name.last, info: info, ovr: ovr(s), stars: starRating(ovr(s)) };
  }

  /* Five pages at most. Related pages are stacked as sections of one page, so nothing was dropped. */
  function tabs(s) {
    if (!s.name || s.phase === "commit") return [];
    var un = Inbox.unread(s), inbox = ["inbox", "Inbox" + (un ? " (" + un + ")" : "")];
    if (s.phase === "recruit") return [["career", "Play"], inbox, ["player", "Career"], ["team", "Team"], ["training", "Training"], ["records", "Records"]];
    var t = [["career", "Play"], inbox, ["player", "Career"], ["training", "Training"], ["life", "Life"]];
    if (s.season || (s.level === "college" && s.school)) t.push(["league", "League"]);
    t.push(["team", "Team"], ["records", "Records"]);
    return t;
  }
  function stack(parts) {
    var blocks = [], actions = [], title = "";
    parts.forEach(function (p, i) {
      if (!p || !p.view) return;
      if (!title) title = p.view.title || "";
      if (parts.length > 1) blocks.push({ t: "heading", text: p.name, page: true });
      blocks = blocks.concat(p.view.blocks || []); actions = actions.concat(p.view.actions || []);
    });
    return { title: title, blocks: blocks, actions: actions };
  }
  function stacked(s, tab) {
    if (tab === "records") return s.phase === "recruit" ? null : stack([{ name: "Records", view: recordsView(s) }, { name: "History", view: historyView(s) }]);
    if (tab === "league") {
      var p = [];
      if (s.season) p.push({ name: "Season", view: seasonView(s) }, { name: "League", view: leagueView(s) });
      if (s.level === "college" && s.school) p.push({ name: "Draft", view: draftView(s) });
      return p.length ? stack(p) : null;
    }
    if (tab === "team") return stack([rosterReady(s) ? { name: "Roster", view: rosterView(s) } : null, s.rb && s.phase !== "recruit" ? { name: "Staff and Rivals", view: staffView(s) } : null, s.rb ? { name: "Awards", view: awardsView(s) } : null]);
    return null;
  }

  function view(s, tab) {
    migrate(s);
    /* a career saved while the old one-step portal was open */
    if (s.phase === "portal" && !s.market) R.openPortal(s);
    if (tab === "inbox") return inboxView(s);
    var st = stacked(s, tab); if (st) return st;
    if (tab === "records") return recordsView(s);
    if (tab === "staff" && s.rb) return staffView(s);
    if (tab === "awards" && s.rb) return awardsView(s);
    if (tab === "player") return playerView(s);
    if (tab === "training") return trainingView(s);
    if (tab === "life" && s.rb) return Life.view(s, btn);
    if (tab === "season") return seasonView(s);
    if (tab === "league") return leagueView(s);
    if (tab === "draft") return draftView(s);
    if (tab === "history") return historyView(s);
    var q = s.queue[0];
    if (q && q.k === "levelup" && !canUpgrade(s).length) { s.queue.shift(); q = s.queue[0]; }
    if (q) return queueView(s, q);
    return phaseView(s);
  }

  /* Your team's roster as cards: starters first, then everyone else. Reads the same roster the League tab shows. */
  var ROSTER_SPOTS = { QB: 1, RB: 1, WR: 3, TE: 1, OL: 5, DL: 4, LB: 3, CB: 2, S: 2, K: 1 };
  var ROSTER_GROUPS = [["Offense", ["QB", "RB", "WR", "TE", "OL"]], ["Defense", ["DL", "LB", "CB", "S"]], ["Special teams", ["K"]]];
  function rosterReady(s) { try { return !!(s.rb && s.phase !== "recruit" && s.phase !== "commit" && (s.level === "college" || s.level === "nfl") && L.roster(s, L.myId(s)).length); } catch (e) { return false; } }
  function rosterView(s) {
    var id = L.myId(s), list = L.roster(s, id), st = L.strength(s, id), b = [];
    var out = {}; try { L.injuries(s, id, s.week).forEach(function (h) { out[h.name] = h; }); } catch (e) {}
    var used = {};
    var rate = { Offense: st.off, Defense: st.def };
    ROSTER_GROUPS.forEach(function (g) {
      var cards = [];
      g[1].forEach(function (pos) {
        var n = ROSTER_SPOTS[pos], men = list.filter(function (p) { return p.pos === pos; }).slice(0, n);
        men.forEach(function (p) { used[p.key] = 1; cards.push({ pos: pos, name: p.name, ovr: p.ovr, stars: starRating(p.ovr), me: !!p.me, out: !!out[p.name], act: "lg:open:" + id + ":" + p.key, age: p.age }); });
      });
      b.push({ t: "heading", text: g[0] + (rate[g[0]] ? " " + rate[g[0]] : "") });
      b.push({ t: "roster", players: cards });
    });
    var rest = list.filter(function (p) { return !used[p.key]; });
    if (rest.length) {
      b.push({ t: "heading", text: "Backups" });
      b.push({ t: "table", head: ["Pos", "Player", isCollege(s) ? "Yr" : "Age", "OVR"], rows: rest.map(function (p) { return [p.pos, p.name + (p.me ? " (you)" : ""), isCollege(s) ? (YEAR_NAMES[Math.min(p.year, 4)] || "").slice(0, 2) : String(p.age), String(p.ovr)]; }) });
    }
    return { title: "Roster", blocks: b, actions: [] };
  }
  function staffView(s) {
    var b = Staff.view(s, btn);
    b.push({ t: "heading", text: "Rivals" });
    b = b.concat(Rivals.view(s));
    return { title: "Staff and Rivals", blocks: b, actions: [] };
  }
  function awardsView(s) {
    var lv = s.phase === "recruit" || s.phase === "commit" ? "hs" : isCollege(s) ? "college" : "pro";
    var b = Awards.view(s, lv, btn, projectionText);
    if (lv === "college" && s.year >= 3 && s.phase === "offseason" && !s.flags["proday" + s.calYear]) {
      b.push({ t: "heading", text: "Pro day" });
      b.push({ t: "text", text: "One workout for the scouts this offseason." });
      b.push({ t: "choices", items: Object.keys(Awards.PRO_DAY).map(function (k) { return btn("awards:proday:" + k, Awards.PRO_DAY[k].label, { desc: Awards.PRO_DAY[k].desc }); }) });
    }
    return { title: "Awards and Honors", blocks: b, actions: [] };
  }
  function inboxView(s) {
    var list = Inbox.list(s), b = [];
    if (!list.length) b.push({ t: "text", text: "No mail yet. Schools, coaches, the league office and the people in your life write here." });
    else b.push({ t: "mail", items: list.map(function (m) {
      return { id: "inbox:open:" + m.id, del: "inbox:del:" + m.id, from: m.from, subject: m.subject, label: m.label, kind: m.kind, read: m.read, open: String(s.mailOpen) === String(m.id), body: m.body };
    }) });
    var un = Inbox.unread(s);
    return { title: "Inbox", blocks: b, actions: list.length ? [btn("inbox:readall", "Mark all read", { primary: !!un, disabled: !un }), btn("inbox:clear", "Clear read mail", {})] : [] };
  }
  function recordsView(s) {
    Rec.ensure(s);
    var lv = s.recLevel || (s.phase === "recruit" || s.phase === "commit" ? "hs" : Rec.levelOf(s)), b = [chips("records:", [["hs", "High School"], ["college", "College"], ["pro", "Pro"], ["hl", "Highlights"], ["series", "Rivals"], ["share", "Share"]], lv)];
    if (lv === "hl") return { title: "Highlight Reel", blocks: b.concat(HL.view(s, btn)), actions: [] };
    if (lv === "series") return { title: "Rivalries", blocks: b.concat(Rivals.view(s)), actions: [] };
    if (lv === "share") {
      var note = s.shareNote || ""; s.shareNote = "";
      return { title: "Share Your Career", blocks: b.concat([{ t: "share", card: Share.card(shareInfo(s)), note: note }]), actions: [] };
    }
    var mine = Rec.yours(s);
    b.push({ t: "kv", rows: [["Records broken", String(s.records.broken)], ["Records tied", String(s.records.tied)], ["Records you hold now", String(mine.filter(function (x) { return x.r.you; }).length)]] });
    Rec.rows(s, lv).forEach(function (sec) {
      b.push({ t: "heading", text: sec.heading });
      b.push({ t: "table", head: ["Record", "Mark", "Holder", "Year"], rows: sec.list.map(function (x) { return x.cells; }), marks: sec.list.map(function (x) { return x.you; }) });
    });
    b.push({ t: "text", text: "Yellow rows are yours. Break a mark in a game, season or career and it goes in the book." });
    return { title: "League Records", blocks: b, actions: [] };
  }

  function queueView(s, q) {
    if (q.k === "msg") return { title: q.title, blocks: q.blocks, actions: [btn("next", "Continue", { primary: true })] };
    if (q.k === "mock") return { title: "Mock Draft", blocks: [{ t: "kv", rows: [["Your projection", projectionText(projectedPick(stock(s)))]] }, boardBlock(s)], actions: [btn("next", "Continue", { primary: true })] };
    if (q.k === "exam") {
      return { title: q.kind === "midterm" ? "Midterm Week" : "Finals Week", blocks: [
        { t: "text", text: "Current GPA " + gpa(s).toFixed(2) + ". You need 2.00 to stay eligible. How do you handle it?" },
        gradeBars(s),
        { t: "choices", items: [
          btn("exam:normal", "Take it as you are", { desc: "No bonus, no cost" }),
          btn("exam:cram", "Cram all night", { desc: "Grades +5, energy -18" }),
          btn("exam:cheat", "Buy the answer key", { desc: "Grades +11... unless you're caught", danger: true })] }], actions: [] };
    }
    if (q.k === "event") {
      var ev = D.EVENTS.filter(function (e) { return e.id === q.id; })[0];
      return { title: ev.title, blocks: [{ t: "text", text: ev.text }, { t: "choices", items: ev.options.map(function (o, i) {
        return btn("event:" + i, o.label, { desc: fxText(s, o.fx) + (o.risk ? " (risky)" : "") });
      }) }], actions: [] };
    }
    if (q.k === "dilemma") {
      var dl = D.DILEMMAS.filter(function (e) { return e.id === q.id; })[0];
      return { title: dl.title, blocks: [{ t: "heading", text: "Dilemma" }, { t: "text", text: fillText(s, dl.text) }, { t: "choices", items: dl.options.map(function (o, i) {
        return btn("dilemma:" + i, fillText(s, o.label), { desc: arrowText(s, o.fx, !!o.risk) });
      }) }], actions: [] };
    }
    if (q.k === "scene") return Life.sceneView(s, q, btn);
    if (q.k === "story") return Story.view(s, q, btn);
    if (q.k === "inj") return Injury.decisionView(s, btn);
    if (q.k === "off") return OffField.view(s, q, btn);
    if (q.k === "press") {
      var p = D.PRESS[q.i];
      return { title: "Press Conference", blocks: [{ t: "text", text: "Reporter: \"" + p.q + "\"" }, { t: "choices", items: p.a.map(function (x, i) { return btn("press:" + i, x[0]); }) }], actions: [] };
    }
    if (q.k === "scout") {
      return { title: "Scout Visit", blocks: [
        { t: "text", text: "A " + nflTeam(q.team).name + " scout stopped by practice. \"" + D.INTERVIEW[q.q].q + "\"" },
        { t: "choices", items: D.INTERVIEW[q.q].a.map(function (x, i) { return btn("scout:" + i, x[0]); }) }], actions: [] };
    }
    if (q.k === "levelup") {
      return { title: "Level Up!", blocks: [
        { t: "rating", ovr: ovr(s), stars: starRating(ovr(s)) },
        { t: "text", text: "XP level " + s.xl + ". Pick an attribute to improve (" + s.sp + " skill point" + (s.sp > 1 ? "s" : "") + ")." },
        attrBlock(s), upgradeChoices(s)], actions: [btn("level:later", "Save for later")].concat(s.sp > 1 ? [btn("level:auto", "Spend all for me")] : []) };
    }
    return { title: "...", blocks: [], actions: [btn("next", "Continue")] };
  }

  var FX_NAMES = { ol: "Line chemistry", wr: "Receiver chemistry", coach: "Coach chemistry", team: "Locker room", grades: "Grades", energy: "Energy", pop: "Fans", trust: "Coach", char: "Character", money: "Money" };
  function fxText(s, fx) {
    var out = Object.keys(fx).filter(function (k) { return SKILL_FX.indexOf(k) < 0 && !(k === "grades" && !isCollege(s)); }).map(function (k) {
      if (k === "money") return (fx[k] > 0 ? "+" : "-") + money(Math.abs(fx[k]));
      return FX_NAMES[k] + " " + (fx[k] > 0 ? "+" : "") + fx[k];
    });
    var xp = fxXP(fx);
    if (xp) out.push("XP " + (xp > 0 ? "+" : "") + xp);
    return out.join(", ") || "Nothing changes";
  }

  function gradeBars(s) {
    return { t: "bars", rows: s.classes.map(function (c) { return [c.name, Math.round(c.grade), 100, letterClass(c.grade), c.grade < 70 ? "bad" : c.grade >= 85 ? "good" : ""]; }) };
  }
  function depthBlock(s) {
    var rank = depth(s);
    var rows = [["You", Math.round(myEval(s)), 110, starText(ovr(s)) + " " + ovr(s) + " | " + roomLabel(rank), s.starter ? "good" : ""]];
    others(s).forEach(function (o) {
      rows.push([o.name + (o.injured ? " (hurt)" : ""), Math.round(rivalEval(o)), 110, (YEAR_NAMES[o.yr] || "") + " " + Math.round(o.ovr), ""]);
    });
    rows.sort(function (a, z) { return z[1] - a[1]; });
    return [{ t: "heading", text: "QB room - coach's rating (you are " + roomLabel(rank) + ")" }, { t: "bars", rows: rows }];
  }

  function phaseView(s) {
    var v = { title: "", blocks: [], actions: [] }, b = v.blocks, a = v.actions;
    switch (s.phase) {
      case "create":
        v.title = "New QB Career";
        b.push({ t: "create", archetypes: D.ARCHETYPES, recruits: D.RECRUIT, hs: HS.states().map(function (st) {
          return { st: st, name: HS.STATES[st].name, regions: HS.regions(st).map(function (r) { return { name: r, schools: HS.schools(st, r).map(function (x) { return x[0] + " (" + x[1] + ")"; }), ids: HS.schools(st, r).map(function (x) { return x[0]; }) }; }) };
        }) });
        break;
      case "commit":
        v.title = "National Signing Day";
        b.push({ t: "text", text: "You're a " + ovr(s) + " overall quarterback. Pick your college. Bigger programs mean better teammates and tougher QB battles. Scheme fit and the QB coach decide how fast you develop." });
        b.push({ t: "cards", items: s.offers.map(function (o, i) { return offerCard(s, o, "commit:" + i, "Commit"); }) });
        break;
      case "camp":
        v.title = (isCollege(s) ? YEAR_NAMES[s.year] : "Year " + s.year) + " Training Camp";
        b.push({ t: "text", text: "You vs " + s.rival.name + " (" + Math.round(s.rival.ovr) + " OVR)" + (s.starter ? " - defend your job." : " - win the job.") });
        if (s.camp.log.length) b.push({ t: "table", head: ["Drill", "You", "Him"], rows: s.camp.log });
        if (s.camp.step < 3) {
          var d = DRILLS[s.camp.drills[s.camp.step]];
          b.push({ t: "heading", text: "Drill " + (s.camp.step + 1) + " of 3: " + d.name });
          var key = { acc: "skill", arm: "str" }[d.attr] || d.attr; // drill names to rating names
          b.push({ t: "text", text: "Tests " + ATTR_NAMES[key] + " (yours: " + s.rb[key] + " of " + CAP[key] + ")" });
          b.push({ t: "choices", items: [
            btn("drill:safe", APPROACH.safe.name, { desc: "Steady, predictable score" }),
            btn("drill:normal", APPROACH.normal.name, { desc: "Some swing either way" }),
            btn("drill:risk", APPROACH.risk.name, { desc: "Could shine, could flop" })] });
        } else {
          b.push({ t: "heading", text: "Final test: the scrimmage" });
          b.push({ t: "text", text: "Play it yourself for the biggest swing in the battle, or let it be simulated." });
          b.push({ t: "options", items: optionButtons(s) });
          a.push(btn("scrim:play", "Play scrimmage", { primary: true }), btn("scrim:sim", "Sim it"), btn("scrim:skip", "Skip"));
        }
        break;
      case "week": weekView(s, v); break;
      case "gameday": gamedayView(s, v); break;
      case "offseason":
        v.title = "Offseason";
        b.push({ t: "kv", rows: [["Year completed", YEAR_NAMES[s.year]], ["Overall", String(ovr(s))], ["Career GPA", cumGpa(s).toFixed(2)], ["Draft projection", projectionText(projectedPick(stock(s)))]] });
        if (mustTransfer(s)) {
          b.push({ t: "text", text: "Your two years at " + s.school.name + " are up. Junior college players have to move on: open the transfer portal and find a four year school." });
          a.push(btn("portal", "Enter the transfer portal", { primary: true }));
        } else if (s.year < 4) {
          b.push({ t: "heading", text: "Return to school: spring focus" });
          b.push({ t: "choices", items: [
            btn("spring:books", "Hit the books", { desc: "Safer grades, less development" }),
            btn("spring:balanced", "Balanced", { desc: "A bit of both" }),
            btn("spring:ball", "Football first", { desc: "Most development, grades at risk" })] });
          if (!s.flags["portal" + s.year]) a.push(btn("portal", "Transfer portal", { confirm: "Enter the transfer portal? Your coach will find out." }));
        }
        if (s.year >= 3 && !mustTransfer(s)) a.push(btn("declare", "Declare for the draft", { primary: s.year === 4, confirm: s.year < 4 ? "Leave school early and enter the draft?" : "" }));
        break;
      case "recruit": case "portal": R.view(s, v); break;
      case "combine":
        v.title = "Scouting Combine";
        if (s.draft.log.length) b.push({ t: "table", head: ["Drill", "Result", "Stock"], rows: s.draft.log });
        if (s.draft.step < 3) {
          b.push({ t: "heading", text: ["40 Yard Dash", "Throw Velocity", "Accuracy Gauntlet"][s.draft.step] });
          b.push({ t: "choices", items: [btn("combine:smooth", "Stay smooth", { desc: "Perform near your rating" }), btn("combine:allout", "Go all out", { desc: "Bigger upside and downside" })] });
        } else {
          var item = s.draft.iq[s.draft.step - 3], test = D.IQ_TEST[item.i];
          b.push({ t: "heading", text: "Whiteboard " + (s.draft.step - 2) + " of 3" });
          b.push({ t: "text", text: test[0] });
          if (item.order.length < 3) b.push({ t: "text", text: "Your football IQ ruled out one wrong answer." });
          b.push({ t: "choices", items: item.order.map(function (k, i) { return btn("iq:" + i, test[k]); }) });
        }
        break;
      case "interviews":
        var d2 = s.draft, team = d2.teams[d2.ti], qn = team.qs[d2.qi], iq = D.INTERVIEW[qn.i];
        v.title = "Interview " + (d2.ti + 1) + "/" + d2.teams.length + ": " + nflTeam(team.uid).name;
        b.push({ t: "text", text: "Scouting note: this front office loves " + TRAITS[team.fav] + "." });
        b.push({ t: "heading", text: "Question " + (d2.qi + 1) + " of " + team.qs.length });
        b.push({ t: "text", text: "\"" + iq.q + "\"" });
        b.push({ t: "choices", items: qn.order.map(function (k, i) { return btn("answer:" + i, iq.a[k][0]); }) });
        break;
      case "mockFinal":
        v.title = "Final Mock Draft";
        b.push({ t: "big", text: projectionText(projectedPick(stock(s))) });
        b.push(boardBlock(s));
        b.push({ t: "heading", text: "Team interest" });
        b.push({ t: "table", head: ["Team", "Interest", "Their QB"], rows: s.draft.teams.map(function (t) {
          return [nflTeam(t.uid).name, t.score >= 13 ? "Very high" : t.score >= 8 ? "High" : t.score >= 4 ? "Some" : "Low", s.teams[t.uid].qbOvr + " OVR"];
        }) });
        a.push(btn("startDraft", "Draft Day", { primary: true }));
        break;
      case "draftDay":
        v.title = "Draft Day";
        var r = s.draft.round;
        if (!r) b.push({ t: "text", text: "You're on the couch with your family. The commissioner walks to the podium..." });
        else {
          var rows = s.draft.others.filter(function (q) { return roundOf(q.pick) <= r; }).map(function (q) { return ["#" + q.pick, nflTeam(s.draft.order[(q.pick - 1) % 32]).name, q.name]; });
          b.push({ t: "heading", text: "Through round " + r + " - quarterbacks taken" });
          b.push(rows.length ? { t: "table", head: ["Pick", "Team", "QB"], rows: rows } : { t: "text", text: "No quarterbacks yet." });
          var wd = (s.world && s.world.drafts[s.calYear]) || [], top = wd.filter(function (k) { return k[0] <= r * 32 && k[0] > (r - 1) * 32 && !k[6] && k[3] !== "QB"; }).slice(0, 8);
          b.push({ t: "heading", text: "Round " + r + " picks" });
          b.push({ t: "table", head: ["Pick", "Team", "Player", "Pos", "School"], rows: top.map(function (k) { return ["#" + k[0], nflTeam(k[1]).name, k[2], k[3], k[4]]; }) });
          b.push({ t: "text", text: "Your phone is quiet..." });
        }
        a.push(btn("draftNext", r ? "Next round" : "Start round 1", { primary: true }));
        break;
      case "springMarket":
        v.title = "Spring League Tryouts";
        b.push({ t: "text", text: "Choose a league to try out for. Your ratings and reputation affect your chances." });
        ["CFL", "UFL"].forEach(function (lg) { a.push(btn("springTry:" + lg, lg + " tryout", { disabled: !!(s.triedSpring && s.triedSpring[lg]) })); });
        a.push(btn("springRetire", "Retire"));
        break;
      case "springSeason":
        v.title = s.springPro.league + " Season";
        b.push({ t: "kv", rows: [["Week", String(s.springPro.games + 1)], ["Record", s.springPro.wins + "-" + (s.springPro.games - s.springPro.wins)], ["Passing yards", String(s.springPro.yds)]] });
        a.push(btn("springGame", "Simulate game", { primary: true }));
        break;
      case "springReturn":
        v.title = "Spring Free Agency";
        a.push(btn("springAgain", "Return for another season"), btn("springRetire", "Retire"));
        break;
      case "udfa":
      case "freeAgency":
        v.title = s.phase === "udfa" ? "Free Agent Offers" : "Free Agency";
        b.push({ t: "cards", items: s.offers.map(function (o, i) { return contractCard(s, o, "sign:" + i); }) });
        if (s.phase === "udfa" && s.springPro) a.push(btn("springAgain", "Return to spring football"));
        if (s.phase === "freeAgency") {
          var fa = s.fa || { asked: {} };
          b.push({ t: "text", text: "Your market value: " + (fa.v >= 84 ? "franchise quarterback" : fa.v >= 75 ? "starter" : fa.v >= 68 ? "bridge starter" : "backup") + ". Negotiating can raise an offer 12% but a team may refuse or walk away." });
          b.push({ t: "choices", items: s.offers.map(function (o, i) { return btn("ask:" + i, "Negotiate with " + nflTeam(o.uid).name, { disabled: !!fa.asked[o.uid + ":" + i], desc: fa.asked[o.uid + ":" + i] ? "Already asked" : "Try for +12%" }); }) });
          if (!fa.waited) a.push(btn("wait", "Wait a week", { confirm: "Hold out for more offers? Some may disappear." }));
          a.push(btn("retire", "Retire", { confirm: "Retire for good?" }));
        }
        break;
      case "nflOffseason":
        v.title = "Offseason";
        b.push({ t: "kv", rows: [["Age", String(s.age)], ["Overall", String(ovr(s))], ["Contract", Math.max(0, s.contract.years - 1) + " yr left after this, " + money(s.contract.salary) + "/yr"], ["Role", s.starter ? "Starter" : onSquad(s) ? "Practice squad" : "Backup"], ["Career earnings", money(s.money)]] });
        b.push({ t: "heading", text: "Offseason training" });
        b.push({ t: "choices", items: [
          btn("train:mind", "Film and footwork", { desc: "The most XP" }),
          btn("train:body", "Strength program", { desc: "Good XP. Slows aging" }),
          btn("train:rest", "Rest and recover", { desc: "Slows aging most, gains fans" })] });
        if (!s.starter && s.contract.years > 1 && !s.flags["trade" + s.year]) a.push(btn("trade", "Request trade"));
        if (s.age >= 29) a.push(btn("retire", "Retire", { confirm: "Retire for good?" }));
        break;
      case "trade":
        v.title = "Trade Options";
        b.push({ t: "cards", items: s.offers.map(function (o, i) { return contractCard(s, o, "acceptTrade:" + i); }) });
        a.push(btn("acceptTrade:stay", "Stay put"));
        break;
      case "retired":
        v.title = "Career Over";
        var h = hofScore(s);
        b.push({ t: "text", text: s.retireNote });
        b.push({ t: "big", text: !s.nfl.g ? "NEVER MADE THE LEAGUE" : h >= 150 ? "FIRST BALLOT HALL OF FAMER" : h >= 90 ? "HALL OF FAMER" : h >= 50 ? "FRANCHISE LEGEND" : h >= 22 ? "SOLID PRO" : "JOURNEYMAN", tone: h >= 90 ? "gold" : "" });
        b.push({ t: "kv", rows: [["Legacy score", String(h)], ["NFL record as starter", s.nfl.w + "-" + s.nfl.l], ["Passing", s.nfl.yds + " yds, " + s.nfl.td + " TD, " + s.nfl.int + " INT"], ["Rushing", s.nfl.ryds + " yds, " + s.nfl.rtd + " TD"], ["Earnings", money(s.money)]] });
        b.push({ t: "list", items: s.awards.length ? s.awards : ["No awards"] });
        if (comebackOk(s)) {
          b.push({ t: "heading", text: "Not done yet?" });
          b.push({ t: "text", text: (s.retYears ? "You have been away " + s.retYears + " year" + (s.retYears > 1 ? "s" : "") + ". " : "") + "Each year away costs ratings and teams notice. You can come back at any time until about 45." });
          if (s.age <= 43) a.push(btn("waitYear", "Sim a year", { desc: "Watch the league go on without you, then decide." }));
          a.push(btn("comeback:NFL", "Comeback: NFL", { desc: "Free agency. Teams make offers based on what you still have." }), btn("comeback:UFL", "Comeback: UFL", { desc: "Tryout. Easier to make a roster." }), btn("comeback:CFL", "Comeback: CFL", { desc: "Tryout. Spring season, a path back to the NFL." }));
        }
        break;
    }
    return v;
  }

  function offerCard(s, o, id, label) {
    var c = college(o.school), seen = !o.scheme || o.visited;
    var lines = [D.TIERS[c.tier || "d1"].name, "Prestige " + stars(c.prestige), "Academics " + ["", "Easy", "Relaxed", "Average", "Tough", "Elite"][c.academics],
      "Offense " + o.off + "  Defense " + o.def,
      seen ? "QB1: " + o.starter.name + " (" + o.starter.ovr + " OVR, " + YEAR_NAMES[o.starter.yr] + ")" : "QB room: never visited"];
    if (seen) lines.push(o.starter.ovr > ovr(s) + 2 ? "You'd have to battle for it" : o.starter.ovr >= ovr(s) - 4 ? "Open competition" : "Job is yours to lose");
    return { title: c.name, color: c.c1, button: { id: id, label: o.walkOn ? "Walk on" : label }, lines: lines.concat(R.offerLines(s, o)) };
  }
  function contractCard(s, o, id) {
    var t = s.teams[o.uid];
    return { title: nflTeam(o.uid).name, button: { id: id, label: "Sign" }, lines: [
      (o.resign ? "Re-sign. " : "") + "Role: " + (o.role || "Compete"),
      o.years + " yr, " + money(o.salary) + " per year",
      (o.bonus ? "Signing bonus " + money(o.bonus) : "No signing bonus"),
      "Offense " + t.off + "/10  Defense " + t.def + "/10",
      "Current QB: " + t.qb + " (" + t.qbOvr + " OVR, age " + t.qbAge + ")"].concat(o.need ? [o.need] : [], o.note ? [o.note] : []) };
  }

  function weekView(s, v) {
    var g = currentGame(s), b = v.blocks, st = status(s);
    v.title = g.label + (g.bye ? " - Bye" : "");
    if (!g.bye) b.push({ t: "text", text: "Next: " + (g.home ? "vs " : "at ") + oppName(g) + (g.rivalry ? " - RIVALRY GAME" : "") });
    var warn = [];
    if (st === "banned") warn.push("You are INELIGIBLE this week.");
    if (st === "injured") warn.push("Injured: " + s.injury + " game(s) left.");
    if (isCollege(s) && gpa(s) < 2.3) warn.push("GPA warning: " + gpa(s).toFixed(2) + ". Study!");
    if (s.energy < 35) warn.push("You're exhausted. Rest to avoid injury.");
    if (warn.length) b.push({ t: "text", text: warn.join(" "), tone: "bad" });
    var rows = [["Energy", Math.round(s.energy), 100, "", s.energy < 35 ? "bad" : ""], ["Coach trust", Math.round(s.trust), 100, ""]];
    if (isCollege(s)) rows.push(["GPA", +gpa(s).toFixed(2), 4, "", gpa(s) < 2.3 ? "bad" : ""]);
    b.push({ t: "bars", rows: rows });
    /* The opponent and what you know about them. */
    if (!g.bye) {
      var tr = oppTrait(s, g), known = s.plan.indexOf("scout") >= 0;
      b.push({ t: "heading", text: "Scouting report" });
      var starTxt = starLines(s, g);
      if (starTxt.length) b.push({ t: "text", text: "Defenders to game-plan around: " + starTxt.join("; ") + ". Expect them to make plays on your drives." + (known ? "" : " Scout them to learn how to beat them.") });
      b.push({ t: "text", text: known && tr ? tr.name + ": " + tr.desc + (tr.drill ? " Counter with " + D.ACTIVITIES[tr.drill].name + " and the " + D.FOCUS[tr.focus].name + " focus." : "") : "Not scouted. Book a Scout Report session to see how " + oppName(g) + " plays, then counter it." });
    }
    freshWeek(s); normPlan(s);
    var tw = weekTwist(s), found = s.combos || {}, en = s.energy, days = [];
    b.push({ t: "heading", text: "The week" });
    if (tw.desc) b.push({ t: "text", text: tw.name + ". " + tw.desc, tone: "dim" });
    s.plan.forEach(function (id, i) {
      var a = D.ACTIVITIES[id];
      en = clamp(en + a.energy + (tw.id === "fresh" && (id === "rest" || id === "ice") ? 6 : 0), 0, 100);
      days.push({ day: D.DAYS[i].name, theme: D.DAYS[i].theme, pick: a.name, desc: a.desc, energy: Math.round(en), low: en < 35,
        counter: !g.bye && trait0(s, g) && D.ACTIVITIES[id] && trait0(s, g).drill === id && s.plan.indexOf("scout") >= 0,
        options: dayMenu(s, i).map(function (k) {
          var x = D.ACTIVITIES[k];
          return { id: "day:" + i + ":" + k, label: x.name, desc: x.desc + " (" + (x.energy > 0 ? "+" : "") + x.energy + " energy)", on: k === id };
        }) });
    });
    b.push({ t: "week", days: days, end: Math.round(clamp(en + 30, 0, 100)) });
    var focus = s.focus || "balanced";
    var live = comboHits(s.plan, g.bye ? null : oppTrait(s, g)).filter(function (c) { return found[c.id]; });
    if (live.length) b.push({ t: "text", text: "Combos on: " + live.map(function (c) { return c.name; }).join(", ") + "." });
    b.push({ t: "heading", text: "Game plan" });
    b.push({ t: "options", items: Object.keys(D.FOCUS).map(function (k) { return { id: "focus:" + k, label: D.FOCUS[k].name, on: focus === k }; }) });
    b.push({ t: "text", text: D.FOCUS[focus].desc, tone: "dim" });
    var got = D.COMBOS.filter(function (c) { return found[c.id]; }).length, left = D.COMBOS.filter(function (c) { return !found[c.id]; });
    b.push({ t: "text", text: "Combos discovered: " + got + " of " + D.COMBOS.length + (left.length ? ". Coach's tip: " + comboTip(s, left) : ". You found them all."), tone: "dim" });
    depthBlock(s).forEach(function (x) { b.push(x); });
    v.actions.push(btn("preset:auto", "Coach's pick", { desc: "Reset the week to what autopilot would book" }));
    v.actions.push(btn("advance", g.bye ? "Finish week" : "To game day", { primary: true }));
    v.actions.push(btn("opt:autostyle", "Autopilot: " + AUTO_NAMES[s.autoStyle || "balanced"], { desc: "How auto sim books your weeks" }));
    v.actions.push(btn("ffwd", "Auto sim ahead", { confirm: "Autopilot books each week for you: it rests when you're tired, studies when grades slip, scouts and counters the opponent, and heals injuries. It stops for exams, injuries, depth chart changes and the postseason." }));
  }

  var AUTO_NAMES = { balanced: "Balanced", grind: "Grind", scholar: "Scholar", spotlight: "Spotlight" };
  /* A hint that gives away one half of a combo you haven't found. */
  function trait0(s, g) { return oppTrait(s, g); }
  function comboTip(s, left) {
    var c = left[(hash(s.name.last + (s.week || 0) + s.calYear) % left.length)];
    var first = c.need[0].charAt(0) === "*" ? c.need[1] : c.need[0];
    return "Try pairing " + D.ACTIVITIES[first].name + " with something that fits.";
  }

  function optionButtons(s) {
    return [btn("opt:difficulty", "Difficulty: " + DIFFICULTY[s.opts.difficulty]), btn("opt:length", "Quarter: " + LENGTHS[s.opts.length])];
  }

  function rankTag(s, id) {
    if (!isCollege(s) || !s.season) return "";
    L.ensure(s);
    var r = L.rankOf(s, id);
    return r <= 25 ? " #" + r : "";
  }
  function recordText(s, id) { L.ensure(s); var t = L.records(s)[id]; return t ? t.w + "-" + t.l + (t.t ? "-" + t.t : "") : ""; }
  function gamedayView(s, v) {
    var g = currentGame(s), b = v.blocks, st = status(s);
    if (g.bye) { v.title = "Bye Week"; b.push({ t: "text", text: "No game. Heal up." }); v.actions.push(btn("bye", "Continue", { primary: true })); return; }
    v.title = "Game Day: " + g.label;
    var me = myStrength(s);
    b.push({ t: "matchup", info: matchupInfo(s, g, true) });
    try { // key players on both sides
      var rowsFor = function (id) { var out = L.injuries(s, id, s.week).map(function (h) { return h.name; }); return L.roster(s, id).filter(function (p) { return out.indexOf(p.name) < 0; }).slice().sort(function (x, y) { return y.ovr - x.ovr; }).slice(0, 3).map(function (p) { return [p.name, p.pos, String(p.ovr)]; }); };
      var mine = rowsFor(L.myId(s)), theirs = rowsFor(g.opp), kp = [];
      for (var ki = 0; ki < 3; ki++) kp.push([(mine[ki] || ["", "", ""]).join(" ").trim() , (theirs[ki] || ["", "", ""]).join(" ").trim()].map(function (x) { return x.replace(/^(.*) (\S+) (\d+)$/, "$1, $2 $3"); }));
      b.push({ t: "heading", text: "Key players" });
      b.push({ t: "table", head: [myTeamName(s), oppName(g)], rows: kp });
      var sl = starLines(s, g);
      if (sl.length) b.push({ t: "text", text: "Watch for: " + sl.join("; ") + "." });
    } catch (e) { /* no league at this level */ }
    try {
      var hurt = L.injuries(s, g.opp, s.week);
      if (hurt.length) b.push({ t: "text", text: "Injury report, " + oppName(g) + ": " + hurt.map(function (h) { return h.name + " (" + h.pos + ", " + h.what + ", " + h.weeks + " wk)"; }).join("; ") + "." });
      var mineHurt = L.injuries(s, L.myId(s), s.week);
      if (mineHurt.length) b.push({ t: "text", text: "Your team is missing: " + mineHurt.map(function (h) { return h.name + " (" + h.pos + ", " + h.weeks + " wk)"; }).join("; ") + "." });
    } catch (e3) { /* college or no league */ }
    var edge = me.off - g.def, edge2 = me.def - g.off;
    b.push({ t: "text", text: "Your offense is " + (edge >= 4 ? "well ahead of" : edge <= -4 ? "behind" : "even with") + " their defense. Your defense is " + (edge2 >= 4 ? "well ahead of" : edge2 <= -4 ? "behind" : "even with") + " their offense." });
    if (st === "starter") {
      b.push({ t: "text", text: "You're starting. Play the game yourself or sim it." });
      b.push({ t: "options", items: optionButtons(s) });
      if (s.injury > 0 && s.inj) Injury.view(s, btn).forEach(function (x) { b.push(x); });
      v.actions.push(btn("play", "Play game", { primary: true }), btn("sim", "Sim game"));
    } else {
      b.push({ t: "text", text: st === "banned" ? "You're ineligible. The team plays without you." : st === "injured" ? "You're on the injury report." : onSquad(s) ? "You're on the practice squad. Keep working: a call-up can come any week." : "You're the backup. Stay ready: injuries and blowouts happen." });
      v.actions.push(btn("sim", onSquad(s) ? "Watch from home" : st === "backup" ? "Watch from sideline" : "Sit out", { primary: true }));
    }
    v.actions.push(btn("opt:autostyle", "Autopilot: " + AUTO_NAMES[s.autoStyle || "balanced"], { desc: "How auto sim books your weeks" }));
    v.actions.push(btn("ffwd", "Auto sim ahead", { confirm: "Autopilot books each week for you: it rests when you're tired, studies when grades slip, scouts and counters the opponent, and heals injuries. It stops for exams, injuries, depth chart changes and the postseason." }));
  }

  function attrBlock(s) {
    var top = limits(s), locked = pips(s.max) - pips(top);
    return { t: "attrs", locked: locked > 0, rows: ATTRS.map(function (k) { return [ATTR_NAMES[k], s.rb[k], s.max[k], CAP[k], top[k]]; }) };
  }
  function upgradeChoices(s) {
    var open = canUpgrade(s);
    return { t: "choices", items: ATTRS.map(function (k) {
      var can = open.indexOf(k) >= 0;
      var why = s.rb[k] < s.max[k] ? "Unlocks in the NFL" : "At your potential";
      return btn("level:" + k, ATTR_NAMES[k] + (can ? " " + s.rb[k] + " > " + (s.rb[k] + 1) : " " + s.rb[k]), { desc: can ? "Spend 1 skill point" : why, disabled: !can });
    }) };
  }

  function audibles(iq) { return clamp(Math.ceil(iq / 2), 1, 5); }
  function playerView(s) {
    var b = [];
    b.push({ t: "rating", ovr: ovr(s), stars: starRating(ovr(s)) });
    if (s.inj) b = b.concat(Injury.view(s, btn));
    if (s.biz) b = b.concat(OffField.panel(s, btn));
    b.push({ t: "bars", rows: [["Energy", Math.round(s.energy), 100, ""], ["Coach trust", Math.round(s.trust || 0), 100, ""], ["Fans", Math.round(s.pop), 100, ""], ["Character", Math.round(s.char), 100, ""]] });
    var rows = [["Style", D.ARCHETYPES.filter(function (a) { return a.id === s.arch; })[0].name], ["Age", String(s.age)], ["Scouts' potential", s.pot >= 93 ? "Generational" : s.pot >= 87 ? "Star" : s.pot >= 82 ? "Starter" : "Limited"], ["Injury risk", injuryRisk(s)], ["Audibles per half", String(audibles(s.rb.iq))]];
    if (s.level === "nfl") { rows.push(["Contract", s.contract.years + " yr, " + money(s.contract.salary) + "/yr"], ["Drafted", s.draftPick ? "Pick #" + s.draftPick : "Undrafted"]); }
    rows.push([s.level === "nfl" ? "Earnings" : "NIL money", money(s.money)]);
    b.push({ t: "heading", text: "Profile" });
    b.push({ t: "kv", rows: rows });
    /* Objectives and upcoming events are read straight from the career state. */
    var goals = [], hm = home(s);
    (hm.todo || []).forEach(function (x) { goals.push(x.label); });
    if (!s.starter && s.phase !== "retired" && s.level !== "hs") goals.push("Win the starting job (you are No. " + (s.depthRank || depth(s)) + " on the depth chart)");
    if (s.level === "college" && s.year < 4) goals.push("Reach " + (YEAR_NAMES[s.year + 1] || "the next year") + " eligible and in good standing");
    b.push({ t: "heading", text: "Objectives" });
    b.push(goals.length ? { t: "list", items: goals } : { t: "text", text: "Nothing pressing. Play the next game." });
    if (s.schedule && s.week < s.schedule.length && s.phase !== "retired") {
      b.push({ t: "heading", text: "Upcoming" });
      b.push({ t: "table", head: ["Game", "Opponent"], rows: s.schedule.slice(s.week, s.week + 5).map(function (g) { return [g.label, g.bye ? "Bye week" : (g.home ? "vs " : "at ") + oppName(g)]; }) });
    }
    b.push({ t: "heading", text: "Milestones" });
    var ms = (s.awards || []).slice().reverse();
    if (s.records && s.records.broken) ms.push(s.records.broken + (s.records.broken === 1 ? " record broken" : " records broken"));
    b.push(ms.length ? { t: "list", items: ms.slice(0, 12) } : { t: "text", text: "No awards yet. Win games, break records and they show up here." });
    return { title: "Career", blocks: b, actions: [] };
  }
  /* Ratings, XP, skill points and classes: the things you train. */
  function trainingView(s) {
    var b = [];
    b.push({ t: "rating", ovr: ovr(s), stars: starRating(ovr(s)) });
    b.push(attrBlock(s));
    b.push({ t: "xp", level: s.xl, have: s.xp, need: xpNeeded(s), got: 0 });
    if (isCollege(s) && !canUpgrade(s).length && pips(s.max) > pips(s.rb)) b.push({ t: "text", text: "You've gone as far as college can take you. XP counts again in the NFL, or after a breakout." });
    if (s.sp > 0 && !canUpgrade(s).length && isCollege(s)) b.push({ t: "text", text: "Skill points saved for the NFL: " + s.sp });
    if (s.sp > 0 && canUpgrade(s).length && s.phase !== "retired") {
      b.push({ t: "heading", text: "Skill points to spend: " + s.sp });
      b.push(upgradeChoices(s));
    }
    if (s.level === "college" && s.classes) {
      b.push({ t: "heading", text: "Classes - term GPA " + gpa(s).toFixed(2) });
      b.push(gradeBars(s));
      if (s.gpaHist.length) b.push({ t: "kv", rows: [["Career GPA", cumGpa(s).toFixed(2)]] });
    }
    return { title: "Training", blocks: b, actions: [] };
  }

  /* The playoff tree as it stands: each slot is a team or a first round game; later rounds are open. */
  function bracketBlock(p) {
    var seedOf = function (id) { return p.field.indexOf(id) + 1; };
    var team = function (id) { return id ? { name: String(id), seed: seedOf(id) || 0, me: id === p.me } : { name: "TBD", seed: 0, me: false }; };
    var cur = p.slots.map(function (x) { return x && x.a ? [team(x.a), team(x.b)] : [team(x)]; });
    var rounds = [], names = p.rounds || [], r = 0;
    rounds.push({ name: names[0] || "Round 1", games: cur });
    var size = cur.length;
    while (size > 1) {
      size = Math.ceil(size / 2); r++;
      var g = []; for (var i = 0; i < size; i++) g.push([team(null), team(null)]);
      rounds.push({ name: size === 1 ? "Final" : (names[r] || "Round " + (r + 1)), games: g });
    }
    return { t: "bracket", rounds: rounds };
  }
  function seasonView(s) {
    var b = [], st = s.season.stats;
    b.push({ t: "heading", text: "This season" });
    b.push({ t: "kv", rows: [["Team record", s.season.w + "-" + s.season.l], ["Your starts", String(st.gs)], ["Passing", st.cmp + "/" + st.att + ", " + st.yds + " yds, " + st.td + " TD, " + st.int + " INT"], ["Rushing", st.ratt + " car, " + st.ryds + " yds, " + st.rtd + " TD"], ["Season grade", seasonGrade(s) ? letter(seasonGrade(s)) + " (" + seasonGrade(s) + ")" : "-"]] });
    if (s.season.results.length) b.push({ t: "heading", text: "Results" });
    if (s.season.results.length) b.push({ t: "table", head: ["Game", "Opponent", "Result", "You"], rows: s.season.results });
    if (s.post && s.post.field && s.post.type === "playoff") {
      var ps = s.post;
      b.push({ t: "heading", text: (L.tierOf(s) === "d1" ? "CFP" : "Playoff") + " field - you are No. " + ps.seed });
      if (ps.slots && ps.slots.length) b.push(bracketBlock(ps));
      b.push({ t: "table", head: ["Seed", "Team", ""], rows: ps.field.map(function (id, i) { return [String(i + 1), id, id === ps.me ? "You" : ps.champs.indexOf(id) >= 0 ? "Champion" : ""]; }) });
    }
    if (s.schedule && !s.post && s.week < s.schedule.length && s.phase !== "offseason" && s.phase !== "nflOffseason") {
      b.push({ t: "heading", text: "Remaining" });
      b.push({ t: "table", head: ["Game", "Opponent"], rows: s.schedule.slice(s.week).map(function (g) { return [g.label, g.bye ? "Bye week" : (g.home ? "vs " : "at ") + oppName(g)]; }) });
    }
    return { title: s.calYear + " Season", blocks: b, actions: [] };
  }

  /* ---------- the rest of the league ---------- */
  function lg(s) {
    if (!s.lg || s.lg.level !== s.level) s.lg = { level: s.level, page: "standings", group: null, team: null, player: null, cat: "pass" };
    return s.lg;
  }
  function leagueAct(s, what, value) {
    var v = lg(s);
    if (what === "page") { v.page = value; v.player = null; if (value === "teams") v.team = null; }
    else if (what === "group") v.group = value;
    else if (what === "cat") v.cat = value;
    else if (what === "team") { v.page = "teams"; v.team = value; v.player = null; }
    else if (what === "player") v.player = value === "" ? null : value;
  }
  function chips(prefix, list, current) {
    return { t: "options", items: list.map(function (c) { return btn(prefix + c[0], c[1], { on: String(c[0]) === String(current) }); }) };
  }
  function teamFromKey(s, key) { return isCollege(s) ? key : Number(key); }
  function recText(t) { return t.w + "-" + t.l + (t.t ? "-" + t.t : ""); }
  function leagueView(s) {
    L.ensure(s);
    var v = lg(s), b = [chips("lg:page:", [["standings", "Standings"], ["leaders", "Leaders"], ["teams", "Teams"], ["draft", "Draft"]], v.page)];
    if (v.page === "draft") draftPage(s, b);
    else if (v.page === "leaders") leadersPage(s, v, b);
    else if (v.page === "teams") teamsPage(s, v, b);
    else standingsPage(s, v, b);
    return { title: (isCollege(s) ? "College " : "NFL ") + s.calYear, blocks: b, actions: [] };
  }
  function draftPage(s, b) {
    if (isCollege(s)) {
      var cls = L.classOf(s, s.calYear).slice(0, 24);
      b.push({ t: "heading", text: "Draft watch: " + s.calYear + " seniors" });
      b.push({ t: "text", text: "The best seniors in the country. Every year the top of this list is drafted onto NFL rosters, and they will be on those teams when you get there." });
      b.push({ t: "table", head: ["#", "Player", "Pos", "School", "OVR"], rows: cls.map(function (p, i) { return [String(i + 1), p.name, p.pos, p.school, String(p.ovr)]; }) });
      return;
    }
    L.ensureDrafts(s);
    var years = s.world ? Object.keys(s.world.drafts).sort() : [], yr = years[years.length - 1];
    if (!yr) { b.push({ t: "text", text: "No draft class has reached the league yet. After the next draft, the first round shows up here." }); return; }
    var picks = s.world.drafts[yr].filter(function (k) { return k[0] <= 32; });
    b.push({ t: "heading", text: yr + " draft: first round" });
    b.push({ t: "table", head: ["Pick", "Team", "Player", "Pos", "School"], rows: picks.map(function (k) { return ["#" + k[0], nflTeam(k[1]).name, k[2] + (k[6] ? " (you)" : ""), k[3], k[4]]; }) });
    var mineRook = L.roster(s, L.myId(s)).filter(function (p) { return p.pick; });
    if (mineRook.length) {
      b.push({ t: "heading", text: "Drafted by your team" });
      b.push({ t: "table", head: ["Player", "Pos", "School", "Pick", "OVR"], rows: mineRook.map(function (p) { return [p.name, p.pos, p.school, "#" + p.pick, String(p.ovr)]; }) });
    }
  }
  function standingsPage(s, v, b) {
    var mine = L.myId(s), table = L.records(s);
    function rows(list, cells) {
      return { rows: list.map(cells), act: list.map(function (t) { return "lg:team:" + t.id; }), hi: list.map(function (t) { return t.id; }).indexOf(mine) };
    }
    function grid(head, list, cells) { var r = rows(list, cells); return { t: "table", head: head, rows: r.rows, act: r.act, hi: r.hi }; }
    var options = isCollege(s) ? [["top", D.TIERS[L.tierOf(s)].poll]].concat(L.groups(s).map(function (g) { return [g, g]; })) : [["div", "Divisions"], ["AFC", "AFC seeds"], ["NFC", "NFC seeds"]];
    var group = options.some(function (o) { return o[0] === v.group; }) ? v.group : options[0][0];
    b.push(chips("lg:group:", options, group));
    if (group === "top") {
      var poll = L.rankings(s), top = poll.slice(0, 25), at = poll.map(function (t) { return t.id; }).indexOf(mine);
      var list = at >= 25 ? top.concat(poll[at]) : top;
      var preseason = !s.league || !s.league.weeks.length;
      b.push({ t: "heading", text: preseason ? "Preseason Poll" : D.TIERS[L.tierOf(s)].poll });
      if (preseason) b.push({ t: "text", text: "Voters start with reputations. Results take over as the season goes." });
      b.push(grid(["Rank", "Team", "W-L", "Conf"], list, function (t) { return [String(poll.indexOf(t) + 1), t.id, recText(t), L.groupOf(s, t.id)]; }));
    } else if (group === "div") {
      var my = L.groupOf(s, mine);
      L.groups(s).sort(function (a, c) { return a === my ? -1 : c === my ? 1 : a < c ? -1 : 1; }).forEach(function (name) {
        b.push({ t: "heading", text: name });
        b.push(grid(["Team", "W", "L", "T", "PF", "PA"], L.groupTable(s, name, table), function (t) { return [L.teamName(s, t.id), String(t.w), String(t.l), String(t.t), String(t.pf), String(t.pa)]; }));
      });
    } else if (!isCollege(s)) {
      var seeds = L.seeds(s, L.CONFERENCES.indexOf(group));
      b.push(grid(["Seed", "Team", "W-L", "Division"], seeds, function (t) { var i = seeds.indexOf(t); return [(i + 1) + (i < 7 ? " *" : ""), L.teamName(s, t.id), recText(t), L.groupOf(s, t.id)]; }));
      b.push({ t: "text", text: "* In the playoffs if the season ended today." });
    } else {
      b.push(grid(["Team", "Conf", "Overall", "Rank"], L.groupTable(s, group, table), function (t) { var r = L.rankOf(s, t.id); return [t.id, t.cw + "-" + t.cl, recText(t), r <= 25 ? "#" + r : "-"]; }));
    }
    b.push({ t: "text", text: "Tap a team to see its roster." });
  }
  function leadersPage(s, v, b) {
    var cat = L.CATEGORIES.filter(function (c) { return c[0] === v.cat; })[0] || L.CATEGORIES[0];
    b.push(chips("lg:cat:", L.CATEGORIES.map(function (c) { return [c[0], c[1]]; }), cat[0]));
    var all = L.leaders(s, cat);
    if (!all.length) { b.push({ t: "text", text: "No games played yet this season." }); return; }
    var show = all.slice(0, 15), mineAt = all.map(function (x) { return !!x.p.me; }).indexOf(true);
    if (mineAt >= 15) show.push(all[mineAt]);
    var extra = cat[3];
    b.push({ t: "table", head: ["#", "Player", "Team", L.STAT_NAMES[cat[2]]].concat(extra.map(function (k) { return L.STAT_NAMES[k]; })),
      rows: show.map(function (x) { return [String(all.indexOf(x) + 1), x.p.name + " (" + x.p.pos + ")", L.teamName(s, x.id), String(x.st[cat[2]])].concat(extra.map(function (k) { return String(x.st[k]); })); }),
      act: show.map(function (x) { return "lg:open:" + x.id + ":" + x.p.key; }),
      hi: show.map(function (x) { return !!x.p.me; }).indexOf(true) });
  }
  function teamsPage(s, v, b) {
    if (v.team === null) {
      var mine = L.myId(s);
      b.push(chips("lg:team:", [[mine, "My team: " + L.teamName(s, mine)]], null));
      L.groups(s).forEach(function (name) {
        b.push({ t: "heading", text: name });
        b.push(chips("lg:team:", L.teamIds(s).filter(function (id) { return L.groupOf(s, id) === name; }).map(function (id) { return [id, L.teamName(s, id)]; }), null));
      });
      return;
    }
    var id = teamFromKey(s, v.team), roster = L.roster(s, id);
    var man = v.player && roster.filter(function (p) { return p.key === v.player; })[0];
    if (man) return playerPage(s, id, man, b);
    var st = L.strength(s, id), t = L.records(s)[id];
    b.push({ t: "options", items: [btn("lg:page:teams", "All teams")] });
    b.push({ t: "big", text: L.teamName(s, id) + rankTag(s, id) });
    b.push({ t: "kv", rows: [["Record", recText(t)], [isCollege(s) ? "Conference" : "Division", L.groupOf(s, id)], ["Offense / Defense", st.off + " / " + st.def]] });
    b.push({ t: "table", head: ["Pos", "Name", isCollege(s) ? "Yr" : "Age", "Ovr", "Stars"],
      rows: roster.map(function (p) { return [p.pos, p.name + (p.me ? " (you)" : "") + (p.breakout ? " ^" : ""), isCollege(s) ? (YEAR_NAMES[Math.min(p.year, 4)] || "").slice(0, 2) : String(p.age), String(p.ovr), starText(p.ovr)]; }),
      act: roster.map(function (p) { return "lg:player:" + p.key; }),
      hi: roster.map(function (p) { return !!p.me; }).indexOf(true) });
    b.push({ t: "text", text: "Tap a player for ratings and stats. ^ marks a breakout this offseason." });
  }
  function playerPage(s, id, p, b) {
    b.push({ t: "options", items: [btn("lg:player:", "Back to " + L.teamName(s, id))] });
    b.push({ t: "big", text: p.name });
    b.push({ t: "text", text: p.pos + " | " + L.teamName(s, id) + " | " + (isCollege(s) ? YEAR_NAMES[Math.min(p.year, 4)] || "" : "Age " + p.age) + (p.breakout ? " | Breakout season" : "") });
    b.push({ t: "rating", ovr: p.ovr, stars: starRating(p.ovr) });
    b.push({ t: "attrs", nokey: true, rows: L.KITS[p.pos].map(function (a) { return [L.LABELS[a[0]], p.rb[a[0]], p.rb[a[0]], a[2]]; }) });
    var line = (L.seasonStats(s)[id] || []).filter(function (x) { return x.p.key === p.key; })[0];
    if (line && line.st.g) {
      var rows = Object.keys(L.STAT_NAMES).filter(function (k) { return line.st[k]; }).map(function (k) { return [L.STAT_NAMES[k], String(line.st[k])]; });
      b.push({ t: "heading", text: "This season" });
      b.push({ t: "kv", rows: [["Games", String(line.st.g)]].concat(rows) });
    }
  }

  function draftView(s) {
    return { title: "Draft Stock", blocks: [
      { t: "big", text: projectionText(projectedPick(stock(s))) },
      { t: "text", text: "Scouts weigh your overall, potential, starts, game grades, awards and character." + (s.year < 3 ? " You can declare after your junior year." : "") },
      stockInfo(s).notes.length ? { t: "list", items: stockInfo(s).notes } : { t: "text", text: "No red flags." },
      boardBlock(s)], actions: [] };
  }

  function historyView(s) {
    var b = [];
    function line(t) { return [String(t.g), t.w + "-" + t.l + (t.t ? "-" + t.t : ""), t.cmp + "/" + t.att, String(t.yds), String(t.td), String(t.int), t.ryds + (t.rtd ? ", " + t.rtd + " TD" : "")]; }
    var HEAD = ["GP", "W-L", "Cmp/Att", "Yds", "TD", "INT", "Rush"];
    b.push({ t: "heading", text: "Regular season" });
    if (s.history.length) b.push({ t: "table", head: ["Year", "Team", "W-L", "GS", "Cmp/Att", "Yds", "TD", "INT", "Grd"], rows: s.history.map(function (h) { return [String(h.year), h.team, h.rec, String(h.gs), (h.cmp !== undefined ? h.cmp + "/" + h.att : "-"), String(h.yds), String(h.td), String(h.int), h.grade ? letter(h.grade) : "-"]; }) });
    else b.push({ t: "text", text: "No completed seasons yet." });
    var posts = s.history.filter(function (h) { return h.post; });
    b.push({ t: "heading", text: "Postseason" });
    if (posts.length) b.push({ t: "table", head: ["Year", "Team"].concat(HEAD), rows: posts.map(function (h) { return [String(h.year), h.team].concat(line(h.post)); }) });
    else b.push({ t: "text", text: "No playoff games yet." });
    var tot = [];
    [["College", s.college], ["Pro", s.nfl]].forEach(function (x) {
      var c = x[1]; if (!c || !c.g) { if (!(c && c.post && c.post.g)) return; }
      if (c.g) tot.push([x[0] + " regular season"].concat(line(c)));
      if (c.post && c.post.g) tot.push([x[0] + " postseason"].concat(line(c.post)));
    });
    if (tot.length) { b.push({ t: "heading", text: "Career totals" }); b.push({ t: "table", head: [""].concat(HEAD), rows: tot }); }
    if (s.awards.length) { b.push({ t: "heading", text: "Trophy case" }); b.push({ t: "list", items: s.awards }); }
    return { title: "Career History", blocks: b, actions: [] };
  }

  /* recruiting and the transfer portal */
  var R = Market({ mail: mail, D: D, clamp: clamp, rnd: rnd, ri: ri, chance: chance, gauss: gauss, pick: pick, shuffle: shuffle, randomName: randomName,
    college: college, ovr: ovr, addXP: addXP, btn: btn, money: money, stars: stars, cumGpa: cumGpa,
    gameGrade: gameGrade, hsMatch: hsMatch, yearName: function (y) { return YEAR_NAMES[y]; }, enroll: enroll, transfer: transferTo, tierOf: L.tierOf, base: L.baseOf, HS: HS });

  Life.bind({ clamp: clamp, ri: ri, chance: chance, pick: pick, applyFx: applyFx, money: money, isCollege: isCollege,
    randomName: randomName, cast: cast, arrow: arrowText, rnd: rnd, mail: mail });

  var QBEngine = {
    home: home,
    smartPlan: smartPlan,
    newState: newState, act: act, view: view, tabs: tabs, headerInfo: headerInfo,
    /* exposed for tests */
    injuryRisk: function (s, hits) { return Injury.risk(0.05, hits || 0); },
    ovr: ovr, gpa: function (s) { return gpa(s); }, stock: stock, projectedPick: projectedPick, status: status, passerRating: passerRating, gameGrade: gameGrade
  };
  root.QBEngine = QBEngine;
  if (typeof module !== "undefined" && module.exports) module.exports = QBEngine;
})(typeof window !== "undefined" ? window : globalThis);

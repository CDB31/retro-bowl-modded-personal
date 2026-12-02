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
    var BOARD = { 5: [5, 5, 5, 5, 5, 4, 4, 4, 3, 3], 4: [5, 5, 5, 4, 4, 4, 4, 3, 3, 2],
      3: [5, 4, 4, 3, 3, 3, 3, 2, 2, 1], 2: [4, 3, 2, 2, 2, 2, 1, 1, 1, 1] };
    var START_SCORE = { 2: [76, 80], 3: [83, 87], 4: [90, 93], 5: [95.5, 98] };
    var PERIODS = {
      hs: [
        { name: "June", title: "Camp Season", camp: true },
        { name: "September", title: "Season Opener", games: true },
        { name: "October", title: "District Play", games: true },
        { name: "November", title: "State Playoffs", games: true },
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
    var VISITS = { hs: 5, portal: 2 };

    function tierOf(c) { return D.TIERS[c.tier || "d1"]; }
    /* How hard a school asks for a recruit, and how it ranks among all schools. */
    function need(kind, c) { return NEED[kind][c.prestige] - tierOf(c).need; }
    function worth(c) { return { d1: 200, d2: 100, juco: 0 }[c.tier || "d1"] + c.prestige * 12; }
    function level(c) { return tierOf(c).short + " " + c.prestige; }
    var LOWER_BOARD = { 2: [["d2", 3], ["d2", 2], ["juco", 3], ["juco", 2]], 3: [["d2", 4], ["d2", 3], ["juco", 2]], 4: [["d2", 4]], 5: [] };

    function scheme(name) {
      var h = 0;
      for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 9973;
      return SCHEMES[h % SCHEMES.length];
    }
    function fit(arch, name) { return (FIT[arch] && FIT[arch][name]) || 0; }
    function fitText(f) { return f > 0 ? "great fit" : f < 0 ? "poor fit" : "fine"; }
    function minGpa(c) { return [0, 2.0, 2.0, 2.4, 2.9, 3.3][c.academics]; }
    function starsFor(score) { return score >= 95 ? 5 : score >= 89 ? 4 : score >= 81.5 ? 3 : 2; }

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
    function say(s, text) { s.market.news.push(text); }
    function bump(s, e, amount) { e.interest = clamp(e.interest + amount, 0, Math.max(ceiling(gapFor(s, e)), s.market.verbal === e.school ? 100 : 0)); }

    /* Offers appear, and are pulled, as interest, ratings and grades move. */
    function review(s, quiet) {
      var m = s.market;
      m.schools.forEach(function (e) {
        if (e.status === "gone") return;
        var c = college(e.school), gap = gapFor(s, e), grades = gpaOf(s) >= minGpa(c);
        var before = e.status;
        if (grades && e.interest >= 65 && gap >= -2) e.status = "offer";
        else if (e.status === "watch" && grades && e.interest >= 55 && gap >= -8 && gap < -2) e.status = "walkon";
        if (offered(e) && m.verbal !== e.school && (gap < -9 || gpaOf(s) < minGpa(c) - 0.15 || e.interest < 40)) {
          e.status = "watch"; e.promise = false;
          if (!quiet) say(s, e.school + (gpaOf(s) < minGpa(c) - 0.15 ? " pulled its offer over your grades." : " pulled its offer."));
        } else if (!quiet && e.status !== before) {
          if (e.status === "offer") say(s, e.school + " offered you a scholarship!");
          else if (e.status === "walkon") say(s, e.school + " offered a walk-on spot.");
        }
      });
    }

    function addSchool(s, prestige, interest, tier) {
      var m = s.market, skip = {};
      m.schools.forEach(function (e) { skip[e.school] = 1; });
      if (s.school) skip[s.school.name] = 1;
      var pool = D.COLLEGES.filter(function (c) { return c.prestige === prestige && (c.tier || "d1") === (tier || "d1") && !skip[c.name]; });
      if (!pool.length) return null;
      var c = pick(s, pool), e = profile(s, c, m.kind);
      var gap = m.score - need(m.kind, c);
      var keen = m.kind === "hs" ? 52 : 47; // transfers have to sell themselves
      e.interest = clamp(Math.round(interest === undefined ? keen + gap * 2.6 + gauss(s) * 7 - (m.penalty || 0) : interest), 8, Math.min(82, ceiling(gap)));
      m.schools.push(e);
      return e;
    }

    function newMarket(s, kind) {
      return { kind: kind, step: 0, actions: ACTIONS[kind], visits: VISITS[kind], schools: [], news: [], done: {}, focus: null, verbal: null, penalty: 0 };
    }

    function openHigh(s) {
      var m = s.market = newMarket(s, "hs");
      var range = START_SCORE[s.stars] || START_SCORE[3];
      m.score = Math.round((range[0] + rnd(s) * (range[1] - range[0])) * 10) / 10;
      m.startStars = s.stars;
      m.gpa = Math.round((2.6 + rnd(s)) * 100) / 100;
      (BOARD[s.stars] || BOARD[3]).forEach(function (p) { addSchool(s, p); });
      (LOWER_BOARD[s.stars] || []).forEach(function (t) { addSchool(s, t[1], undefined, t[0]); }); // Division II and junior colleges
      review(s, true);
      if (!offers(s).length) { // somebody always wants you
        var best = m.schools.slice().sort(function (a, b) { return gapFor(s, b) - gapFor(s, a); })[0];
        best.interest = 66; best.status = gapFor(s, best) >= -2 ? "offer" : "walkon";
      }
      s.offers = [];
      s.phase = "recruit";
      say(s, "Your senior year starts now. " + offers(s).length + " school" + (offers(s).length > 1 ? "s have" : " has") + " already offered.");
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
      m.must = here.tier === "juco";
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
      if (!m.final) {
        add("call", "Call the coach", "Interest up a little", 1);
        if (!offered(e)) add("film", "Send your film", "Interest up a little, more if you're good enough", 1);
        if (period.camp) add("camp", "Attend their camp", "Show out for a big jump, flop and lose interest", 1);
        add("visit", m.kind === "hs" ? "Official visit" : "Campus visit",
          e.visited ? "Already visited" : m.visits ? "Big interest boost, see the QB room (" + m.visits + " left)" : "No visits left", 1, e.visited || !m.visits);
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
      if (m.kind !== "hs" || m.final) return list;
      function add(id, label, desc) {
        var used = m.done[id];
        var o = btn("mk:" + id, label, { desc: used ? "Done for this month" : desc });
        o.disabled = !!used || m.actions < 1;
        list.push(o);
      }
      if (PERIODS.hs[m.step].camp) add("showcase", "National showcase", "Your recruiting rank can jump, or slide");
      add("train", "Train", "XP toward your ratings");
      add("study", "Study", "Raises your high school GPA");
      add("media", "Post highlights", "More fans, a little interest everywhere");
      return list;
    }

    function offerFrom(s, e) {
      return { school: e.school, walkOn: e.status === "walkon", off: e.off, def: e.def, starter: e.starter,
        scheme: e.scheme, coach: e.coach, nil: e.status === "walkon" ? 0 : e.nil, promise: !!e.promise,
        visited: e.visited, loyal: s.market.verbal === e.school };
    }

    function perform(s, id, name) {
      var m = s.market;
      if (!m || (s.phase !== "recruit" && s.phase !== "portal")) return;
      if (id === "open") { if (entry(s, name)) m.focus = name; return; }
      if (id === "back") { m.focus = null; return; }
      if (id === "end") { if (!m.final) endPeriod(s); return; }
      if (id === "skip") { if (m.kind === "hs") skip(s); return; }
      if (id === "stay") { if (m.kind === "portal" && !m.must) stay(s); return; }

      var e = m.focus && entry(s, m.focus);
      var list = e ? schoolActions(s, e) : personalActions(s);
      var action = list.filter(function (a) { return a.id === "mk:" + id; })[0];
      if (!action || action.disabled) return;
      m.news = [];
      if (!e) {
        m.done[id] = 1; m.actions--;
        if (id === "train") { var got = api.addXP(s, 24); say(s, got ? "Good work in the weight room and on the field. +" + got + " XP." : "Good work, but you're at your ceiling for now."); }
        if (id === "study") { m.gpa = Math.min(4, Math.round((m.gpa + 0.2) * 100) / 100); say(s, "GPA is now " + m.gpa.toFixed(2) + "."); }
        if (id === "media") { s.pop = clamp(s.pop + 5, 0, 100); m.schools.forEach(function (x) { if (x.status !== "gone") bump(s, x, 2); }); say(s, "Your highlights are getting around."); }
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
      m.done[id + e.school] = 1; m.actions--;
      if (id === "call") { var up = ri(s, 4, 8); bump(s, e, up); say(s, "Good talk with the " + e.school + " coaches."); }
      if (id === "film") { bump(s, e, ri(s, 2, 7) + (gapFor(s, e) > 0 ? 3 : 0)); say(s, e.school + " has your film."); }
      if (id === "camp") {
        var show = Math.round(clamp(gapFor(s, e) * 1.4 + gauss(s) * 9 + 8, -10, 22));
        bump(s, e, show);
        say(s, show >= 12 ? "You lit up the " + e.school + " camp." : show >= 2 ? "A solid day at the " + e.school + " camp." : "Rough day at the " + e.school + " camp.");
      }
      if (id === "visit") {
        m.visits--; e.visited = true; bump(s, e, ri(s, 9, 15));
        say(s, "Great visit to " + e.school + ". You got a look at the quarterback room.");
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
    function shift(s, amount, when) {
      var m = s.market, before = s.stars;
      m.score = Math.round(clamp(m.score + amount, 72, 99.9) * 10) / 10;
      s.stars = starsFor(m.score);
      say(s, when + " your grade went " + (amount >= 0.05 ? "up" : amount <= -0.05 ? "down" : "nowhere") + ": " + m.score.toFixed(1) + ".");
      if (s.stars > before) {
        say(s, "You're now a " + s.stars + " star recruit!");
        [Math.min(5, s.stars), Math.max(1, s.stars - 1)].forEach(function (p) {
          var e = addSchool(s, p);
          if (e) { e.interest = Math.max(e.interest, 56); say(s, e.school + " started recruiting you."); }
        });
      } else if (s.stars < before) say(s, "You dropped to " + s.stars + " stars.");
    }

    function highSchoolGames(s) {
      var m = s.market, games = ri(s, 3, 4), o = api.ovr(s);
      var wins = clamp(Math.round(games * (0.6 + (o - 55) * 0.012) + gauss(s) * 0.8), 0, games);
      var yards = Math.round(games * clamp(185 + (o - 55) * 6 + gauss(s) * 35, 80, 420));
      var td = Math.max(0, Math.round(games * clamp(1.8 + (o - 55) * 0.07 + gauss(s) * 0.5, 0.3, 5)));
      var int = Math.max(0, Math.round(games * clamp(0.8 - (o - 55) * 0.02 + gauss(s) * 0.3, 0, 2)));
      say(s, "Your team went " + wins + "-" + (games - wins) + ": " + yards + " yds, " + td + " TD, " + int + " INT.");
      api.addXP(s, 22 + wins * 4);
      shift(s, clamp(gauss(s) * 1.2 + (o - baseOvr(m.startStars)) * 0.15 + (wins / games - 0.55) * 1.2, -2.5, 2.5), "After those games");
    }

    function endPeriod(s) {
      var m = s.market, period = PERIODS[m.kind][m.step];
      m.news = [];
      if (period.games) highSchoolGames(s);
      m.schools.forEach(function (e) {
        if (e.status === "gone") return;
        if (m.verbal === e.school) { bump(s, e, 2); return; }
        var contacted = ["call", "film", "camp", "visit"].some(function (a) { return m.done[a + e.school]; });
        var drift = clamp(gapFor(s, e) * 0.7, -5, 4) + gauss(s) * 2.5 - (contacted ? 0 : 2) - (m.verbal ? 7 : 0);
        bump(s, e, Math.round(drift));
      });
      /* Other quarterbacks take spots while you wait. */
      shuffle(s, offers(s)).forEach(function (e) {
        if (m.verbal === e.school || offers(s).length < 2) return;
        var p = Math.min(5, college(e.school).prestige + ({ d1: 1, d2: 0, juco: -1 }[college(e.school).tier || "d1"]));
        var risk = (m.kind === "hs" ? 0.03 : 0.07) + Math.max(0, p - 2) * 0.045;
        if (m.kind === "hs" && m.step === 0) risk = 0;
        if (chance(s, risk * (e.interest >= 80 ? 0.4 : 1))) { e.status = "gone"; say(s, e.school + " took another quarterback."); }
      });
      if (m.kind === "hs") m.gpa = Math.max(1.5, Math.round((m.gpa - 0.06) * 100) / 100);
      m.step++;
      m.actions = ACTIONS[m.kind]; m.done = {}; m.focus = null;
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
        var last = m.schools.slice().sort(function (a, b) { return worth(college(a.school)) - worth(college(b.school)); })[0];
        last.status = "walkon";
        list = [offerFrom(s, last)];
      }
      list.forEach(function (o) { o.gpa = m.gpa; });
      s.offers = list;
      s.market = null;
      s.phase = "commit";
    }

    function sign(s, e) {
      var m = s.market, offer = offerFrom(s, e);
      if (m.kind === "hs") {
        offer.early = true; offer.gpa = m.gpa;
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
    function interestWord(v) { return v >= 80 ? "Very hot" : v >= 65 ? "Hot" : v >= 50 ? "Warm" : v >= 30 ? "Watching" : "Cold"; }
    function statusWord(s, e) {
      if (s.market.verbal === e.school) return "COMMITTED";
      return { offer: "OFFER", walkon: "WALK-ON", gone: "Closed", watch: interestWord(e.interest) }[e.status];
    }

    function schoolView(s, v, e) {
      var m = s.market, c = college(e.school), b = v.blocks, f = fit(s.arch, e.scheme);
      var known = e.visited;
      v.title = c.name;
      if (m.news.length) b.push({ t: "list", items: m.news.slice() });
      b.push({ t: "bars", rows: [["Interest in you", Math.round(e.interest), 100, statusWord(s, e), offered(e) ? "good" : e.status === "gone" ? "bad" : ""]] });
      var rows = [["Level", tierOf(c).name], ["Prestige", api.stars(c.prestige)], ["Conference", c.conf],
        ["Scheme", e.scheme + " (" + fitText(f) + ")"], ["Offense / Defense", e.off + " / " + e.def],
        ["Academics", "Needs " + minGpa(c).toFixed(1) + " GPA (yours " + gpaOf(s).toFixed(2) + ")"],
        ["QB1", known ? e.starter.name + ", " + e.starter.ovr + " OVR " + api.yearName(e.starter.yr) : "Visit to find out"],
        ["QB coach", known ? e.coach + " of 5" : "Visit to find out"],
        ["NIL a year", e.status === "walkon" ? "None for walk-ons" : offered(e) || known ? api.money(e.nil) : "Unknown"]];
      if (e.promise) rows.push(["Promise", "First shot at the starting job"]);
      b.push({ t: "kv", rows: rows });
      var list = schoolActions(s, e);
      if (list.length) {
        b.push({ t: "heading", text: m.final ? "Decision time" : "Actions left: " + m.actions });
        b.push({ t: "choices", items: list });
      } else b.push({ t: "text", text: "Their quarterback spot is closed to you." });
      v.actions.push(btn("mk:back", "Back to the board", { primary: true }));
    }

    function view(s, v) {
      var m = s.market, hs = m.kind === "hs", period = PERIODS[m.kind][m.step], b = v.blocks;
      var e = m.focus && entry(s, m.focus);
      if (e) return schoolView(s, v, e);
      v.title = hs ? period.name + ": " + period.title : "Transfer Portal: " + period.title;
      if (m.news.length) b.push({ t: "list", items: m.news.slice() });
      if (hs) {
        b.push({ t: "kv", rows: [["Recruit grade", m.score.toFixed(1) + " (" + s.stars + " star)"], ["High school GPA", m.gpa.toFixed(2)],
          ["Visits left", String(m.visits)], ["Actions this month", String(m.actions)],
          ["Commitment", m.verbal || "Open"]] });
        if (period.early) b.push({ t: "text", text: "Early signing is open: pick a school with an offer to sign now, or wait for February." });
      } else {
        b.push({ t: "kv", rows: m.why.map(function (r, i) { return [r[0], (i && r[1] > 0 ? "+" : "") + r[1]]; })
          .concat([["Market value", String(m.score)], [period.name + " of 3, actions", String(m.actions)], ["Visits left", String(m.visits)]]) });
        if (m.transfers) b.push({ t: "text", text: "You've transferred before, so schools are warier." });
        if (m.must) b.push({ t: "text", text: "Junior college lasts two years. Find a four year school." });
        else b.push({ t: "text", text: m.keep
          ? s.school.name + " wants you back: " + api.money(m.keep.nil) + " in NIL money if you stay."
          : s.school.name + " isn't fighting to keep you. Coming back will cost coach trust." });
      }
      b.push({ t: "heading", text: "Your board - tap a school" });
      var board = m.schools.slice().sort(function (a, z) {
        function rank(x) { return m.verbal === x.school ? 3 : offered(x) ? 2 : x.status === "gone" ? 0 : 1; }
        return rank(z) - rank(a) || z.interest - a.interest;
      });
      b.push({ t: "table", head: ["School", "Lvl", "Int", "Status"],
        rows: board.map(function (x) { return [x.school, level(college(x.school)), x.status === "gone" ? "-" : String(Math.round(x.interest)), statusWord(s, x)]; }),
        act: board.map(function (x) { return "mk:open:" + x.school; }) });
      var mine = personalActions(s);
      if (mine.length) { b.push({ t: "heading", text: "Work on yourself" }); b.push({ t: "choices", items: mine }); }
      if (hs) {
        v.actions.push(btn("mk:end", m.step === PERIODS.hs.length - 1 ? "Go to Signing Day" : "End " + period.name, { primary: true }));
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
      if (o.loyal) lines.unshift("You committed here");
      return lines;
    }

    return { openHigh: openHigh, openPortal: openPortal, perform: perform, view: view, offerLines: offerLines,
      fit: fit, scheme: scheme, marketValue: marketValue };
  }

  root.QBRecruit = QBRecruit;
  if (typeof module !== "undefined" && module.exports) module.exports = QBRecruit;
})(typeof window !== "undefined" ? window : globalThis);

/* QB Career: runs one career game inside the real Retro Bowl engine.

   The engine keeps everything in a single controller object, so a career game is
   set up by overwriting that object in memory. The player's own save is backed up
   first, saving is blocked while the game runs, and the page reloads afterwards,
   so the normal coaching career is left exactly as it was.

   The short _names below are the minified identifiers in html5game/RetroBowl.js;
   the comment next to each gives the original GameMaker name. */
(function () {
  "use strict";

  var BACKUP_KEY = "jaxqb_backup";
  var ROOM_MATCH = 17, ROOM_PRE_MATCH = 21;
  var OBJ_CONTROLLER = 64, OBJ_MATCH = 71, OBJ_PLAYER = 73;
  var QB = 1;
  /* Offense: 1 QB, 2 RB, 3 TE, 4 WR, 5 line. Defense: 6-9. Kicker: 10. */
  /* Deep enough that no formation has to put one man in two places: the engine reuses a player when a
     position runs short (two tight ends used to show the same name twice). */
  var ROSTER = [1, 2, 2, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 8, 8, 8, 8, 9, 9, 9, 10];
  var NEEDED = ["_si", "_wi", "_zi", "_Ai", "_Yi", "_4j", "_8j", "_bK", "_2N", "_ZX", "_zH", "_8p", "_jj", "_ik",
    "_Y41", "_7v", "_BD", "_yD", "_6k", "_Ev1", "__j", "_mf1", "_1d1", "_0p", "_Hj", "_m51", "_b11"];

  var active = null; // { cfg, ended, qbMap, onResult, onAbort }
  var hooked = false;

  function isGameKey(k) { return /RetroBowl/i.test(k); }
  function gameKeys() {
    var out = [];
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && isGameKey(k)) out.push(k); }
    return out;
  }
  function backup() {
    var data = {};
    gameKeys().forEach(function (k) { data[k] = localStorage.getItem(k); });
    localStorage.setItem(BACKUP_KEY, JSON.stringify(data)); // throws if storage is full
  }
  function restore() {
    var raw = localStorage.getItem(BACKUP_KEY);
    if (raw === null) return;
    var data = JSON.parse(raw);
    gameKeys().forEach(function (k) { if (!(k in data)) localStorage.removeItem(k); });
    Object.keys(data).forEach(function (k) { localStorage.setItem(k, data[k]); });
    localStorage.removeItem(BACKUP_KEY);
  }
  /* A tab closed or refreshed mid-game: put the real save back before the engine starts. */
  try { restore(); } catch (e) { console.error("QB career: could not restore save", e); }

  function controller() {
    if (typeof window._si !== "function") return null;
    var list = window._si(OBJ_CONTROLLER);
    for (var k in list) if (Object.prototype.hasOwnProperty.call(list, k)) return list[k];
    return null;
  }
  function inMatch() {
    var list = typeof window._si === "function" ? window._si(OBJ_MATCH) : null;
    for (var k in list) if (Object.prototype.hasOwnProperty.call(list, k)) return true;
    return false;
  }
  function problem() {
    var missing = NEEDED.filter(function (n) { return typeof window[n] !== "function"; });
    if (missing.length) return "This build of the game is missing: " + missing.join(", ");
    var c = controller();
    if (!c || c._Ej === undefined) return "The game is still loading. Try again in a few seconds.";
    if (inMatch()) return "Finish or quit the game you're playing first.";
    return "";
  }

  function sideFor(map) {
    if (!active) return null;
    var uid = Number(window._Ai(map, "uid"));
    if (uid === active.myUid) return active.cfg.my;
    if (uid === active.oppUid) return active.cfg.opp;
    return null;
  }
  /* How the level being played changes the game (see playbook/levels.js). */
  function tierOf(cfg) {
    var c = cfg || (active && active.cfg), L = window.QBLevels;
    return L.tier(c && c.tier || (c && c.level === "college" ? "college" : "pro"));
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function to10(rating) { return clamp(Math.round((rating - 48) / 5), 1, 10); }
  function hex(c) { return "$" + c.replace("#", ""); }

  function wrap(name, make) {
    var original = window[name];
    window[name] = make(original);
  }

  function installHooks() {
    if (hooked) return;
    hooked = true;
    /* team offense / defense strength */
    [["_BD", "off"], ["_yD", "def"]].forEach(function (pair) {
      wrap(pair[0], function (original) {
        return function (self, other, map) {
          var side = sideFor(map);
          if (!side) return original.apply(this, arguments);
          var v = to10(side[pair[1]]);
          window._Yi(map, pair[1] === "off" ? "offense" : "defense", v);
          return v;
        };
      });
    });
    /* Opposing defenders: the game gives every one the team-wide defence number, so a star
       and a scrub play the same. Each man is rated from his own place on the real roster. */
    wrap("_Y41", function (original) {
      return function (self, other) {
        if (!active) return original.apply(this, arguments);
        var pos = Number(self._O01), defs = active.cfg.opp && active.cfg.opp.defs;
        if (!(pos >= 6 && pos <= 9)) return original.apply(this, arguments);
        var level = tierOf().defShift; // defenders are slower and softer in high school, faster in the pros
        var has = defs && defs[pos] && defs[pos].length;
        var backs = (pos === 8 || pos === 9) ? tierOf().db : 0; // defensive backs are better the higher the level
        if (!has && !level && !backs && !(window.QBExtras && (window.QBExtras.settings.defense !== 1 || window.QBExtras.homeEdge()))) return original.apply(this, arguments);
        var m = window._jj(self, other, 71), arr = m._151, idx = window._7v(!m._0z ? 1 : 0, arr), old = arr[idx];
        var ex = window.QBExtras;
        var delta = level + backs + (ex ? (ex.settings.defense - 1) * 1.2 + ex.homeEdge() : 0); // difficulty setting and the road crowd
        if (has) {
          var n = active.defSeen[pos] = (active.defSeen[pos] || 0) + 1;
          var onField = { 6: 4, 7: 4, 8: 2, 9: 1 }[pos]; // defenders of each kind in a play, in the order the game creates them
          delta += defs[pos][Math.min((n - 1) % onField, defs[pos].length - 1)].delta;
        }
        try {
          arr[idx] = clamp(Number(old) + delta, 1, 15);
          return original.apply(this, arguments);
        } finally { arr[idx] = old; }
      };
    });
    /* s_load_uniform_file: paint college colours over the borrowed team slots */
    wrap("_6k", function (original) {
      return function (self, other, uid, uniformId, type) {
        var r = original.apply(this, arguments);
        if (!active || active.cfg.level !== "college") return r;
        var side = Number(uid) === active.myUid ? active.cfg.my : Number(uid) === active.oppUid ? active.cfg.opp : null;
        if (!side) return r;
        var u = window._jj(self, other, uniformId);
        var main = hex(side.c1), alt = hex(side.c2), away = Number(uid) !== active.homeUid;
        u._Tj = side.name.toUpperCase(); u._Uj = side.tla;
        u._hk = main; u._pk = alt;                        // helmet, logo
        u._wk = away ? "$ffffff" : main; u._Dk = away ? main : alt; // shirt, sleeve
        u._Kk = away ? main : alt; u._Rk = away ? alt : main;       // pants, stripe
        u._Yk = main; u._4l = main; u._bl = main;         // socks, end zone
        window._ik(self, other, uniformId);
        return r;
      };
    });
    /* s_get_string_week: title on the pre-game screen */
    wrap("_Ev1", function (original) {
      return function () { return active ? active.cfg.label : original.apply(this, arguments); };
    });
    /* s_get_num_audibles: per half, set by Football IQ */
    wrap("_m51", function (original) {
      return function () { return active ? clamp(Math.ceil(active.cfg.qb.iq / 2) - (window.QBExtras && window.QBExtras.homeEdge() ? 1 : 0), 1, tierOf().audibles) : original.apply(this, arguments); };
    });
    /* s_qb_run: once the quarterback takes off, Strength decides how hard he is to bring down */
    wrap("_b11", function (original) {
      return function (ball) {
        var r = original.apply(this, arguments);
        if (active && ball) toughen(ball);
        return r;
      };
    });
    /* s_savegame */
    wrap("__j", function (original) {
      return function () { if (!active) return original.apply(this, arguments); };
    });
    /* s_check_for_injury: the career mode handles injuries itself */
    wrap("_mf1", function (original) {
      return function () { return active ? 0 : original.apply(this, arguments); };
    });
    /* s_end_match */
    wrap("_1d1", function (original) {
      return function (match, other, outcome) {
        if (!active) return original.apply(this, arguments);
        if (active.ended) return; // the match screen can report the end a second time
        active.ended = true;
        var r;
        try { r = original.apply(this, arguments); }
        catch (e) { console.warn("QB career: skipped the game's season bookkeeping", e); }
        try { finish(match); } catch (e) { console.error("QB career: could not read result", e); abort("The result could not be read."); }
        return r;
      };
    });
    /* s_play: after the final whistle it advances the coaching season, which a
       one-game save doesn't have (a championship week crashes it) */
    wrap("_0p", function (original) {
      return function () { if (!active || !active.ended) return original.apply(this, arguments); };
    });
    /* room_goto: leaving the pre-game or match screens early abandons the game */
    wrap("_Hj", function (original) {
      return function (room) {
        if (active && !active.ended && room !== ROOM_MATCH && room !== ROOM_PRE_MATCH) { abort(""); return; }
        return original.apply(this, arguments);
      };
    });
  }

  function toughen(ball) {
    var players = window._si(OBJ_PLAYER);
    for (var k in players) {
      var man = players[k];
      if (man.id !== ball._X_ || man._7j !== active.qbMap || Number(man._O01) === 1) continue;
      var power = active.cfg.qb.pow;
      man._i51 = 1.2 + 0.25 * power; // strength in a tackle
      man._o51 = 18 + 2 * power;     // how much tackling it takes to drop him
      var arms = power >= 9 ? 2 : power >= 6 ? 1 : 0;
      if (Math.random() < power * 0.04) arms++;
      man._p51 = Math.max(Number(man._p51) || 0, Math.min(2, arms)); // stiff arms
      man._u51 = 2;
    }
  }

  /* Safety net: whatever the engine does when it builds a formation, one man is never on the field twice. */
  function dedupe() {
    var players = window._si(OBJ_PLAYER), seen = {}, fixed = 0;
    for (var k in players) {
      var man = players[k], map = man._7j;
      if (!(map > 0)) continue;
      if (seen[map]) { man._7j = -4; man._H51 = ""; fixed++; } else seen[map] = true;
    }
    return fixed;
  }

  /* Fatigue: sprinting wears a player down and a tired man loses a step, harder the lower his
     stamina. Every play adds to it by distance run; a dead ball (huddle, timeouts, a drive change)
     lets him recover, and the bench-less engine means everyone plays every snap, so the cost is
     real but modest: at most about 17% off a stamina-1 player's top speed late in a game. */
  var lastPos = {}, tick = null;
  function fatigueLoop() {
    if (!active || active.ended) { tick = null; return; }
    var ball = null, bl = window._si(74);
    for (var k in bl) { ball = bl[k]; break; }
    var dead = !ball || Number(ball._kp) === 0;
    var players = window._si(OBJ_PLAYER);
    for (var key in players) {
      var p = players[key]; if (!p || typeof p !== "object") continue; var prev = lastPos[p.id], sta = clamp(Number(p._B51) || 5, 1, 10);
      var f = p._jaxFat === undefined ? 1 : p._jaxFat;
      if (prev) {
        var d = Math.hypot(p.x - prev[0], p.y - prev[1]);
        if (d < 40) f -= (d * (0.00045 - sta * 0.00003)) * 0.17 * (window.QBExtras ? window.QBExtras.settings.fatigue : 1); // running tires: low stamina tires faster
      }
      if (dead) f += 0.00015 * (0.6 + sta * 0.08);                 // recovery between snaps
      p._jaxFat = clamp(f, 0.83, 1);
      lastPos[p.id] = [p.x, p.y];
    }
    tick = window.requestAnimationFrame(fatigueLoop);
  }
  /* Acceleration and momentum: nobody is at top speed on the first step. A stopped man gets back to full
     speed in about half a second, a hard cut costs him some of it, and a man who has stopped starts over. */
  function accel(p) {
    if (!active || active.ended || !p || typeof p !== "object") return 1;
    var wx = window.QBExtras && window.QBExtras.wx ? window.QBExtras.wx.speed : 1;
    var thr = Number(p._o71) || 0, dir = Number(p._541), a = p._jaxAcc === undefined ? 1 : p._jaxAcc;
    if (thr < 0.15) a = Math.max(0.5, a - 0.06);
    else {
      a = Math.min(1, a + 0.022);
      if (isFinite(dir) && p._jaxDir !== undefined) {
        var d = Math.abs(((dir - p._jaxDir + 540) % 360) - 180); // 0-180 degrees of turn since the last step
        if (d > 35) a = Math.max(0.62, a - (d / 180) * 0.3);
      }
    }
    p._jaxDir = isFinite(dir) ? dir : p._jaxDir;
    p._jaxAcc = a;
    return a * wx;
  }
  window._jaxAccel = accel;
  function startFatigue() { lastPos = {}; if (!tick) tick = window.requestAnimationFrame(fatigueLoop); }

  function finish(match) {
    var q = active.qbMap, human = Number(match._0z) ? 1 : 0;
    function stat(n) { return Number(window._Ai(q, "stat_" + n)) || 0; }
    var result = {
      id: active.cfg.id,
      my: Number(match._Sb1[human]) || 0,
      opp: Number(match._Sb1[human ? 0 : 1]) || 0,
      qb: { att: stat("attempts"), cmp: stat("complete"), yds: Math.round(stat("yards")), td: stat("touchdowns"), int: stat("int"),
        ratt: stat("rush_attempts"), ryds: Math.round(stat("rush_yards")), rtd: stat("rush_touchdowns"), fum: stat("fumbles") }
    };
    if (window.QBExtras) { var ex = window.QBExtras.summary(); result.hits = ex.hits; result.highlights = ex.highlights; result.playStats = ex.playStats; result.weather = ex.weather; window.QBExtras.stop(); }
    var done = active.onResult;
    done(result);
  }

  function abort(reason) {
    if (!active) return;
    var cb = active.onAbort;
    active.ended = true;
    if (window.QBExtras) window.QBExtras.stop();
    cb(reason);
  }

  /* Restore the player's own save and restart the engine on it. */
  function leave() {
    restore();
    location.reload();
  }

  function setAll(map, values) {
    Object.keys(values).forEach(function (k) {
      /* A missing value would only crash the engine later, mid-game, so refuse it before kickoff. */
      if (values[k] === undefined || values[k] !== values[k]) throw new Error("QB career: no value for " + k);
      window._Yi(map, k, values[k]);
    });
  }

  /* The engine picks a player's look from this number; deriving it from the name keeps it the same every game. */
  function lookNumber(name) {
    var n = 0;
    for (var i = 0; i < name.length; i++) n = (n * 31 + name.charCodeAt(i)) % 999;
    return n;
  }

  function buildRoster(c, cfg) {
    var talent = to10(cfg.my.off), dtalent = to10(cfg.my.def);
    var list = window._4j(), qbMap = null, used = {}, lastNames = {};
    lastNames[String(cfg.qb.last).toLowerCase()] = 1;
    ROSTER.forEach(function (pos) {
      var t = pos >= 6 && pos <= 9 ? dtalent : talent;
      var p = window._zH(c, c, pos, 22, clamp(t - 1, 1, 10), clamp(t, 1, 10));
      /* no two teammates share a last name, so a name on screen is one man */
      for (var tries = 0; tries < 30 && lastNames[String(window._Ai(p, "lname")).toLowerCase()]; tries++) p = window._zH(c, c, pos, 22, clamp(t - 1, 1, 10), clamp(t, 1, 10));
      lastNames[String(window._Ai(p, "lname")).toLowerCase()] = 1;
      window._Yi(p, "condition", 100);
      window._Yi(p, "attitude", 80);
      /* teammates come from the career's roster, with their names and ratings */
      var mate = cfg.mates && cfg.mates[pos] && cfg.mates[pos][used[pos] = (used[pos] || 0)];
      if (mate) {
        used[pos]++;
        lastNames[String(mate.last).toLowerCase()] = 1;
        setAll(p, { fname: mate.first, lname: mate.last, age: mate.age, randnum: lookNumber(mate.first + mate.last),
          skill: mate.skill, max_skill: mate.skill, strength: mate.strength, max_strength: mate.strength,
          speed: mate.speed, max_speed: mate.speed, stamina: mate.stamina, max_stamina: mate.stamina });
      }
      window._8j(list, p);
      if (pos === QB) qbMap = p;
    });
    var q = cfg.qb;
    var skill = clamp(q.skill, 1, 10), arm = clamp(q.str, 1, 10), speed = clamp(q.spd, 1, 7), stamina = clamp(q.sta, 1, 10);
    setAll(qbMap, {
      fname: q.first, lname: q.last, age: q.age, randnum: lookNumber(q.first + q.last),
      skill: skill, max_skill: skill, strength: arm, max_strength: arm,
      speed: speed, max_speed: speed, stamina: stamina, max_stamina: stamina,
      condition: clamp(Math.round(q.energy), 55, 100), attitude: 90, resting: 0, injury_week: 0
    });
    c._Ln = list;
    return qbMap;
  }

  function setupTeam(c, uid, side, college) {
    var map = window._zi(c._Ej, uid);
    var values = { offense: to10(side.off), defense: to10(side.def), wins: side.record[0], losses: side.record[1], ties: 0 };
    if (college) {
      values.name = side.name; values.tla = side.tla; values.roof = 0; values.rainfall = 20; values.snowfall = 10;
      values.colhelmet = hex(side.c1); values.colshirt = hex(side.c1); values.colpants = hex(side.c2); values.coltertiary = hex(side.c2);
    }
    setAll(map, values);
    return map;
  }

  /* Opens the game's own pre-match screen for a career game.
     Returns an error message, or "" when the game is on screen. */
  function launch(cfg, callbacks) {
    var why = problem();
    if (why) return why;
    var c = controller();
    try { backup(); } catch (e) { return "Browser storage is full, so your save couldn't be backed up. The game was not started."; }
    installHooks();
    if (window.QBExtras) window.QBExtras.start(cfg);
    var college = cfg.level === "college";
    startFatigue();
    window._jaxPace = tierOf(cfg).pace; // high schoolers are slower, the pros a touch faster, on both sides of the ball
    var myUid = college ? 0 : cfg.my.uid, oppUid = college ? 1 : cfg.opp.uid;
    active = { cfg: cfg, ended: false, myUid: myUid, oppUid: oppUid, homeUid: cfg.home ? myUid : oppUid,
      onResult: callbacks.onResult, onAbort: callbacks.onAbort, qbMap: null, defSeen: {} };
    try {
      var keep = { matchLength: cfg.length, difficulty: cfg.difficulty };
      window._bK(c, c);                               // fresh in-memory save
      var mine = setupTeam(c, myUid, cfg.my, college);
      setupTeam(c, oppUid, cfg.opp, college);
      c._Ip = myUid; c._Gp = mine;                    // my team
      c._fj = 2;                                      // year (timeouts are off in year 1)
      /* Weeks past the regular season get overtime until someone wins. */
      c._cn = cfg.bigGame ? window._8p(c, c) : cfg.postseason ? Number(c._Lo) + 1 : 3; // week
      c._co = 3;                                      // stage: pre-match
      c._dF = 1; c._0E = 0; c._qu = 0;                // no dilemma, intro or welcome popups
      c._GK = 1; c._HK = 1;                           // audible and bullet throw tutorials (would repeat every game)
      c._2t = keep.difficulty;                        // op_difficulty
      c._nH = college ? 6 : 4;                        // dynamic difficulty level
      c._Ws = keep.matchLength;                       // quarter length
      active.qbMap = buildRoster(c, cfg);
      c._Lp = window._4j();                           // fixture list: only this game
      window._2N(c, c, c._cn, cfg.home ? oppUid : myUid, cfg.home ? myUid : oppUid);
      window._ZX(c, c);                               // s_pre_match
    } catch (e) {
      console.error("QB career: could not start the game", e);
      if (window.QBExtras) window.QBExtras.stop();
      active = null;
      setTimeout(leave, 1500);
      return "The game could not be started. Reloading...";
    }
    return "";
  }

  window.QBMatch = { dedupe: dedupe, launch: launch, leave: leave, problem: problem, inMatch: inMatch, running: function () { return !!active && !active.ended; },
    qb: function () { return active && !active.ended ? active.cfg.qb : null; }, // the playbook reads his style
    context: function () { return active && !active.ended && active.cfg.tier ? { tier: active.cfg.tier, scheme: active.cfg.scheme, coach: active.cfg.coach, fit: active.cfg.fit } : null; } };
})();

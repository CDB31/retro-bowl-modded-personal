/* Playbook: call a pass, run or option play, send out the kicking team, or simulate part
   of the game (sim.js), before the snap. Works in every game. Leaving it alone keeps the game's own random plays.

   Your first call at the line is free; changing it costs an audible. The plays on offer
   depend on the starting quarterback's style.

   Quarterback runs and options snap on an arrow key (a tap on touch screens). The
   quarterback takes a couple of steps by himself, then he is yours. E gives or pitches.

   The short _names are minified identifiers in html5game/RetroBowl.js; the comment
   beside each gives the original GameMaker name. */
(function () {
  "use strict";

  var P = window.QBPlays, D = window.QBDefense, S = window.QBSim;
  var OBJ_CONTROLLER = 64, OBJ_PLAYER = 73, OBJ_MATCH = 71, OBJ_DIALOG = 46;
  var LIVE_FIRST = 2, LIVE_LAST = 3; // ball states while the quarterback still holds a live snap
  var SLOT_BY_NUMBER = { 2: "rb", 8: "h", 9: "x", 10: "y", 11: "z" };
  var OBJ_OFFENSE = 74, OBJ_DEFENSE = 75;
  var STUFFABLE = 5, HANDOFF = 19; // ball states: carried by a runner, being handed off
  var SIDE_LOW = 56, SIDE_HIGH = 544; // the closest a route point may get to either sideline
  var BUTTON_ROW = 90; // taps above this (screen units) belong to the game's own audible and kick buttons
  var AUTO_STEPS = 44; // pixels (about two steps) the quarterback moves before you take over
  var ARROWS = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 };
  var WASD = { w: "ArrowUp", a: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" }; // the same as the arrows
  var NEEDED = ["_si", "_361", "_eb1", "_j61", "_V01", "_a11", "_b11", "_qZ4", "_B31", "_221", "_Z01", "_Q01", "_cr", "_bg1", "_lB", "_hB", "_Ai", "_o01", "_281", "_181", "_a71", "_yb1", "_Zb1", "_v71"];

  var current = null;  // play being applied to the formation on the field
  var ownCall = false; // true while this file is the one rebuilding the play
  var tab = "pass";
  var called = false;    // a play has already been called for this snap
  var audibling = false; // the game's own audible button is rebuilding the play
  var snapped = false;
  var live = null;       // the play in progress: option choices, routes to hand back to the player
  var history = [];      // "run" or "pass" for each play you called, so the defense can learn
  var notice = "";
  var lined = {};        // player id by shirt slot (1 = QB), noted while lining up
  var touching = false, liftedAt = 0; // the finger or mouse button on the game
  var pointer = "";      // "mouse", "touch" or "pen": what last touched the screen
  var held = {};         // arrow keys held down
  var keySnap = false;   // an arrow key asked for the snap
  var scramble = false;  // Q: the quarterback moves with the arrows and can still throw
  var scrambleStart = null; // where he was when the pocket broke
  var lastState = 0;
  var coverMap = null, coverAt = 0; // who covers whom, worked out a few times a second

  function first(list) {
    for (var k in list) if (Object.prototype.hasOwnProperty.call(list, k)) return list[k];
    return null;
  }
  function match() { return first(window._si(OBJ_MATCH)); }
  function ball() { return window.global && window.global._d01 !== undefined ? first(window._si(window.global._d01)) : null; }
  function controller() { return first(window._si(OBJ_CONTROLLER)); }

  /* +1 when the wide side of the field is toward the bottom of the screen. */
  function wideSide(scrimY) { return scrimY > 300 ? -1 : 1; }

  /* ---------- placing players ---------- */
  function setPath(player, points) {
    if (player._W01 !== undefined && window._V01(player._W01)) window._a11(player._W01); // my_route
    player._W01 = -4;
    player._c71 = 0; // route point
    player._g61 = ""; // route name
    if (!points) return;
    var id = window._j61(15); // copy a straight route, then replace its points
    var path = window._ZS2._S1[id];
    var facing = Number(player._L11) < 0 ? -1 : 1;
    /* Keep every point inbounds: the engine flips the sideways direction below mid-field. */
    var flip = player.y > 300 ? -1 : 1;
    path._V1 = points.map(function (pt) {
      var abs = Math.max(SIDE_LOW, Math.min(SIDE_HIGH, player.y + pt[1] * flip));
      return new window._qZ4(pt[0] * facing, (abs - player.y) * flip, 100);
    });
    path._8h2 = path._V1.length;
    path._61 = 0;
    path._T1 = 0;
    path._tZ4();
    player._W01 = id;
  }

  function place(player, m) {
    var number = Number(player._851);
    lined[number] = player.id; // the game clears these numbers once the play is set
    var scrimX = Number(m._B01), scrimY = Number(m._C01), facing = Number(player._L11) < 0 ? -1 : 1;
    var formation = P.FORMATIONS[current.formation], side = wideSide(scrimY);
    if (number === 1) {
      player.x = scrimX - formation.qb * facing;
      player.y = scrimY;
      if (current.type === "handoff") setPath(player, null);
      else if (!current.qb) {
        /* A pass: a quarterback who starts close to the line drops back to about shotgun depth. */
        var drop = Math.max(0, 100 - formation.qb);
        setPath(player, drop > 8 ? [[0, 0], [-drop, 0]] : null);
      } else if (current.qb) {
        var pts = current.qb.pts;
        /* Run paths are written toward the wide side; flip them to match this snap. */
        setPath(player, pts && pts.map(function (pt) { return [pt[0], mirrored(pt[1], player.y, side)]; }));
      }
    } else {
      var slot = SLOT_BY_NUMBER[number];
      if (!slot) return; // linemen keep their places
      var spot = formation.spots[slot], job = current.routes[slot];
      var lineSide = spot[0] * side;
      player.x = scrimX - spot[2] * facing;
      player.y = scrimY + lineSide * spot[1];
      var blocking = job === "block" || job === "lead";
      player._651 = blocking ? 1 : 0; // te_blocking
      if (blocking) {
        /* Lead blockers pull toward the side the run is going. */
        var runSide = (current.runSide || 1) * side;
        setPath(player, P.BLOCKS[job].map(function (pt) { return [pt[0], mirrored(pt[1], player.y, runSide)]; }));
      } else if (job === "run") {
        setPath(player, current.paths[slot].map(function (pt) { return [pt[0], mirrored(pt[1], player.y, side)]; }));
      } else {
        setPath(player, P.ROUTES[job].pts);
      }
    }
    player._D61 = player.x; // route start
    player._E61 = player.y;
  }
  /* The game's own plays only know a handful of routes. Receivers on a coach's call (and on
     the computer's plays) sometimes run one of these instead, so no two plays look alike. */
  var EXTRA_ROUTES = ["stutter", "jerk", "whip", "wheel", "sluggo", "outUp", "deepDrag", "seam", "drag", "fade", "stick", "angle", "crossFlat", "go", "slant", "hitch", "out", "flat", "post", "corner", "curl", "dig", "comeback", "texas", "pivot", "quickOut", "shortHitch", "arrow", "snag", "shallowIn"];
  function stockVariety(player) {
    if (Number(player._O01) !== 4 || Number(player._651) || !window._V01(player._W01) || Math.random() > 0.4) return;
    var id = P.pickRoute(EXTRA_ROUTES, levelContext(), Math.random);
    setPath(player, P.ROUTES[id].pts);
  }

  /* The engine flips a route's sideways direction for players lined up below the middle
     of the field. Returns the value to store so that he moves `across` toward screen side `dir`. */
  function mirrored(across, startY, dir) { return across * dir * (startY > 300 ? -1 : 1); }

  /* ---------- hot route and the play log ---------- */
  /* H before the snap: the two receivers nearest the quarterback break off to quick hitches, the
     answer to a blitz you read. Blockers and backs staying in to block are left alone. */
  var hotUsed = false;
  function hotRoute() {
    var m = match(), b = m && ball();
    if (!m || !b || !preSnap(m, b) || hotUsed || !humanOnOffense(m)) return false;
    var qb = onOffense(1); if (!qb) return false;
    var pool = [];
    [NUMBER_BY_SLOT.x, NUMBER_BY_SLOT.y, NUMBER_BY_SLOT.h, NUMBER_BY_SLOT.z].forEach(function (n) {
      var p = onOffense(n);
      if (p && !Number(p._651) && window._V01(p._W01)) pool.push(p);
    });
    pool.sort(function (a, c) { return Math.abs(a.y - qb.y) - Math.abs(c.y - qb.y); });
    pool.slice(0, 2).forEach(function (p, i) { setPath(p, (i ? P.ROUTES.quickOut : P.ROUTES.shortHitch).pts.map(function (pt) { return pt.slice(); })); });
    hotUsed = pool.length > 0;
    notice = hotUsed ? "HOT ROUTES: quick throws" : "";
    return hotUsed;
  }
  /* What happened on each play, for the box score extras: gain, who was hit, what was called. */
  function recordSpot() {
    var X = window.QBExtras, m = match(), b = ball();
    if (!X || !m || !b) return;
    var qb = onOffense(1) || (live && live.qb);
    if (!qb || !qb._lT) return; // only your own offense
    var carrier = null, all = window._si(73);
    for (var k in all) if (all[k] && all[k].id === b._X_) { carrier = all[k]; break; }
    var facing = facingOf(qb), gain = carrier ? Math.round((carrier.x - Number(m._B01)) * facing / 20) : 0;
    X.spot({
      kind: current ? (current.type === "option" ? "option" : current.type ? "run" : "pass") : "pass",
      id: current ? current.id : "coach", name: current ? current.name : "Coach's call",
      gain: carrier && carrier._lT ? gain : 0, caught: !!carrier, qbCarry: !!(carrier && qb && carrier.id === qb.id),
      who: carrier ? String(window._Ai(carrier._7j, "lname") || "") : "", q: Number(m._Wy), time: Number(m._r11),
      down: Number(m._t11), dist: Number(m._l61), score: m._Sb1 ? [Number(m._Sb1[0]), Number(m._Sb1[1])] : null, human: Number(m._0z) ? 1 : 0
    });
  }

  /* ---------- hooks ---------- */
  /* A sneak that is stopped short is spotted where the push carried it (forward progress). */
  function forwardProgress() {
    var m = match(), b = ball();
    if (!m || !b || !live || !live.sneak || b._X_ !== live.carrier.id) return;
    var man = live.carrier, facing = facingOf(man), gained = (man.x - Number(m._B01)) * facing;
    var short = live.sneak * 20 - gained;
    if (short > 0) { man.x += short * facing; b.x += short * facing; }
  }

  function installHooks() {
    var spot = window._121;
    window._121 = function () { // s_ball_dead
      try { forwardProgress(); } catch (e) { console.error("Playbook: could not spot the ball", e); }
      try { recordSpot(); } catch (e) { console.error("Playbook: could not log the play", e); }
      return spot.apply(this, arguments);
    };
    var setPosition = window._361, setUpPlay = window._eb1, audible = window._bg1;
    window._361 = function (self) { // s_set_position_offense
      var r = setPosition.apply(this, arguments);
      if (current) {
        try { var m = match(); if (m) place(self, m); }
        catch (e) { console.error("Playbook: could not place a player", e); current = null; }
      }
      if (!current) { try { stockVariety(self); } catch (e) { console.error("Playbook: could not vary a route", e); } }
      return r;
    };
    window._eb1 = function () { // s_set_up_play: any play the game sets up itself is the coach's call
      if (!ownCall) { current = null; if (!audibling) called = false; }
      snapped = false; live = null; notice = ""; lined = {}; keySnap = false; hotUsed = false;
      var r = setUpPlay.apply(this, arguments);
      if (current) {
        try { lineUpDefense(); }
        catch (e) { console.error("Playbook: could not adjust the defense", e); }
      }
      return r;
    };
    /* Coverage: the game's defenders each chase the nearest receiver. Give them real jobs. */
    var findTarget = window._v71;
    window._v71 = function (self, other, id) { // s_find_target
      var original = findTarget.apply(this, arguments);
      try {
        var d = self && (self.id === id ? self : null), b = ball();
        if (!d || !b || Number(d._lT) === Number(onOffenseSide())) return original;
        var role = Number(d._O01);
        if (role !== 6 && role !== 7 && role !== 8 && role !== 9) return original;
        if (optionLive(b)) { var om = optionCoverage(); return om && om[d.id] !== undefined ? om[d.id] : original; }
        if (!coverActive(b)) return original;
        var map = coverage();
        return map && map[d.id] !== undefined ? map[d.id] : original;
      } catch (e) { return original; }
    };
    var swipes = window._681;
    window._681 = function () { // the runner's controls: the input that snapped the ball isn't one
      if (live && live.guard) {
        var busy = live.auto || touching || performance.now() - liftedAt < 220 || Object.keys(held).length > 0;
        if (busy) { window.global._J41 = 0; window.global._K41 = 0; return; }
        live.guard = false;
      }
      return swipes.apply(this, arguments);
    };
    [["pointerdown", true], ["touchstart", true], ["pointerup", false], ["pointercancel", false], ["touchend", false], ["touchcancel", false]].forEach(function (e) {
      window.addEventListener(e[0], function (event) {
        if (event.pointerType) pointer = event.pointerType;
        else if (e[0] === "touchstart") pointer = "touch";
        if (touching && !e[1]) liftedAt = performance.now();
        touching = e[1];
      }, { capture: true, passive: true });
    });
    /* W, A, S and D are turned into the arrow keys before anything else sees them. */
    var CODES = { ArrowUp: 38, ArrowLeft: 37, ArrowDown: 40, ArrowRight: 39 };
    ["keydown", "keyup"].forEach(function (type) {
      window.addEventListener(type, function (e) {
        var arrow = WASD[String(e.key).toLowerCase()];
        if (!arrow || e.isTrusted === false || e.ctrlKey || e.metaKey || e.altKey) return;
        var t = e.target && e.target.tagName;
        if (t === "INPUT" || t === "TEXTAREA") return; // typing a name
        e.stopImmediatePropagation(); e.preventDefault();
        var copy = new KeyboardEvent(type, { key: arrow, code: arrow, bubbles: true, cancelable: true, repeat: e.repeat, shiftKey: e.shiftKey });
        Object.defineProperty(copy, "keyCode", { value: CODES[arrow] });
        Object.defineProperty(copy, "which", { value: CODES[arrow] });
        copy.synthetic = true;
        (e.target || window).dispatchEvent(copy);
      }, true);
    });
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", function (e) { delete held[e.key]; }, true);
    window.addEventListener("blur", function () { held = {}; });
    var movement = window._281;
    window._281 = function (p) { // moving with the ball in play: the quarterback's first steps
      if (live && live.auto && p && p.id === live.qb.id && window._V01(p._W01)) {
        p._o71 = 1; // force
        p._541 = window._a71(p, p); // direction along the path
        return;
      }
      /* The game drops everyone's route once the quarterback has the ball, so the back on a
         option or a quarterback run never ran his. He follows it until it ends. */
      if (live && live.play && p && p.id !== live.qb.id && (Number(p._O01) === 2 || Number(p._O01) === 3 || Number(p._O01) === 4) &&
          window._V01(p._W01)) {
        var b = ball();
        if (b && b._X_ === live.qb.id && !Number(p._k31)) {
          p._o71 = 1;
          p._541 = window._a71(p, p);
          return;
        }
      }
      return movement.apply(this, arguments);
    };
    var stepper = window._Z71;
    window._Z71 = function (p) { // a player's controls: arrow keys must not slide a passing quarterback around
      var r = stepper.apply(this, arguments);
      if (p && Number(p._O01) === 1 && p._lT && !window._V01(p._W01) && !(live && live.carrier && live.carrier.id === p.id)) p._o71 = 0; // a drop-back path still moves him
      return r;
    };
    var mover = routeMover = window._181;
    window._181 = function (p) { // an offensive player without the ball: routes run until the quarterback crosses the line
      if (patrol(p)) return;
      return mover.apply(this, arguments);
    };
    window._bg1 = function () { // s_do_audible
      audibling = true;
      try { return audible.apply(this, arguments); }
      finally { audibling = false; }
    };
  }

  /* The ball carrier's name on the field, with this game's stats beside it. */
  window._jaxCarrierLabel = function (p, name) {
    try {
      var map = p && p._7j;
      if (!map) return name;
      var n = function (k) { return Number(window._Ai(map, "stat_" + k)) || 0; };
      var yd = function (k) { return Math.round(n(k)) + "YD"; };
      var td = function (k) { return n(k) ? " " + n(k) + "TD" : ""; };
      var att = n("attempts"), car = n("rush_attempts"), rec = n("complete"), parts = [];
      if (att) {
        parts.push(rec + "/" + att + " " + yd("yards") + td("touchdowns") + (n("int") ? " " + n("int") + "INT" : ""));
        if (car) parts.push(car + "CAR " + yd("rush_yards") + td("rush_touchdowns"));
      } else {
        if (rec) parts.push(rec + "REC " + yd("yards") + td("touchdowns"));
        if (car) parts.push(car + "CAR " + yd("rush_yards") + td("rush_touchdowns"));
      }
      return parts.length ? name + " " + parts.join(" | ") : name;
    } catch (e) { return name; }
  };

  function each(object) {
    var list = window._si(object), out = [];
    for (var k in list) if (Object.prototype.hasOwnProperty.call(list, k)) out.push(list[k]);
    return out;
  }
  function onOffense(number) { return each(OBJ_OFFENSE).filter(function (p) { return p.id === lined[number]; })[0]; }
  var NUMBER_BY_SLOT = { rb: 2, h: 8, x: 9, y: 10, z: 11 };
  function holderOf(b) { return each(OBJ_PLAYER).filter(function (p) { return p.id === b._X_; })[0]; }
  function facingOf(p) { return Number(p._L11) < 0 ? -1 : 1; }

  /* The starting quarterback: the career's own, or the one under center. */
  function quarterback() {
    var career = window.QBMatch && window.QBMatch.qb && window.QBMatch.qb();
    if (career) return { style: P.styleOf(career.arch, career.spd, career.str), power: career.pow };
    var m = match(), b = ball(), man = m && b && holderOf(b), map = man && man._7j;
    if (map === undefined || map === null) return { style: "general", power: 5 };
    var speed = Number(window._Ai(map, "speed")), arm = Number(window._Ai(map, "strength"));
    return { style: P.styleOf(null, speed || 5, arm || 5), power: 5 };
  }

  /* The level, scheme and coach of a career game (null in a plain game). */
  function levelContext() {
    var c = window.QBMatch && window.QBMatch.context && window.QBMatch.context();
    if (!c) return null;
    var T = window.QBLevels, tier = T.tier(c.tier), co = T.COACH[c.coach] || T.COACH.balanced;
    return { tier: c.tier, scheme: c.scheme, coach: c.coach, fit: c.fit,
      label: tier.short + " · " + c.scheme + " · " + co.name + " coach" };
  }

  /* ---------- coverage ---------- */
  function coverActive(b) { var s = Number(b._kp); return (s === LIVE_FIRST || s === LIVE_LAST) && !live; }
  /* An option is live while the ball is carried and the pitch or give is still on. */
  function optionLive(b) { return !!(live && live.play && live.play.option && Number(b._kp) === STUFFABLE); }
  var optMap = null, optAt = 0;
  function optionCoverage() {
    var now = performance.now();
    if (optMap && now - optAt < 150) return optMap;
    var m = match(), o = live && live.play.option, b = ball();
    if (!m || !o || !b) return null;
    var pt = function (p) { return p ? { id: p.id, x: p.x, y: p.y } : null; };
    var defenders = each(OBJ_DEFENSE).filter(function (p) { return !Number(p._k31); })
      .map(function (p) { return { id: p.id, x: p.x, y: p.y, role: Number(p._O01) }; });
    optMap = D.optionCover(defenders, { qb: pt(live.qb), back: pt(onOffense(NUMBER_BY_SLOT[o.give || "rb"])),
      pitch: pt(o.pitch ? onOffense(NUMBER_BY_SLOT[o.pitch]) : null), carrier: b._X_,
      adapt: Math.min(1, (D.optionShare(history) * 2 + 0.2 * (levelContext() ? 1 : 0)) * (window.QBExtras ? window.QBExtras.settings.adapt : 1)) });
    optAt = now;
    return optMap;
  }
  function onOffenseSide() { var q = onOffense(1); return q ? q._lT : -999; }
  function coverage() {
    var now = performance.now();
    if (coverMap && now - coverAt < 180) return coverMap;
    var m = match(), qb = onOffense(1);
    if (!m || !qb) return null;
    var receivers = each(OBJ_OFFENSE).filter(function (p) {
      var o = Number(p._O01); return (o === 2 || o === 3 || o === 4) && !Number(p._651) && !Number(p._k31) && p.id !== qb.id;
    }).map(function (p) { return { id: p.id, x: p.x, y: p.y }; });
    var defenders = each(OBJ_DEFENSE).filter(function (p) { return !Number(p._k31); })
      .map(function (p) { return { id: p.id, x: p.x, y: p.y, role: Number(p._O01) }; });
    if (!scrambleStart) scrambleStart = { x: qb.x, y: qb.y };
    coverMap = D.cover(defenders, receivers, { scrimX: Number(m._B01), scrimY: Number(m._C01), facing: facingOf(qb), last: coverMap,
      scramble: scramble, qb: { id: qb.id, x: qb.x, y: qb.y, startX: scrambleStart.x, startY: scrambleStart.y } });
    coverAt = now;
    return coverMap;
  }

  /* ---------- scrambling ---------- */
  function toggleScramble() {
    scramble = !scramble;
    var m = match(), qb = onOffense(1);
    scrambleStart = qb ? { x: qb.x, y: qb.y } : null;
    coverMap = null;
    return scramble;
  }
  var ramp = 0;
  /* A quarterback who ran by throwing backward (the game's own way) can stop and throw again, as
     long as he hasn't crossed the line of scrimmage. His receivers keep working their routes until
     he does; then they turn into blockers. */
  var pocket = null; // the quarterback's state while he was still dropping back: { qb, kp, g }
  function qbAtRisk(m, b) {
    var h = holderOf(b);
    if (!h || !pocket || h.id !== pocket.qb.id || live || Number(b._kp) !== STUFFABLE) return null;
    return h;
  }
  function crossed(m, h) { return (h.x - Number(m._B01)) * facingOf(h) > 0; }
  function canResume() {
    var m = match(), b = m && ball(), h = b && qbAtRisk(m, b);
    return !!(h && !crossed(m, h) && !Number(h._k31));
  }
  function resumePass() {
    var m = match(), b = m && ball(), h = b && qbAtRisk(m, b);
    if (!h || crossed(m, h) || Number(h._k31)) return false;
    h._O01 = 1;
    window._Z01(h, b, pocket.g);
    b._kp = pocket.kp;
    b._e11 = 0; b._g11 = 0;
    h._o71 = 0;
    if (window.global) window.global._881 = 0;
    return true;
  }
  /* Receivers and backs: routes carry on until the quarterback is past the line. */
  var routeMover;
  function patrol(p, viaRunner) {
    var m = match(), b = m && ball(), h = b && qbAtRisk(m, b);
    if (!h || !p || Number(p._k31) || !p._lT) return false;
    var o = Number(p._O01);
    if (!(o === 2 || o === 3 || o === 4) || p.id === h.id) return false;
    if (crossed(m, h)) { dropPath(p); return false; } // now they block for the runner
    if (window._V01(p._W01)) {                          // still on the route
      if (viaRunner && routeMover) { routeMover(p, p); return true; } // the runner code would drop it; follow it instead
      return false;
    }
    var defenders = each(OBJ_DEFENSE).filter(function (d) { return !Number(d._k31); });
    freeReceiver(p, h, defenders, m, 16);               // route over: find a soft spot
    return true;
  }
  function speedOf(p, base, per) {
    var spd = 5;
    try { var v = Number(window._Ai(p._7j, "speed")); if (v > 0) spd = v; } catch (e) { /* no ratings */ }
    return base + spd * per;
  }
  /* The quarterback slides around behind the line on the arrow keys; the ball stays in his hand. */
  function moveQuarterback(qb, b, dt) {
    var dx = (held.ArrowRight ? 1 : 0) - (held.ArrowLeft ? 1 : 0), dy = (held.ArrowDown ? 1 : 0) - (held.ArrowUp ? 1 : 0);
    if (!dx && !dy) return;
    /* a quarterback sidesteps in the pocket at a jog, not a sprint: about 3-5 yards a second, and
       he needs a moment to get going; tired legs are slower still */
    ramp = Math.min(1, ramp + dt / 450);
    var tired = 0.8 + 0.2 * Math.min(1, speedOf(qb, 0, 0.2) + 0.0);
    var len = Math.hypot(dx, dy), v = speedOf(qb, 28, 6) * ramp * tired * dt / 1000;
    var nx = qb.x + dx / len * v, ny = Math.max(40, Math.min(560, qb.y + dy / len * v));
    b.x += nx - qb.x; b.y += ny - qb.y;
    qb.x = nx; qb.y = ny;
    qb._D61 = qb.x; qb._E61 = qb.y;
  }
  /* A receiver whose route has run out finds a soft spot, away from the closest defender and on the
     quarterback's side of the field, because the play has broken down and he keeps working. */
  function freeReceiver(p, qb, defenders, m, dt) {
    var way = facingOf(qb), depth = (p.x - Number(m._B01)) * way, ax = 0, ay = 0;
    defenders.forEach(function (d) {
      var gap = Math.hypot(p.x - d.x, p.y - d.y);
      if (gap < 170 && gap > 1) { var w = (170 - gap) / 170 / gap; ax += (p.x - d.x) * w; ay += (p.y - d.y) * w; }
    });
    var side = p.y >= qb.y ? 1 : -1, laneY = qb.y + side * 150, laneX = Number(m._B01) + way * Math.max(depth, 150);
    var tx = (laneX - p.x) * 0.012, ty = (laneY - p.y) * 0.02;
    var vx = ax * 160 + tx, vy = ay * 160 + ty, len = Math.hypot(vx, vy) || 1;
    var step = speedOf(p, 70, 10) * dt / 1000;
    p.x += vx / len * step;
    p.y = Math.max(40, Math.min(560, p.y + vy / len * step));
  }
  function scrambleDrill(m, b, qb, dt) {
    var defenders = each(OBJ_DEFENSE).filter(function (d) { return !Number(d._k31); });
    each(OBJ_OFFENSE).forEach(function (p) {
      var o = Number(p._O01);
      if (p.id === qb.id || !(o === 2 || o === 3 || o === 4) || Number(p._651) || Number(p._k31)) return;
      if (window._V01(p._W01)) return; // still on his route
      freeReceiver(p, qb, defenders, m, dt);
    });
  }

  function lineUpDefense() {
    var m = match(), qb = onOffense(1);
    if (!m || !qb) return;
    D.adjust(current, P.FORMATIONS[current.formation], each(OBJ_DEFENSE),
      { scrimX: Number(m._B01), scrimY: Number(m._C01), facing: facingOf(qb), history: history, style: quarterback().style });
  }

  /* What it costs to switch to this play. */
  function cost(play) { return called && (current ? current.id : "") !== (play ? play.id : "") ? 1 : 0; }

  /* Rebuild the play on the field with the chosen call (null = coach's call). */
  function call(play) {
    var m = match(), b = ball();
    if (!m || !b || !preSnap(m, b)) return false;
    if ((current ? current.id : "") === (play ? play.id : "")) { called = called || !!play; return true; }
    var price = cost(play);
    if (price) {
      if (Number(m._l51) < price) { notice = "No audibles left"; return false; }
      m._l51 = Number(m._l51) - price;
    }
    current = play;
    ownCall = true;
    try { window._eb1(m, m, 1); }
    finally { ownCall = false; }
    if (window.QBMatch && window.QBMatch.dedupe) window.QBMatch.dedupe();
    called = true;
    return true;
  }

  function canKick(m) { return Number(m._t11) !== 5 && Number(m._t11) !== 6; }
  function fieldGoalYards(m) { return Math.round(50 - Number(m._6F) + 17); }
  function inRange(m) { return Number(m._6F) >= -2; }
  function kick(kind) {
    var m = match(), b = ball();
    if (!m || !b || !preSnap(m, b) || !canKick(m) || kind === "fg" && !inRange(m)) return false;
    current = null; called = false;
    ownCall = true;
    try {
      if (kind === "fg") window._lB(m, m, 0); // s_set_up_fieldgoal
      else window._hB(m, m, 5);               // punt
    } finally { ownCall = false; }
    return true;
  }

  function humanOnOffense(m) { return Number(m._UD) === Number(m._0z); }
  function preSnap(m, b) {
    var c = controller();
    return !!(c && !Number(c._fx) && humanOnOffense(m) && !Number(m._T11) && Number(b._kp) === 0 && Number(m._t11) !== 5 &&
      b._X_ > 0 && !window._cg4 && !first(window._si(OBJ_DIALOG)));
  }

  /* ---------- keys ---------- */
  function keyed() { return !!current && (current.type === "qbrun" || current.type === "option"); }
  function onKey(e) {
    var m = match(), b = m && ball();
    if (ARROWS[e.key]) {
      held[e.key] = true;
      if (b && !e.repeat && keyed() && !root.querySelector(".pb-panel.open") && preSnap(m, b)) { keySnap = true; e.preventDefault(); }
    } else if ((e.key === "q" || e.key === "Q") && !e.repeat && m && b && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var tag = e.target && e.target.tagName;
      if (tag !== "INPUT" && tag !== "TEXTAREA" && humanOnOffense(m)) { if (resumePass()) e.preventDefault(); }
    } else if ((e.key === "h" || e.key === "H") && !e.repeat && m && b && !e.ctrlKey && !e.metaKey && !e.altKey && (!e.target || (e.target.tagName !== "INPUT" && e.target.tagName !== "TEXTAREA"))) {
      if (hotRoute()) e.preventDefault();
    } else if ((e.key === "e" || e.key === "E") && live && live.phase && !e.repeat) {
      choose("ball");
      e.preventDefault();
    }
  }

  /* ---------- while the play runs ---------- */
  function dropPath(p) {
    if (p && p._W01 !== undefined && window._V01(p._W01)) { window._a11(p._W01); p._W01 = -4; }
  }
  /* A snap by touch: a finger down on the field (or a gamepad aiming). */
  function touchedField(state) {
    if (state === 2 || state === LIVE_LAST) return true;
    return state === 1 && Number(window._o01(0)) > BUTTON_ROW;
  }
  function startHandoff(m, b) {
    var back = onOffense(NUMBER_BY_SLOT.rb);
    if (!back) return;
    b._kp = HANDOFF;
    m._P01 = window._ft._ZB();
    window._Q01(back, b);
    window._cr(back, 87); window._cr(back, 89); // the audible and field goal buttons
    live = { carrier: back, release: 650, time: 0, guard: true };
  }
  /* A quarterback run or option: he takes off along the play's path by himself for a couple
     of steps, then he is yours. */
  function startRun(m, b, qb) {
    window._b11(b, b, 1); // s_qb_run, keeping the path he was given
    window._cr(qb, 87); window._cr(qb, 89);
    var o = current.option;
    live = { play: current, qb: qb, carrier: qb, phase: o ? (o.give ? "give" : "pitch") : null,
      auto: { x: qb.x, y: qb.y }, release: 0, time: 0, guard: true };
    if (current.id === "sneak") live.sneak = D.sneakTarget(quarterback().power, Math.random);
  }
  /* The ball changes hands: a give or a pitch. */
  function transfer(slot) {
    var b = ball(), man = onOffense(NUMBER_BY_SLOT[slot]);
    if (!b || !man || !live || Number(b._kp) !== STUFFABLE || b._X_ !== live.qb.id || Number(man._k31)) return false;
    man._O01 = 2;
    window._Z01(man, b, 2);
    window._B31(man, b); // s_receive_ball
    window._221(man, b);
    live.qb._O01 = 5; // the quarterback turns blocker
    dropPath(live.qb);
    live.carrier = man; live.phase = null; live.auto = null; live.guard = false; live.release = live.time + 550;
    return true;
  }
  function keep() {
    if (!live || !live.phase) return;
    var o = live.play.option;
    live.phase = live.phase === "give" && o.pitch ? "pitch" : null;
  }
  function choose(what) {
    if (!live || !live.phase) return;
    if (what === "keep") keep();
    else transfer(live.play.option[live.phase]);
  }

  /* A pitch stays on until the pitch man is gone, or has fallen behind the play downfield. */
  function canPitch(m) {
    var man = onOffense(NUMBER_BY_SLOT[live.play.option.pitch]), way = facingOf(live.qb);
    if (!man || Number(man._k31) || live.time > 5000) return false;
    var past = (live.qb.x - Number(m._B01)) * way > 4, ahead = (man.x - live.qb.x) * way > 10;
    return !(past && ahead);
  }

  var last = 0;
  function watch(m, b) {
    var now = performance.now(), step = Math.min(now - (last || now), 100);
    last = now;
    var state = Number(b._kp), holder = holderOf(b), underCenter = holder && Number(holder._O01) === 1;
    if (state === 0 && lastState !== 0) { scramble = false; scrambleStart = null; coverMap = null; } // the play is over
    lastState = state;
    if (holder && underCenter && (state === LIVE_FIRST || state === LIVE_LAST)) pocket = { qb: holder, kp: state, g: Number(holder._g21) };
    if (state === 0) pocket = null;
    if (scramble && !live && !window._cg4 && (state === LIVE_FIRST || state === LIVE_LAST) && holder && Number(holder._O01) === 1) {
      if (!scrambleStart) scrambleStart = { x: holder.x, y: holder.y };
      moveQuarterback(holder, b, step);
      scrambleDrill(m, b, holder, step);
    }
    if (state === 0) {
      live = null;
      if (keySnap && keyed() && underCenter && preSnap(m, b)) startRun(m, b, holder);
      keySnap = false;
      return;
    }
    keySnap = false;
    if (window._cg4) return;
    if (current && current.type && !live && underCenter) {
      if (current.type === "handoff" && touchedField(state)) { startHandoff(m, b); return; }
      if (keyed() && (state === 1 || state === 2)) {
        var pad = window.global && window.global._H01;
        if (pointer === "mouse" && !pad) { b._kp = 0; return; } // a click doesn't snap these
        if (touchedField(state)) { startRun(m, b, holder); return; }
      }
    }
    if (!snapped && (state === 2 || state === LIVE_LAST || state === STUFFABLE || state === HANDOFF)) {
      snapped = true;
      called = false;
      if (current) history.push(current.type === "option" ? "option" : current.type ? "run" : "pass");
    }
    if (current && current.type === "handoff" && !live && state === HANDOFF) { // you tapped the back yourself
      live = { carrier: onOffense(NUMBER_BY_SLOT.rb), release: 650, time: 0 };
    }
    if (!live) return;
    live.time += step;
    if (state !== STUFFABLE) { if (state !== HANDOFF) live.phase = null; return; }
    if (live.auto && holder === live.qb) {
      var moved = Math.hypot(holder.x - live.auto.x, holder.y - live.auto.y);
      if (moved >= AUTO_STEPS || live.time > 1100) {
        live.auto = null;
        dropPath(holder);
        holder._541 = facingOf(holder) < 0 ? 180 : 0; // turn upfield; steering is yours now
      }
    }
    if (live.phase === "give" && live.time > live.play.option.window) keep();
    if (live.phase === "pitch" && !canPitch(m)) keep();
    /* A back or receiver follows his path for a moment after getting the ball. */
    if (live.release && live.time > live.release && holder === live.carrier) dropPath(holder);
    if (live.sneak !== undefined) stuffSneak(m, holder);
  }
  /* The pile closes: once a sneak has made its yards the next man up brings him down. */
  function stuffSneak(m, holder) {
    if (live.sneak === null || !holder || holder !== live.carrier) return; // null: he broke through
    if ((holder.x - Number(m._B01)) * facingOf(holder) < live.sneak * 20) return;
    holder._i51 = 0; holder._p51 = 0; holder._q51 = 0; // no breaking this one
    var near = null, best = 1e9;
    each(OBJ_DEFENSE).forEach(function (d) {
      var gap = Math.abs(d.x - holder.x) + Math.abs(d.y - holder.y);
      if (!Number(d._k31) && gap < best) { best = gap; near = d; }
    });
    if (near) { near.x = holder.x + 4 * facing; near.y = holder.y; }
  }

  /* ---------- screen ---------- */
  var root, openButton, panel, grid, tabs, simButton, simPanel, simList, report, reportLines;
  var pending = false; // a simulation is about to run
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function button(cls, text, onClick) {
    var b = el("button", cls, text);
    b.type = "button";
    b.tabIndex = -1;
    b.onclick = onClick;
    return b;
  }

  /* A small chalkboard drawing of a play: line of scrimmage, players and where they go. */
  function diagram(play) {
    var NS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "-170 -250 340 400");
    svg.setAttribute("class", "pb-diagram");
    function add(tag, attrs) {
      var n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      svg.appendChild(n);
    }
    add("line", { x1: -170, y1: 0, x2: 170, y2: 0, class: "pb-los" });
    [-30, -15, 0, 15, 30].forEach(function (x) { add("rect", { x: x - 6, y: 4, width: 12, height: 12, class: "pb-line" }); });
    var formation = P.FORMATIONS[play.formation];
    Object.keys(formation.spots).forEach(function (slot) {
      var s = formation.spots[slot], job = play.routes[slot];
      var x = s[0] * s[1], y = s[2];
      var blocking = job === "block" || job === "lead";
      var pts = blocking ? P.BLOCKS[job] : job === "run" ? play.paths[slot] : P.ROUTES[job].pts;
      /* across > 0 is toward the middle for routes, toward the wide side (right) for
         run paths, and toward the run for blockers */
      var turn = blocking ? play.runSide || 1 : job === "run" ? 1 : x > 0 ? -1 : 1;
      var d = pts.map(function (pt) { return (x + turn * pt[1]) + "," + (y - pt[0]); }).join(" ");
      add("polyline", { points: d, class: blocking ? "pb-block" : job === "run" ? "pb-run" : "pb-route" });
      add("circle", { cx: x, cy: y, r: 9, class: "pb-man" });
    });
    var qy = formation.qb;
    if (play.type === "handoff") {
      var back = formation.spots.rb;
      add("line", { x1: 0, y1: qy, x2: back[0] * back[1], y2: back[2], class: "pb-hand" });
    } else if (play.qb) {
      var path = (play.qb.pts || [[0, 0]]).map(function (pt) { return pt[1] + "," + (qy - pt[0]); });
      var end = (play.qb.pts || [[0, 0]]).slice(-1)[0];
      path.push((end[1] * 1.15) + "," + (qy - end[0] - 150));
      add("polyline", { points: path.join(" "), class: "pb-run" });
    }
    add("circle", { cx: 0, cy: qy, r: 10, class: "pb-qb" });
    return svg;
  }

  var LISTS = { pass: "PASS", run: "RUN", option: "OPTION" };
  var info, kickRow, choices, giveButton, giveWord, keepButton;
  function renderCards() {
    var m = match(), qb = quarterback(), ctx = levelContext(), plays = P.book(P[LISTS[tab]], qb.style, ctx);
    grid.textContent = "";
    plays.forEach(function (entry) {
      var play = entry.play;
      var card = button("pb-card" + (current && current.id === play.id ? " on" : ""), "", function () {
        if (call(play)) showPanel(false); else renderCards();
      });
      card.dataset.play = play.id;
      card.appendChild(diagram(play));
      card.appendChild(el("span", "pb-name", play.name));
      card.appendChild(el("span", "pb-tip", P.FORMATIONS[play.formation].name + " · " + play.tip));
      if (entry.staple || entry.lean) card.appendChild(el("span", "pb-tag", entry.staple ? "SCHEME STAPLE" : "COACH'S FAVORITE"));
      grid.appendChild(card);
    });
    if (!plays.length) grid.appendChild(el("p", "pb-none", ctx ? "Your " + (ctx.scheme || "") + " coaches don't call these here." : "A " + P.STYLES[qb.style].toLowerCase() + " doesn't run the option."));
    var audibles = m ? Math.max(0, Number(m._l51) || 0) : 0;
    info.textContent = P.STYLES[qb.style] + (ctx ? " · " + ctx.label : "") + " · Audibles: " + audibles +
      (notice ? " · " + notice : called ? " · Changing the play costs 1" : "");
    kickRow.textContent = "";
    if (m && canKick(m)) {
      var fg = button("pb-btn", inRange(m) ? "FIELD GOAL " + fieldGoalYards(m) + " YD" : "FG OUT OF RANGE", function () { if (kick("fg")) showPanel(false); });
      fg.disabled = !inRange(m); fg.dataset.kick = "fg";
      var punt = button("pb-btn", "PUNT", function () { if (kick("punt")) showPanel(false); });
      punt.dataset.kick = "punt";
      kickRow.appendChild(fg); kickRow.appendChild(punt);
    }
    Array.prototype.forEach.call(tabs.children, function (t) { t.classList.toggle("on", t.dataset.tab === tab); });
  }
  /* Skip ahead: the drives are worked out from the ratings, yours included. */
  function sim(target) {
    var m = match(), b = ball(), c = controller();
    if (!m || !b || !preSnap(m, b)) return null;
    var under = onOffense(1) || holderOf(b), map = under && under._7j;
    var result = S.apply(m, c, map, quarterback().style === "dual", target, levelContext());
    current = null; called = false; live = null;
    return result;
  }
  /* Wait for the tap on the menu to finish, so the game doesn't take it as its own. */
  function simSoon(target) {
    current = null; called = false; pending = true;
    window.setTimeout(function () {
      pending = false;
      try {
        var result = sim(target);
        if (result) showReport(result.lines);
      } catch (e) { console.error("Playbook: could not simulate", e); }
    }, 300);
  }
  function showReport(lines) {
    reportLines.textContent = "";
    lines.forEach(function (line) { reportLines.appendChild(el("p", "pb-line-text", line)); });
    report.classList.add("open");
  }
  function simTargets() {
    var m = match(), c = controller();
    return m && c ? S.available(S.read(m, c, null, false)) : [];
  }
  function showSim(show) {
    simPanel.classList.toggle("open", show);
    if (!show) return;
    panel.classList.remove("open");
    simList.textContent = "";
    simTargets().forEach(function (t) {
      var b = button("pb-btn", t.name, function () { showSim(false); simSoon(t.id); });
      b.dataset.sim = t.id;
      simList.appendChild(b);
    });
  }
  function showPanel(show) {
    if (show) simPanel.classList.remove("open");
    panel.classList.toggle("open", show);
    if (show) renderCards();
  }

  function build() {
    root = el("div"); root.id = "pb";
    openButton = button("pb-open", "", function () { notice = ""; showPanel(true); });
    panel = el("div", "pb-panel");
    tabs = el("div", "pb-tabs");
    [["pass", "PASS"], ["run", "RUN"], ["option", "OPTION"]].forEach(function (t) {
      var b = button("pb-tab", t[1], function () { tab = t[0]; renderCards(); });
      b.dataset.tab = t[0];
      tabs.appendChild(b);
    });
    info = el("div", "pb-info");
    grid = el("div", "pb-grid");
    kickRow = el("div", "pb-foot");
    var foot = el("div", "pb-foot");
    var coach = button("pb-btn", "COACH'S CALL", function () { if (call(null)) showPanel(false); else renderCards(); });
    coach.dataset.play = "coach";
    foot.appendChild(coach);
    foot.appendChild(button("pb-btn", "CLOSE", function () { showPanel(false); }));
    [tabs, info, grid, kickRow, foot].forEach(function (n) { panel.appendChild(n); });
    var bar = el("div", "pb-bar");
    simButton = button("pb-open", "SIM", function () { showSim(true); });
    simButton.classList.add("pb-sim-open");
    bar.appendChild(openButton); bar.appendChild(simButton);
    simPanel = el("div", "pb-panel pb-sim");
    simList = el("div", "pb-sim-list");
    simPanel.appendChild(el("div", "pb-title", "SIMULATE"));
    simPanel.appendChild(el("div", "pb-info", "Your ratings and the teams decide what happens. Stats count."));
    simPanel.appendChild(simList);
    simPanel.appendChild(button("pb-btn", "BACK TO THE GAME", function () { showSim(false); }));
    root.appendChild(bar); root.appendChild(panel); root.appendChild(simPanel);
    report = el("div", "pb-panel pb-sim"); report.id = "pb-report";
    reportLines = el("div", "pb-report-lines");
    report.appendChild(el("div", "pb-title", "SIM REPORT"));
    report.appendChild(reportLines);
    report.appendChild(button("pb-btn", "CONTINUE", function () { report.classList.remove("open"); }));
    scrambleButton = button("pb-choice scramble", "", function () { resumePass(); });
    scrambleWord = el("span"); scrambleButton.appendChild(scrambleWord); scrambleButton.appendChild(el("span", "pb-key", " (Q)"));
    choices = el("div"); choices.id = "pb-live";
    giveButton = button("pb-choice", "", function () { choose("ball"); });
    giveWord = el("span"); giveButton.appendChild(giveWord); giveButton.appendChild(el("span", "pb-key", " (E)"));
    keepButton = button("pb-choice keep", "KEEP", function () { choose("keep"); });
    giveButton.dataset.choice = "ball"; keepButton.dataset.choice = "keep";
    choices.appendChild(giveButton); choices.appendChild(keepButton); choices.appendChild(scrambleButton);
    /* Keep taps on the playbook away from the game underneath, so they never snap the ball. */
    [root, choices, report].forEach(function (node) {
      ["mousedown", "mouseup", "click", "pointerdown", "pointerup", "touchstart", "touchmove", "touchend", "wheel"].forEach(function (type) {
        node.addEventListener(type, function (e) { e.stopPropagation(); }, { passive: true });
      });
      document.body.appendChild(node);
    });
  }

  var scrambleButton, scrambleWord;
  var label = "";
  function frame() {
    window.requestAnimationFrame(frame);
    var show = false, choice = null;
    try {
      var m = match(), b = m && ball();
      if (!m) report.classList.remove("open");
      if (m && b) {
        watch(m, b);
        show = !pending && preSnap(m, b);
        if (show) report.classList.remove("open");
        if (live && live.phase && !window._cg4) choice = live.phase;
      } else {
        current = null; called = false; live = null; history = [];
      }
    } catch (e) { /* the match is being torn down */ }
    root.classList.toggle("show", show);
    if (!show) { panel.classList.remove("open"); simPanel.classList.remove("open"); }
    else { var m2 = match(); simButton.style.display = m2 && Number(m2._Wy) < 5 ? "" : "none"; }
    var passPlay = false;
    try { var mm = match(), bb = mm && ball(); passPlay = !!(mm && bb && humanOnOffense(mm) && !live && (!current || !current.type) && Number(bb._kp) <= LIVE_LAST && !window._cg4 && !first(window._si(OBJ_DIALOG))); } catch (e) { /* tearing down */ }
    scrambleButton.style.display = canResume() ? "" : "none";
    scrambleButton.classList.toggle("on", true);
    var sw = "STOP RUN";
    if (scrambleWord.textContent !== sw) scrambleWord.textContent = sw;
    giveButton.style.display = keepButton.style.display = choice ? "" : "none";
    choices.classList.toggle("show", !!choice || passPlay);
    if (choice) {
      var words = choice === "give" ? "GIVE" : "PITCH";
      if (giveWord.textContent !== words) giveWord.textContent = words;
    }
    var text = "PLAYS: " + (current ? current.name.toUpperCase() : "COACH'S CALL") +
      (keyed() ? (pointer === "touch" ? " - TAP TO SNAP" : " - ARROW KEY SNAPS") : "");
    if (text !== label) { label = text; openButton.textContent = text; }
  }

  function start() {
    var ready = P && D && S && window._ft && window._681 && window._121 && NEEDED.every(function (n) { return typeof window[n] === "function"; }) && window._ZS2;
    if (!ready) { window.setTimeout(start, 500); return; }
    installHooks();
    build();
    window.requestAnimationFrame(frame);
    window.QBPlaybook = { call: call, kick: kick, choose: choose, sim: sim, current: function () { return current; }, live: function () { return live; }, scramble: function () { return scramble; }, toggleScramble: toggleScramble, hot: hotRoute };
  }
  start();
})();

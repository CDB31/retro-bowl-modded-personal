/* Playbook: call a pass, run or option play, or send out the kicking team, before the snap.
   Works in every game. Leaving it alone keeps the game's own random plays.

   Your first call at the line is free; changing it costs an audible. The plays on offer
   depend on the starting quarterback's style.

   The short _names are minified identifiers in html5game/RetroBowl.js; the comment
   beside each gives the original GameMaker name. */
(function () {
  "use strict";

  var P = window.QBPlays, D = window.QBDefense;
  var OBJ_CONTROLLER = 64, OBJ_PLAYER = 73, OBJ_MATCH = 71, OBJ_DIALOG = 46;
  var LIVE_FIRST = 2, LIVE_LAST = 3; // ball states while the quarterback still holds a live snap
  var SLOT_BY_NUMBER = { 2: "rb", 8: "h", 9: "x", 10: "y", 11: "z" };
  var OBJ_OFFENSE = 74, OBJ_DEFENSE = 75;
  var STUFFABLE = 5, HANDOFF = 19; // ball states: carried by a runner, being handed off
  var BUTTON_ROW = 90; // taps above this (screen units) belong to the game's own audible and kick buttons
  var NEEDED = ["_si", "_361", "_eb1", "_j61", "_V01", "_a11", "_b11", "_qZ4", "_B31", "_221", "_Z01", "_Q01", "_cr", "_bg1", "_lB", "_hB", "_Ai", "_o01"];

  var current = null;  // play being applied to the formation on the field
  var ownCall = false; // true while this file is the one rebuilding the play
  var snapAt = 0;      // when the current run play was snapped
  var tab = "pass";
  var called = false;    // a play has already been called for this snap
  var audibling = false; // the game's own audible button is rebuilding the play
  var snapped = false;
  var live = null;       // the play in progress: option choices, routes to hand back to the player
  var history = [];      // "run" or "pass" for each play you called, so the defense can learn
  var notice = "";
  var lined = {};        // player id by shirt slot (1 = QB), noted while lining up
  var touching = false, liftedAt = 0; // the finger or mouse button on the game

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
    path._V1 = points.map(function (pt) { return new window._qZ4(pt[0] * facing, pt[1], 100); });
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
      else if (current.qb) {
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
  /* The engine flips a route's sideways direction for players lined up below the middle
     of the field. Returns the value to store so that he moves `across` toward screen side `dir`. */
  function mirrored(across, startY, dir) { return across * dir * (startY > 300 ? -1 : 1); }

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
      return spot.apply(this, arguments);
    };
    var setPosition = window._361, setUpPlay = window._eb1, audible = window._bg1;
    window._361 = function (self) { // s_set_position_offense
      var r = setPosition.apply(this, arguments);
      if (current) {
        try { var m = match(); if (m) place(self, m); }
        catch (e) { console.error("Playbook: could not place a player", e); current = null; }
      }
      return r;
    };
    window._eb1 = function () { // s_set_up_play: any play the game sets up itself is the coach's call
      if (!ownCall) { current = null; if (!audibling) called = false; }
      snapAt = 0; snapped = false; live = null; notice = ""; lined = {};
      var r = setUpPlay.apply(this, arguments);
      if (current) {
        try { lineUpDefense(); }
        catch (e) { console.error("Playbook: could not adjust the defense", e); }
      }
      return r;
    };
    var swipes = window._681;
    window._681 = function () { // the runner's swipes: the touch that snapped the ball isn't one
      if (live && live.guard) {
        if (touching || performance.now() - liftedAt < 220) { window.global._J41 = 0; window.global._K41 = 0; }
        else live.guard = false;
      }
      return swipes.apply(this, arguments);
    };
    [["pointerdown", true], ["touchstart", true], ["pointerup", false], ["pointercancel", false], ["touchend", false], ["touchcancel", false]].forEach(function (e) {
      window.addEventListener(e[0], function () { if (touching && !e[1]) liftedAt = performance.now(); touching = e[1]; }, { capture: true, passive: true });
    });
    window._bg1 = function () { // s_do_audible
      audibling = true;
      try { return audible.apply(this, arguments); }
      finally { audibling = false; }
    };
  }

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

  /* ---------- while the play runs ---------- */
  function dropPath(p) {
    if (p && p._W01 !== undefined && window._V01(p._W01)) { window._a11(p._W01); p._W01 = -4; }
  }
  /* A handoff or option snaps with one touch: once the finger is down on the field. */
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
  function startOption(b, qb) {
    window._b11(b, b, 1); // s_qb_run, keeping the path he was given
    var o = current.option;
    live = { play: current, qb: qb, carrier: qb, phase: o.give ? "give" : "pitch", release: 700, time: 0, guard: true };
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
    live.carrier = man; live.phase = null; live.release = live.time + 550;
    return true;
  }
  function keep() {
    if (!live || !live.phase) return;
    var o = live.play.option;
    if (live.phase === "give" && o.pitch) live.phase = "pitch";
    else { live.phase = null; live.release = Math.min(live.release, live.time + 150); }
  }
  function choose(what) {
    if (!live || !live.phase) return;
    if (what === "keep") keep();
    else transfer(live.play.option[live.phase]);
  }

  var last = 0;
  function watch(m, b) {
    var now = performance.now(), step = Math.min(now - (last || now), 100);
    last = now;
    var state = Number(b._kp);
    if (state === 0) { snapAt = 0; live = null; return; }
    if (window._cg4) { snapAt = 0; return; }
    if (!snapped && (state === 2 || state === LIVE_LAST || state === STUFFABLE || state === HANDOFF)) {
      snapped = true;
      called = false;
      if (current) history.push(current.type ? "run" : "pass");
    }
    var holder = holderOf(b);
    if (current && current.type && !live && holder && Number(holder._O01) === 1 && touchedField(state)) {
      if (current.type === "handoff") { startHandoff(m, b); return; }
      if (current.type === "option") { startOption(b, holder); return; }
    }
    if (current && current.type === "handoff" && !live && state === HANDOFF) { // you tapped the back yourself
      live = { carrier: onOffense(NUMBER_BY_SLOT.rb), release: 650, time: 0 };
    }
    runWatcher(b, holder, state, now);
    if (!live) return;
    live.time += step;
    if (state !== STUFFABLE) { if (state !== HANDOFF) live.phase = null; return; }
    if (live.phase === "give" && live.time > live.play.option.window) keep();
    if (live.phase === "pitch" && ((live.qb.x - Number(m._B01)) * facingOf(live.qb) > 4 || live.time > 3200)) keep();
    /* After a moment the runner is all yours. */
    if (!live.phase && live.time > live.release && holder === live.carrier) dropPath(holder);
    if (live.sneak !== undefined) stuffSneak(m, holder);
  }
  /* Designed runs: shortly after the snap the quarterback tucks the ball and goes. */
  function runWatcher(b, holder, state, now) {
    if (!current || current.type !== "qbrun" || live) return;
    if (state < LIVE_FIRST || state > LIVE_LAST || !holder || Number(holder._O01) !== 1) return;
    if (!snapAt) { snapAt = now; return; }
    if (now - snapAt < current.qb.after) return;
    dropPath(holder);
    window._b11(b, b, 1); // s_qb_run
    live = { carrier: holder, release: 0, time: 0 };
    if (current.id === "sneak") live.sneak = D.sneakTarget(quarterback().power, Math.random);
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
  var root, openButton, panel, grid, tabs;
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
  var info, kickRow, choices, giveButton, keepButton;
  function renderCards() {
    var m = match(), qb = quarterback(), plays = P.forStyle(P[LISTS[tab]], qb.style);
    grid.textContent = "";
    plays.forEach(function (play) {
      var card = button("pb-card" + (current && current.id === play.id ? " on" : ""), "", function () {
        if (call(play)) showPanel(false); else renderCards();
      });
      card.dataset.play = play.id;
      card.appendChild(diagram(play));
      card.appendChild(el("span", "pb-name", play.name));
      card.appendChild(el("span", "pb-tip", P.FORMATIONS[play.formation].name + " · " + play.tip));
      grid.appendChild(card);
    });
    if (!plays.length) grid.appendChild(el("p", "pb-none", "A " + P.STYLES[qb.style].toLowerCase() + " doesn't run the option."));
    var audibles = m ? Math.max(0, Number(m._l51) || 0) : 0;
    info.textContent = P.STYLES[qb.style] + " · Audibles: " + audibles +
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
  function showPanel(show) {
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
    root.appendChild(openButton); root.appendChild(panel);
    choices = el("div"); choices.id = "pb-live";
    giveButton = button("pb-choice", "", function () { choose("ball"); });
    keepButton = button("pb-choice keep", "KEEP", function () { choose("keep"); });
    giveButton.dataset.choice = "ball"; keepButton.dataset.choice = "keep";
    choices.appendChild(giveButton); choices.appendChild(keepButton);
    /* Keep taps on the playbook away from the game underneath, so they never snap the ball. */
    [root, choices].forEach(function (node) {
      ["mousedown", "mouseup", "click", "pointerdown", "pointerup", "touchstart", "touchmove", "touchend", "wheel"].forEach(function (type) {
        node.addEventListener(type, function (e) { e.stopPropagation(); }, { passive: true });
      });
      document.body.appendChild(node);
    });
  }

  var label = "";
  function frame() {
    window.requestAnimationFrame(frame);
    var show = false, choice = null;
    try {
      var m = match(), b = m && ball();
      if (m && b) {
        watch(m, b);
        show = preSnap(m, b);
        if (live && live.phase && !window._cg4) choice = live.phase;
      } else {
        current = null; called = false; live = null; history = [];
      }
    } catch (e) { /* the match is being torn down */ }
    root.classList.toggle("show", show);
    if (!show) panel.classList.remove("open");
    choices.classList.toggle("show", !!choice);
    if (choice) {
      var words = choice === "give" ? "GIVE" : "PITCH";
      if (giveButton.textContent !== words) giveButton.textContent = words;
    }
    var text = "PLAYS: " + (current ? current.name.toUpperCase() : "COACH'S CALL");
    if (text !== label) { label = text; openButton.textContent = text; }
  }

  function start() {
    var ready = P && D && window._ft && window._681 && window._121 && NEEDED.every(function (n) { return typeof window[n] === "function"; }) && window._ZS2;
    if (!ready) { window.setTimeout(start, 500); return; }
    installHooks();
    build();
    window.requestAnimationFrame(frame);
    window.QBPlaybook = { call: call, kick: kick, choose: choose, current: function () { return current; }, live: function () { return live; } };
  }
  start();
})();

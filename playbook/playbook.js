/* Playbook: call a formation, pass play or designed QB run before the snap.
   Works in every game. Leaving it alone keeps the game's own random plays.

   The short _names are minified identifiers in html5game/RetroBowl.js; the comment
   beside each gives the original GameMaker name. */
(function () {
  "use strict";

  var P = window.QBPlays;
  var OBJ_CONTROLLER = 64, OBJ_PLAYER = 73, OBJ_MATCH = 71, OBJ_DIALOG = 46;
  var LIVE_FIRST = 2, LIVE_LAST = 3; // ball states while the quarterback still holds a live snap
  var SLOT_BY_NUMBER = { 2: "rb", 8: "h", 9: "x", 10: "y", 11: "z" };
  var NEEDED = ["_si", "_361", "_eb1", "_j61", "_V01", "_a11", "_b11", "_qZ4"];

  var current = null;  // play being applied to the formation on the field
  var ownCall = false; // true while this file is the one rebuilding the play
  var snapAt = 0;      // when the current run play was snapped
  var tab = "pass";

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
    var scrimX = Number(m._B01), scrimY = Number(m._C01), facing = Number(player._L11) < 0 ? -1 : 1;
    var formation = P.FORMATIONS[current.formation], side = wideSide(scrimY);
    if (number === 1) {
      player.x = scrimX - formation.qb * facing;
      player.y = scrimY;
      if (current.qb) {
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
        var lead = P.BLOCKS[job];
        /* Lead blockers pull toward the side the run is going. */
        var runSide = current.id === "counter" ? -side : side;
        setPath(player, lead.map(function (pt) { return [pt[0], mirrored(pt[1], player.y, runSide)]; }));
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
  function installHooks() {
    var setPosition = window._361, setUpPlay = window._eb1;
    window._361 = function (self) { // s_set_position_offense
      var r = setPosition.apply(this, arguments);
      if (current) {
        try { var m = match(); if (m) place(self, m); }
        catch (e) { console.error("Playbook: could not place a player", e); current = null; }
      }
      return r;
    };
    window._eb1 = function () { // s_set_up_play: any play the game sets up itself is the coach's call
      if (!ownCall) current = null;
      snapAt = 0;
      return setUpPlay.apply(this, arguments);
    };
  }

  /* Rebuild the play on the field with the chosen call (null = coach's call). */
  function call(play) {
    var m = match(), b = ball();
    if (!m || !b || !preSnap(m, b)) return false;
    current = play;
    ownCall = true;
    try { window._eb1(m, m, 1); }
    finally { ownCall = false; }
    return true;
  }

  function humanOnOffense(m) { return Number(m._UD) === Number(m._0z); }
  function preSnap(m, b) {
    var c = controller();
    return !!(c && !Number(c._fx) && humanOnOffense(m) && !Number(m._T11) && Number(b._kp) === 0 && Number(m._t11) !== 5 &&
      b._X_ > 0 && !window._cg4 && !first(window._si(OBJ_DIALOG)));
  }

  /* Designed runs: shortly after the snap the quarterback tucks the ball and goes. */
  function runWatcher(b) {
    if (!current || !current.qb) return;
    var state = Number(b._kp);
    if (state === 0) { snapAt = 0; return; }
    if (state < LIVE_FIRST || state > LIVE_LAST) return;
    var holder = null, players = window._si(OBJ_PLAYER);
    for (var k in players) if (players[k].id === b._X_) holder = players[k];
    if (!holder || Number(holder._O01) !== 1) return;
    var now = performance.now();
    if (!snapAt) { snapAt = now; return; }
    if (window._cg4) { snapAt = now; return; }
    if (now - snapAt < current.qb.after) return;
    if (window._V01(holder._W01)) window._a11(holder._W01);
    window._b11(b, b, 1); // s_qb_run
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
      var pts = job === "block" || job === "lead" ? P.BLOCKS[job] : P.ROUTES[job].pts;
      var toward = job === "block" || job === "lead" ? (play.id === "counter" ? 1 : -1) * 1 : null;
      var d = pts.map(function (pt) {
        /* across > 0 is toward the middle for routes, toward the run for blockers */
        var dx = toward === null ? (x === 0 ? 1 : x > 0 ? -1 : 1) * pt[1] : -toward * pt[1];
        return (x + dx) + "," + (y - pt[0]);
      }).join(" ");
      add("polyline", { points: d, class: job === "block" || job === "lead" ? "pb-block" : "pb-route" });
      add("circle", { cx: x, cy: y, r: 9, class: "pb-man" });
    });
    var qy = formation.qb;
    if (play.qb) {
      var path = (play.qb.pts || [[0, 0]]).map(function (pt) { return pt[1] + "," + (qy - pt[0]); });
      var end = (play.qb.pts || [[0, 0]]).slice(-1)[0];
      path.push((end[1] * 1.15) + "," + (qy - end[0] - 150));
      add("polyline", { points: path.join(" "), class: "pb-run" });
    }
    add("circle", { cx: 0, cy: qy, r: 10, class: "pb-qb" });
    return svg;
  }

  function renderCards() {
    grid.textContent = "";
    P[tab === "pass" ? "PASS" : "RUN"].forEach(function (play) {
      var card = button("pb-card" + (current && current.id === play.id ? " on" : ""), "", function () {
        if (call(play)) showPanel(false);
      });
      card.dataset.play = play.id;
      card.appendChild(diagram(play));
      card.appendChild(el("span", "pb-name", play.name));
      card.appendChild(el("span", "pb-tip", P.FORMATIONS[play.formation].name + " · " + play.tip));
      grid.appendChild(card);
    });
    Array.prototype.forEach.call(tabs.children, function (t) { t.classList.toggle("on", t.dataset.tab === tab); });
  }
  function showPanel(show) {
    panel.classList.toggle("open", show);
    if (show) renderCards();
  }

  function build() {
    root = el("div"); root.id = "pb";
    openButton = button("pb-open", "", function () { showPanel(true); });
    panel = el("div", "pb-panel");
    tabs = el("div", "pb-tabs");
    [["pass", "PASS"], ["run", "QB RUN"]].forEach(function (t) {
      var b = button("pb-tab", t[1], function () { tab = t[0]; renderCards(); });
      b.dataset.tab = t[0];
      tabs.appendChild(b);
    });
    grid = el("div", "pb-grid");
    var foot = el("div", "pb-foot");
    foot.appendChild(button("pb-btn", "COACH'S CALL", function () { if (call(null)) showPanel(false); }));
    foot.appendChild(button("pb-btn", "CLOSE", function () { showPanel(false); }));
    panel.appendChild(tabs); panel.appendChild(grid); panel.appendChild(foot);
    root.appendChild(openButton); root.appendChild(panel);
    /* Keep taps on the playbook away from the game underneath, so they never snap the ball. */
    ["mousedown", "mouseup", "click", "pointerdown", "pointerup", "touchstart", "touchmove", "touchend", "wheel"].forEach(function (type) {
      root.addEventListener(type, function (e) { e.stopPropagation(); }, { passive: true });
    });
    document.body.appendChild(root);
  }

  var label = "";
  function frame() {
    window.requestAnimationFrame(frame);
    var show = false;
    try {
      var m = match(), b = m && ball();
      if (m && b) {
        runWatcher(b);
        show = preSnap(m, b) && !document.querySelector("#jax-panel.open");
      } else {
        current = null;
      }
    } catch (e) { /* the match is being torn down */ }
    root.classList.toggle("show", show);
    if (!show) panel.classList.remove("open");
    var text = "PLAYS: " + (current ? current.name.toUpperCase() : "COACH'S CALL");
    if (text !== label) { label = text; openButton.textContent = text; }
  }

  function start() {
    var ready = P && NEEDED.every(function (n) { return typeof window[n] === "function"; }) && window._ZS2;
    if (!ready) { window.setTimeout(start, 500); return; }
    installHooks();
    build();
    window.requestAnimationFrame(frame);
    window.QBPlaybook = { call: call, current: function () { return current; } };
  }
  start();
})();

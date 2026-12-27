/* QB Career: overlay screens. Renders whatever QBEngine.view() describes. */
(function () {
  "use strict";

  var LEGACY_KEY = "jaxqb_career_v1"; // the single save from before there were slots
  var SLOT_KEY = "jaxqb_slot_";
  var ACTIVE_KEY = "jaxqb_active_slot"; // per tab, so a page reload after a game comes back to the same career
  var REOPEN_KEY = "jaxqb_reopen";
  var SLOTS = 3;
  var openDay = -1; // the practice day whose menu is open
  var E = window.QBEngine, M = window.QBMatch;
  /* A page reload after a game brings you back to that career. Any other load starts at the save screen. */
  var reopen = null;
  try { reopen = sessionStorage.getItem(REOPEN_KEY); sessionStorage.removeItem(REOPEN_KEY); } catch (e) {}
  var active = reopen !== null ? readActive() : 0;
  if (!active) { try { sessionStorage.removeItem(ACTIVE_KEY); } catch (e) {} }
  var state = active ? load(active) : null;
  var tab = "home", returnTab = null; // returnTab: back to Life after a scene
  var draft = { first: "", last: "", arch: "pocket", stars: 3, story: false, state: "", region: "", school: "" };
  var isOpen = false, fresh = true, railPick = {};
  var notice = "";
  var narrow = window.matchMedia ? window.matchMedia("(max-width:700px), (max-height:480px)") : { matches: false };
  var panelPick = {}, uid = 0, forceTabs = false, lastAct = { id: "", t: 0 }, opener = null, lastKey = "";
  if (narrow.addEventListener) narrow.addEventListener("change", function () { if (isOpen && state) render(); });
  var calm = false; try { calm = localStorage.getItem("qbc_calm") === "1"; } catch (e) {}
  var SECTIONS = [["player", "CAREER", "1", "star"], ["team", "TEAM", "2", "helmet"], ["league", "LEAGUE", "3", "ball"], ["training", "TRAINING", "4", "bolt"], ["life", "LIFE", "5", "heart"], ["inbox", "INBOX", "6", "mail"], ["records", "RECORDS", "7", "trophy"], ["settings", "SETTINGS", "8", "gear"]];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function button(label, cls, onClick) {
    var b = el("button", cls, label);
    b.type = "button";
    b.onclick = onClick;
    return b;
  }


  /* ---------- pixel art, drawn at runtime ---------- */
  var ART = {
    helmet: ["....######....", "..##########..", ".############.", ".####.....###.", "###.........##", "###.#######.##", "###.#.....#.##", "###.#######.##", "####.......###", ".###########..", ".##.#.#.#.##..", "..##.#.#.###..", "...#########..", "....#######..."],
    ball: ["......####....", "....########..", "...###..#####.", "..###.#.#.####", ".####.#.#.####", ".###..#.#..###", ".###.#####.###", ".###..#.#..###", ".####.#.#.####", "..####.#.#.###", "...#########..", "....#######...", "......####...."],
    wrench: ["......####..", ".....######.", "....###..###", "....###.####", ".....###.##.", "....###.....", "...###......", "..###.......", ".###........", "###.........", "##.........."],
    star: ["....#....", "....#....", "...###...", "#########", ".#######.", "..#####..", "..##.##..", ".##...##."],
    helmetT: ["....##oo##....", "..####oo####..", ".#####oo#####.", ".####.....###.", "###.........##", "###.ooooooo.##", "###.o.....o.##", "###.ooooooo.##", "####.......###", ".###########..", ".##.#.#.#.##..", "..##.#.#.###..", "...#########..", "....#######..."],
    smile: ["..#####..", ".#######.", "##.###.##", "#########", "##.###.##", "###...###", ".#######.", "..#####.."],
    frown: ["..#####..", ".#######.", "##.###.##", "#########", "#########", "###...###", ".##.#.##.", "..#####.."],
    heart: [".##...##.", "####.####", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."],
    mail: ["#########", "##.....##", "#.#...#.#", "#..#.#..#", "#...#...#", "#.......#", "#.......#", "#########"],
    trophy: ["#########", "#.#####.#", "#.#####.#", ".#######.", "..#####..", "...###...", "....#....", ".#######."],
    gear: ["...###...", ".#.###.#.", "..#####..", "###...###", "###...###", "..#####..", ".#.###.#.", "...###..."],
    bolt: ["....###..", "...###...", "..###....", ".#######.", "...###...", "..###....", ".###.....", "###......"],
    hand: [".....#....", "..#..#.#..", ".##..#.##.", ".##.###.##", ".#########", ".#########", "..########", "...#######", "....######", "....#####."]
  };
  var iconCache = {};
  function icon(kind, fg, bg, px) {
    var key = kind + fg + bg + px, img = el("img", "rb-icon"); img.alt = ""; img.draggable = false;
    if (iconCache[key]) { img.src = iconCache[key]; img.style.width = iconCache[key + "w"]; return img; }
    var rows = ART[kind] || ART.helmet;
    var w = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0), c = document.createElement("canvas");
    c.width = w; c.height = rows.length; var g = c.getContext("2d");
    rows.forEach(function (r, y) { for (var x = 0; x < r.length; x++) if (r[x] === "#" || r[x] === "o") { g.fillStyle = r[x] === "#" ? fg : bg; g.fillRect(x, y, 1, 1); } });
    iconCache[key] = c.toDataURL(); iconCache[key + "w"] = (w * px) + "px";
    img.src = iconCache[key]; img.style.width = iconCache[key + "w"];
    return img;
  }
  /* Team colours: colleges have them; NFL teams get a stable pair drawn from their abbreviation. */
  var teamMap = null;
  function hashOf(str) { var h = 2166136261; str = String(str); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  /* Primary and secondary colours of the 32 pro teams, keyed by the abbreviation the data uses. */
  var NFL_COLORS = { "BUF": ["#00338d", "#c60c30"], "MIA": ["#008e97", "#fc4c02"], "N.E": ["#002244", "#c60c30"], "NYJ": ["#125740", "#ffffff"], "DEN": ["#fb4f14", "#002244"], "K.C": ["#e31837", "#ffb81c"], "LAC": ["#0080c6", "#ffc20e"], "L.V": ["#a5acaf", "#000000"],
    "BAL": ["#241773", "#9e7c0c"], "CIN": ["#fb4f14", "#000000"], "CLE": ["#ff3c00", "#311d00"], "PIT": ["#ffb612", "#101820"], "HOU": ["#03202f", "#a71930"], "IND": ["#002c5f", "#a2aaad"], "JAC": ["#006778", "#d7a22a"], "TEN": ["#4b92db", "#0c2340"],
    "DAL": ["#003594", "#869397"], "NYG": ["#0b2265", "#a71930"], "PHI": ["#004c54", "#a5acaf"], "WAS": ["#5a1414", "#ffb612"], "ARI": ["#97233f", "#000000"], "LAR": ["#003594", "#ffa300"], "S.F": ["#aa0000", "#b3995d"], "SEA": ["#002244", "#69be28"],
    "CHI": ["#0b162a", "#c83803"], "DET": ["#0076b6", "#b0b7bc"], "G.B": ["#203731", "#ffb612"], "MIN": ["#4f2683", "#ffc62f"], "ATL": ["#a71930", "#000000"], "CAR": ["#0085ca", "#101820"], "N.O": ["#d3bc8d", "#101820"], "T.B": ["#d50a0a", "#ff7900"] };
  function teamByName(name) {
    if (!teamMap) {
      teamMap = {}; var D = window.QBData || {};
      (D.NFL || []).forEach(function (t) { var c = NFL_COLORS[t.tla] || ["#" + (hashOf(t.tla) & 0xffffff).toString(16).padStart(6, "0"), "#ffffff"]; teamMap[t.name] = { tla: t.tla, c1: c[0], c2: c[1] }; });
      (D.COLLEGES || []).forEach(function (c) { teamMap[c.name] = { tla: c.tla, c1: c.c1, c2: c.c2 }; });
    }
    return teamMap[String(name).replace(/^(vs|at)\s+/i, "")] || null;
  }
  function helmetOf(c1, c2, px) { return icon("helmetT", c1 || "#ffe14d", c2 || "#0a1c66", px || 3); }
  /* A 12x12 pixel face. The same name always gives the same face: skin, hair style and colour, facial hair, eye black, headband. */
  function portrait(name, c1, c2, px) {
    var h = hashOf(name || "QB"), h2 = hashOf("x" + (name || "QB")), key = "pt" + h + c1 + c2 + px, img = el("img", "rb-icon"); img.alt = ""; img.draggable = false;
    if (!iconCache[key]) {
      var skins = [["#f6d3b0", "#dba989"], ["#eab98c", "#c9946a"], ["#d39a6a", "#b07848"], ["#b07a4f", "#8e5d38"], ["#8a5a3a", "#6b4328"], ["#5f3d26", "#4a2e1a"]];
      var hairs = ["#15100a", "#2e1c0e", "#5a3a1c", "#8a5a2a", "#d6ae4a", "#9a2f14", "#6d6d70"];
      var sk = skins[h % 6], skin = sk[0], shade = sk[1], hair = hairs[(h >> 3) % 7], style = (h >> 6) % 7, beard = (h2 >> 2) % 5, black = (h2 >> 5) % 4 === 0, band = (h2 >> 7) % 6 === 0;
      var c = document.createElement("canvas"); c.width = 12; c.height = 12;
      var g = c.getContext("2d"); function r(x, y, w, hh, col) { g.fillStyle = col; g.fillRect(x, y, w, hh); }
      r(0, 0, 12, 12, c2 || "#0a1c66"); r(0, 9, 12, 3, c1 || "#2c5fe6"); r(5, 9, 2, 1, "#fff");   // backdrop, jersey, collar
      r(4, 8, 4, 2, shade);                                                                          // neck
      r(3, 2, 6, 7, skin); r(2, 4, 1, 3, skin); r(9, 4, 1, 3, skin); r(3, 8, 6, 1, shade);           // head, ears, chin shade
      if (style === 0) { r(3, 1, 6, 2, hair); r(2, 2, 1, 2, hair); r(9, 2, 1, 2, hair); }            // short
      else if (style === 1) { r(3, 2, 6, 1, hair); }                                                  // buzz
      else if (style === 2) { r(2, 0, 8, 3, hair); r(1, 1, 1, 4, hair); r(10, 1, 1, 4, hair); r(2, 3, 1, 2, hair); r(9, 3, 1, 2, hair); } // afro
      else if (style === 3) { r(3, 1, 6, 2, hair); r(2, 2, 1, 6, hair); r(9, 2, 1, 6, hair); }       // long
      else if (style === 4) { r(4, 2, 2, 1, shade); }                                                 // bald shine
      else if (style === 5) { r(5, 0, 2, 3, hair); r(3, 2, 1, 1, hair); r(8, 2, 1, 1, hair); }        // mohawk
      else { r(3, 1, 6, 2, hair); r(3, 3, 6, 1, c1 || "#fff"); }                                      // headband
      if (band && style !== 6) r(3, 3, 6, 1, c1 || "#fff");
      r(4, 5, 1, 1, "#10143a"); r(7, 5, 1, 1, "#10143a"); r(4, 4, 1, 1, hair); r(7, 4, 1, 1, hair); // eyes and brows
      if (black) { r(4, 6, 1, 1, "#10143a"); r(7, 6, 1, 1, "#10143a"); }                              // eye black
      r(5, 7, 2, 1, "#a8553f");                                                                       // mouth
      if (beard === 1) { r(4, 7, 4, 1, shade); }                                                      // stubble
      else if (beard === 2) { r(3, 6, 1, 3, hair); r(8, 6, 1, 3, hair); r(4, 8, 4, 1, hair); r(4, 7, 1, 1, hair); r(7, 7, 1, 1, hair); r(5, 7, 2, 1, "#a8553f"); } // full beard
      else if (beard === 3) { r(4, 6, 4, 1, hair); }                                                  // moustache
      iconCache[key] = c.toDataURL();
    }
    img.src = iconCache[key]; img.style.width = (12 * px) + "px"; img.style.height = (12 * px) + "px"; return img;
  }
  /* three stars either side of a title, filled by rating like the reference menu: red, white, dark */
  function starTrio(n, flip) {
    var d = el("span", "rb-stars"); d.setAttribute("aria-hidden", "true");
    var cols = flip ? ["dark", "white", "red"] : ["red", "white", "dark"];
    cols.forEach(function (c, i) { d.appendChild(el("span", "rb-star " + c, "\u2605")); });
    return d;
  }

  function readActive() {
    try { var n = Number(sessionStorage.getItem(ACTIVE_KEY)); return n >= 1 && n <= SLOTS ? n : 0; } catch (e) { return 0; }
  }
  function readSlot(n) {
    try {
      var s = JSON.parse(localStorage.getItem(SLOT_KEY + n) || "null");
      if (s && s.v === 1 && s.phase) return s;
    } catch (e) {}
    return null;
  }
  function load(n) { return readSlot(n) || E.newState(); }
  function persist() {
    if (!active || !state) return;
    try { state.savedAt = Date.now(); localStorage.setItem(SLOT_KEY + active, JSON.stringify(state)); }
    catch (e) { notice = "Could not save: browser storage is full."; }
  }
  /* The old single save becomes slot 1, once. */
  (function migrateLegacy() {
    try {
      var old = localStorage.getItem(LEGACY_KEY);
      if (!old) return;
      var s = JSON.parse(old);
      if (s && s.v === 1 && s.phase && s.name) {
        for (var n = 1; n <= SLOTS; n++) if (!readSlot(n)) { localStorage.setItem(SLOT_KEY + n, old); break; }
      }
      localStorage.removeItem(LEGACY_KEY);
    } catch (e) {}
  })();
  function chooseSlot(n, fresh) {
    active = n;
    try { sessionStorage.setItem(ACTIVE_KEY, String(n)); } catch (e) {}
    state = fresh ? E.newState() : load(n);
    if (state.pending) { E.act(state, "matchAbort"); persist(); notice = "That game wasn't finished, so nothing was recorded."; }
    tab = state.queue.length ? "career" : "home"; fresh = true; render(); body.scrollTop = 0;
  }
  function leaveSlot() {
    persist();
    active = 0; state = null; notice = "";
    try { sessionStorage.removeItem(ACTIVE_KEY); } catch (e) {}
    render();
  }

  /* ---------- shell ---------- */
  var openBtn = button("QB CAREER", "", function () { open(); }); // never shown: career mode is the only mode
  openBtn.id = "qbc-open";
  var root = el("div"); root.id = "qbc";
  var app = el("div", "rb-app");
  var body = el("div", "rb-screen"), confirmBox = el("div", "rb-confirm");
  app.appendChild(body); root.appendChild(app); root.appendChild(confirmBox);
  document.body.appendChild(root);
  var large = false; try { large = localStorage.getItem("qbc_large") === "1"; } catch (e) {}
  function applyCalm() { root.classList.toggle("calm", calm); document.body.classList.toggle("qbc-calm", calm); root.classList.toggle("large", large); }
  applyCalm();

  /* Keep clicks and typing away from the game underneath. */
  ["keydown", "keyup", "keypress", "mousedown", "mouseup", "click", "pointerdown", "pointerup", "touchstart", "touchmove", "touchend", "wheel"].forEach(function (type) {
    root.addEventListener(type, function (e) { e.stopPropagation(); }, { passive: true });
    openBtn.addEventListener(type, function (e) { e.stopPropagation(); }, { passive: true });
  });
  /* Keyboard: Enter takes the PLAY button, Escape goes back, 1-8 jump to a section, arrows move between buttons. */
  function onKey(e) {
    if (e._qbc) return; e._qbc = true;
    if (!isOpen || !state || e.ctrlKey || e.metaKey || e.altKey) return;
    var tg = e.target && e.target.tagName; if (tg === "INPUT" || tg === "TEXTAREA" || tg === "SELECT") return;
    if (confirmBox.classList.contains("show")) return; // the dialog handles its own keys
    var focusedBtn = e.target && e.target.tagName === "BUTTON";
    if (e.key === "Enter" && !focusedBtn) { var pb = body.querySelector(".rb-go:not(:disabled)"); if (pb) { pb.click(); e.preventDefault(); } }
    else if (e.key === "Escape" && tab !== "home" && !state.queue.length && state.name && state.phase !== "commit") { go("home"); e.preventDefault(); }
    else if (/^[1-8]$/.test(e.key) && !state.queue.length && state.name && state.phase !== "commit") {
      var sec = SECTIONS[Number(e.key) - 1], ok = sec && (sec[0] === "settings" || E.tabs(state).some(function (x) { return x[0] === sec[0]; }));
      if (ok) { go(sec[0]); e.preventDefault(); }
    } else if (/^Arrow(Left|Right|Up|Down)$/.test(e.key)) {
      var list = Array.prototype.slice.call(body.querySelectorAll("button:not(:disabled),[tabindex='0']")).filter(function (n) { return n.offsetParent !== null; });
      if (!list.length) return;
      var i = list.indexOf(document.activeElement), d = /Right|Down/.test(e.key) ? 1 : -1;
      var next = list[i < 0 ? (d > 0 ? 0 : list.length - 1) : (i + d + list.length) % list.length];
      next.focus(); e.preventDefault();
    }
  }
  document.addEventListener("keydown", onKey);
  root.addEventListener("keydown", onKey); // the shield above stops keys at root, so listen here too
  function setPaused(p) { if (typeof window._cg4 === "boolean") window._cg4 = p; }
  function open() { isOpen = true; tab = state && state.queue.length ? "career" : "home"; root.classList.add("open"); openBtn.classList.add("gone"); setPaused(true); render(); }
  function close() { isOpen = false; root.classList.remove("open"); setPaused(false); syncButton(); }
  function syncButton() { openBtn.classList.toggle("gone", isOpen || M.running() || M.inMatch()); }
  setInterval(syncButton, 400);
  /* keyboard users start inside the screen: park focus on the scroll area so Tab reaches the first button */
  function focusMain() { var m = body.querySelector(".rb-main"); if (m) { m.tabIndex = -1; try { m.focus({ preventScroll: true }); } catch (e) { m.focus(); } } }
  function go(t) { if (tab !== t) fresh = true; tab = t; returnTab = null; lastKey = ""; render(); body.scrollTop = 0; focusStart(); var h1 = body.querySelector("h1"); if (h1) say("Opened " + h1.textContent); }

  /* A modal confirmation: focus stays inside, Escape or NO cancels, focus returns to where it came from. */
  function closeAsk() { confirmBox.classList.remove("show"); confirmBox.textContent = ""; body.removeAttribute("aria-hidden"); try { body.inert = false; } catch (e) {} if (opener && document.body.contains(opener)) { try { opener.focus({ preventScroll: true }); } catch (e) {} } opener = null; }
  function ask(text, yes, o) {
    o = o || {};
    opener = document.activeElement;
    confirmBox.textContent = "";
    var inner = el("div", "rb-dialog" + (o.danger ? " danger" : ""));
    inner.setAttribute("role", "alertdialog"); inner.setAttribute("aria-modal", "true");
    var h = el("h2", "rb-dialog-t", o.title || "ARE YOU SURE?"); h.id = "qbc-dlg-t"; inner.appendChild(h); inner.setAttribute("aria-labelledby", h.id);
    var p = el("p", "", text); p.id = "qbc-dlg-d"; inner.appendChild(p); inner.setAttribute("aria-describedby", p.id);
    var row = el("div", "rb-row");
    var no = button(o.noLabel || "NO", "rb-btn", closeAsk);
    var ok = button(o.yesLabel || "YES", "rb-btn " + (o.danger ? "red" : "hot"), function () { closeAsk(); yes(); });
    row.appendChild(no); row.appendChild(ok); inner.appendChild(row);
    confirmBox.appendChild(inner);
    confirmBox.classList.add("show");
    body.setAttribute("aria-hidden", "true"); try { body.inert = true; } catch (e) {}
    no.focus(); // the safe choice has focus first
  }
  /* Tab and Shift+Tab loop inside an open dialog */
  confirmBox.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeAsk(); e.preventDefault(); e.stopPropagation(); return; }
    if (e.key !== "Tab") return;
    var f = Array.prototype.slice.call(confirmBox.querySelectorAll("button:not(:disabled)"));
    if (!f.length) return;
    var i = f.indexOf(document.activeElement), n = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === f.length - 1 ? 0 : i + 1);
    f[n].focus(); e.preventDefault();
  });

  /* ---------- actions ---------- */
  function copyText(text, button) {
    var done = function (ok) { var old = button.textContent; button.textContent = ok ? "Copied" : "Select and copy"; setTimeout(function () { button.textContent = old; }, 1400); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); }); } catch (e) {}
    done(false);
  }
  function send(item, payload) {
    var now = Date.now(); if (item.id === lastAct.id && now - lastAct.t < 350) return; lastAct = { id: item.id, t: now, from: true }; // a double click is one action
    if (item.id === "ui:files") return leaveSlot();
    if (item.id === "ui:large") { large = !large; try { localStorage.setItem("qbc_large", large ? "1" : "0"); } catch (e) {} applyCalm(); render(); return say(large ? "Large text on" : "Large text off"); }
    if (item.id === "ui:calm") { calm = !calm; try { localStorage.setItem("qbc_calm", calm ? "1" : "0"); } catch (e) {} applyCalm(); render(); return say(calm ? "Reduced motion on" : "Reduced motion off"); }
    if (item.confirm) return ask(item.confirm, function () { perform(item.id, payload); });
    perform(item.id, payload);
  }
  /* Kickoff loading screen: setting up a match blocks the page for a moment, so paint this first. */
  var loader = null, loadTimer = 0;
  var TIPS = ["Throw backwards while you scramble to keep running.", "Press H for a hot route to your two nearest receivers.", "Read the safeties before the snap: two deep means short routes are open.",
    "Q stops a scramble so you can throw again.", "Pick the play that fits your QB. A pocket passer hates the read option.", "Tired legs mean slower cuts. Rotate your plays.", "The OPT button holds the defense and fatigue sliders."];
  function showLoader() {
    if (!loader) {
      loader = el("div", "qbc-load"); loader.id = "qbc-load";
      var f = el("div", "qbc-load-ball"); f.appendChild(icon("ball", "#ffe14d", "#0b1f66", 8)); loader.appendChild(f);
      loader.appendChild(el("div", "qbc-load-t", "LOADING GAME"));
      var bar = el("div", "qbc-load-bar"); bar.appendChild(el("span", "qbc-load-fill")); loader.appendChild(bar);
      loader.appendChild(el("div", "qbc-load-tip", "TIP: " + TIPS[Math.floor(Math.random() * TIPS.length)]));
      document.body.appendChild(loader);
    }
    loader.classList.add("show");
    clearTimeout(loadTimer);
    loadTimer = setTimeout(hideLoader, 12000); // safety net
  }
  function hideLoader() { clearTimeout(loadTimer); if (loader) loader.classList.remove("show"); }

  function perform(id, payload, ready) {
    if (!ready) { var now = Date.now(); if (id === lastAct.id && now - lastAct.t < 350 && !lastAct.from) return; lastAct = { id: id, t: now, from: false }; }
    notice = "";
    if (!state) return;
    if (!ready && (id === "play" || id === "scrim:play" || id === "mk:hsplay") && !M.problem()) {
      showLoader();
      return setTimeout(function () { try { perform(id, payload, true); } catch (e) { hideLoader(); throw e; } if (M.running()) setTimeout(hideLoader, 600); else hideLoader(); }, 80);
    }
    if ((id === "play" || id === "scrim:play" || id === "mk:hsplay") && M.problem()) { notice = M.problem(); return render(); }
    var snapshot = JSON.stringify(state), fromTab = tab, phaseBefore = state.phase;
    var hadQueue = state.queue.length > 0;
    try {
      var effect = E.act(state, id, payload);
      E.view(state, "career");
      persist();
      if (effect && effect.type === "match") return startMatch(effect.cfg);
    } catch (err) {
      console.error("QB career error", err);
      state = JSON.parse(snapshot);
      notice = "Something went wrong with that step. Nothing was changed.";
    }
    /* Popups and scenes take over the career desk; when they are done you go back where you were. */
    if (state.queue.length) { if (fromTab !== "career") returnTab = returnTab || fromTab; tab = "career"; }
    else if (returnTab) { tab = returnTab; returnTab = null; }
    else if (fromTab === "career" && (hadQueue || phaseBefore !== state.phase)) tab = "home"; // popups done, or the game is over: back to the hub
    else tab = fromTab;
    if (tab !== fromTab) fresh = true;
    var keep = tab === fromTab && !/:page:|^lg:(team|player|open)|^records:|^awards:proday/.test(String(id));
    var mainEl = body.querySelector(".rb-main"), y = mainEl ? mainEl.scrollTop : 0;
    render();
    mainEl = body.querySelector(".rb-main"); if (mainEl) mainEl.scrollTop = keep ? y : 0;
  }

  function startMatch(cfg) {
    close();
    var error = M.launch(cfg, {
      onResult: function (result) {
        E.act(state, "matchResult", result);
        persist();
        /* Let the final whistle show before covering the screen. */
        setTimeout(function () { showFinal(result); }, 2500);
      },
      onAbort: function (reason) {
        E.act(state, "matchAbort");
        persist();
        sessionStorage.setItem(REOPEN_KEY, reason || "Game abandoned. Nothing was recorded.");
        M.leave();
      }
    });
    if (error) { E.act(state, "matchAbort"); persist(); open(); notice = error; render(); }
    syncButton();
  }

  function showFinal(result) {
    setPaused(true); // nothing left to play, and the page reloads next
    var cover = el("div"); cover.id = "qbc-final";
    var inner = el("div", "rb-dialog"); inner.setAttribute("role", "alertdialog"); inner.setAttribute("aria-modal", "true"); inner.setAttribute("aria-label", "Final score");
    inner.appendChild(el("h2", "rb-dialog-t", "FINAL SCORE"));
    inner.appendChild(el("p", "", result.my + " - " + result.opp));
    var cb = button("CONTINUE CAREER", "rb-btn hot", function () {
      sessionStorage.setItem(REOPEN_KEY, " ");
      M.leave();
    });
    inner.appendChild(cb);
    cover.appendChild(inner); setTimeout(function () { try { cb.focus(); } catch (e) {} }, 50);
    ["mousedown", "mouseup", "click", "pointerdown", "pointerup", "touchstart", "touchend"].forEach(function (t) {
      cover.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true });
    });
    document.body.appendChild(cover);
  }


  /* ---------- rendering ---------- */
  function bar(parent) { return parent.appendChild(el("div", "rb-top")); }
  function titleBar(title, left, right) {
    var t = el("div", "rb-top");
    var l = el("div", "rb-top-l"), r = el("div", "rb-top-r");
    if (left) l.appendChild(left); if (right) r.appendChild(right);
    var mid = el("div", "rb-top-t");
    mid.appendChild(starTrio(0, false)); mid.appendChild(el("h1", "rb-top-name", title)); mid.appendChild(starTrio(0, true));
    t.appendChild(l); t.appendChild(mid); t.appendChild(r);
    return t;
  }
  function chip(text, cls) { return el("div", "rb-chip " + (cls || ""), text); }
  function menuBtn(label, onClick, cls) {
    var b = button("", "rb-btn " + (cls || ""), onClick);
    String(label).split("\n").forEach(function (l, i) { if (i) b.appendChild(document.createElement("br")); b.appendChild(document.createTextNode(l)); });
    return b;
  }
  function heroEl(nx) {
    var hero = el("section", "rb-hero");
    hero.appendChild(el("div", "rb-hero-tag", (nx.game ? "GAME DAY  " : "UP NEXT  ") + String(nx.label).toUpperCase()));
    var hrow = el("div", "rb-hero-row");
    var side = function (t, gold) {
      var d = el("div", "rb-team" + (gold ? " me" : ""));
      var tc = gold ? (nx.mineLook || null) : teamByName(t.name);
      d.appendChild(tc ? helmetOf(tc.c1, tc.c2, 5) : icon("helmet", gold ? "#ffe14d" : "#ff6b7a", "#000", 5));
      d.appendChild(el("div", "rb-team-n", t.name)); d.appendChild(el("div", "rb-team-r", t.rec));
      [["OFF", t.off], ["DEF", t.def]].forEach(function (x) {
        var r = el("div", "rb-mini-bar"); r.appendChild(el("span", "", x[0]));
        var tk = el("i"), fl = el("b"); fl.style.width = Math.max(6, Math.min(100, x[1] * (x[1] <= 10 ? 10 : 1))) + "%"; tk.appendChild(fl); r.appendChild(tk); r.appendChild(el("em", "", String(x[1]))); d.appendChild(r);
      });
      return d;
    };
    hrow.appendChild(side(nx.mine, true)); hrow.appendChild(el("div", "rb-vs", nx.home ? "VS" : "AT")); hrow.appendChild(side(nx.opp, false));
    hero.appendChild(hrow); return hero;
  }
  /* A framed panel: the title sits on the frame like the Retro Bowl menus; the contents scroll inside. */
  function panel(title, cls) {
    var p = el("section", "rb-panel " + (cls || "")), inner = el("div", "rb-pb");
    if (title) { var h = el("h3", "rb-panel-t", title); h.id = "pt" + (++uid); p.appendChild(h); p.setAttribute("aria-labelledby", h.id); }
    Node.prototype.appendChild.call(p, inner);
    p.appendChild = function (n) { return inner.appendChild(n); }; // callers add content; it lands in the scrolling body
    p.body = inner;
    return p;
  }

  /* The title screen: pick a file. */
  function renderSlots() {
    body.textContent = "";
    body.className = "rb-screen s-title";
    body.appendChild(titleBar("BETTER RETRO BOWL", null, chip("QB CAREER")));
    var band = el("div", "rb-band"); band.appendChild(el("span", "rb-band-t", "SELECT A FILE")); body.appendChild(band);
    var main = el("div", "rb-main");
    if (notice) main.appendChild(el("p", "rb-note bad", notice));
    var files = el("div", "rb-files");
    for (var n = 1; n <= SLOTS; n++) files.appendChild(fileCard(n));
    main.appendChild(files);
    body.appendChild(main);
  }
  function fileCard(n) {
    var s = readSlot(n), p = panel("FILE " + n, "file");
    if (s && s.name) {
      var info = E.headerInfo(s);
      p.appendChild(el("div", "rb-file-name", info.name));
      p.appendChild(el("div", "rb-file-info", info.info));
      var line = [];
      if (info.ovr) line.push(info.ovr + " OVR");
      if (s.level === "nfl" && s.nfl) line.push(s.nfl.w + "-" + s.nfl.l);
      if (s.awards && s.awards.length) line.push(s.awards.length + (s.awards.length === 1 ? " AWARD" : " AWARDS"));
      if (line.length) p.appendChild(el("div", "rb-file-line", line.join("  \u2022  ")));
      if (s.savedAt) p.appendChild(el("div", "rb-file-date", "LAST PLAYED " + new Date(s.savedAt).toLocaleDateString()));
      var row = el("div", "rb-row");
      var c = menuBtn("CONTINUE", function () { chooseSlot(n, false); }, "hot go"); c.dataset.action = "slot:" + n;
      var d = menuBtn("DELETE", function () { ask("Delete " + info.name + " (" + info.info + ") from file " + n + "? This career cannot be recovered.", function () { try { localStorage.removeItem(SLOT_KEY + n); } catch (e) {} render(); say("File " + n + " deleted"); }, { title: "DELETE FILE " + n + "?", yesLabel: "DELETE", noLabel: "KEEP IT", danger: true }); }, "red");
      d.dataset.action = "delete:" + n;
      row.appendChild(c); row.appendChild(d); p.appendChild(row);
    } else {
      p.appendChild(el("div", "rb-file-name dim", "EMPTY"));
      p.appendChild(el("div", "rb-file-info", "Start a new quarterback."));
      var nb = menuBtn("NEW CAREER", function () { chooseSlot(n, true); }, "hot"); nb.dataset.action = "new:" + n;
      p.appendChild(nb);
    }
    return p;
  }

  function currentPrimary(view) {
    var pr = view.actions.filter(function (a) { return a.primary && !a.disabled; })[0];
    return pr && /play|kick|game|sim/i.test(pr.label) ? pr : null;
  }

  function statPanel(title, rows, cls) {
    var p = panel(title, cls || ""), g = el("div", "rb-statgrid");
    rows.forEach(function (r) { var c = el("div", "rb-sg"); c.appendChild(el("span", "l", r[0])); c.appendChild(el("span", "v", r[1])); g.appendChild(c); });
    p.appendChild(g); return p;
  }
  function navButtons(tabs, unread) {
    var menu = el("nav", "rb-menu"); menu.setAttribute("aria-label", "Sections");
    SECTIONS.forEach(function (sec) {
      var avail = sec[0] === "settings" || tabs.some(function (x) { return x[0] === sec[0]; });
      var b = button("", "rb-btn t-" + sec[0] + (tab === sec[0] ? " on" : ""), function () { go(sec[0]); });
      b.appendChild(icon(sec[3], "#ffffff", "#000", 2)); b.appendChild(el("span", "t", sec[1]));
      b.dataset.page = sec[0]; b.title = sec[1] + " (" + sec[2] + ")"; b.disabled = !avail; b.setAttribute("aria-label", sec[1]);
      if (tab === sec[0]) b.setAttribute("aria-current", "page");
      if (sec[0] === "inbox" && unread) b.appendChild(el("span", "rb-badge", String(unread)));
      menu.appendChild(b);
    });
    return menu;
  }

  /* The career hub: player card on the left, the next game and league in the middle, season and to-dos on the right. */
  function renderHome() {
    var info = E.headerInfo(state), h = E.home(state), view = E.view(state, "career"), tabs = E.tabs(state), pl = h.player;
    if (pl) { var tl0 = state.level === "nfl" ? teamByName(pl.team) : null; if (tl0) { pl.c1 = tl0.c1; pl.c2 = tl0.c2; } } // NFL colours come from the shared team table
    body.textContent = ""; body.className = "rb-screen s-home";
    body.appendChild(titleBar("QB CAREER", chip(info.ovr ? info.ovr + " OVR" : "ROOKIE"), chip(h.week || "")));

    /* timeline: yellow band with a node for every game */
    var band = el("div", "rb-band tl");
    if (h.nodes.length) {
      var line = el("div", "rb-tl"), track = el("div", "rb-tl-line");
      line.appendChild(track);
      h.nodes.forEach(function (n, i) {
        var nd = el("div", "rb-node" + (n.done ? " done" : i === h.cur ? " now" : "") + (/^L/i.test(n.res || "") ? " loss" : ""));
        nd.appendChild(el("div", "rb-node-top", n.top)); nd.appendChild(el("div", "rb-node-mid", n.mid));
        nd.appendChild(el("div", "rb-dot")); nd.appendChild(el("div", "rb-node-res", n.res || (i === h.cur ? "NEXT" : "")));
        line.appendChild(nd);
      });
      band.appendChild(line);
      setTimeout(function () { var cur = line.querySelector(".now") || line.querySelector(".done:last-of-type"); if (cur) line.scrollLeft = Math.max(0, cur.offsetLeft - line.clientWidth / 3); }, 0);
    } else band.appendChild(el("div", "rb-band-t", view.title));
    body.appendChild(band);

    var main = el("div", "rb-main home" + (fresh ? " enter" : "")); fresh = false;
    if (notice) main.appendChild(el("p", "rb-note bad", notice));
    var dash = el("div", "rb-dash");
    function area(node, name, label) { node.classList.add("a-" + name); node.dataset.label = label; dash.appendChild(node); return node; }

    var pp = panel("PLAYER", ""), card = el("div", "rb-pcard");
    if (pl) {
      var pt = el("div", "rb-portrait"); pt.appendChild(portrait(pl.name, pl.c1, pl.c2, 8)); card.appendChild(pt);
      var who = el("div", ""); who.appendChild(el("div", "rb-pname", pl.name)); who.appendChild(el("div", "rb-pstage", pl.stage)); card.appendChild(who);
      var tm = el("div", "rb-pteam"); tm.appendChild(helmetOf(pl.c1, pl.c2, 3)); tm.appendChild(el("span", "abbr", pl.abbr)); tm.appendChild(el("span", "", pl.team)); card.appendChild(tm);
      var ov = el("div", "rb-ovrrow"), ovl = el("div", ""); ovl.appendChild(el("div", "l", "OVERALL")); ovl.appendChild(starRow(pl.stars)); ov.appendChild(ovl); ov.appendChild(el("div", "n", String(pl.ovr || "-"))); card.appendChild(ov);
    }
    var mt = el("div", "rb-meters");
    mt.appendChild(meterRow("ENERGY", Math.round(state.energy || 0), 100, Math.round(state.energy || 0) + "%", ""));
    if (state.level !== "hs" && state.phase !== "recruit") mt.appendChild(meterRow("TRUST", Math.round(state.trust || 0), 100, String(Math.round(state.trust || 0)), ""));
    mt.appendChild(meterRow("FANS", h.fans || 0, 100, (h.fans || 0) + "%", ""));
    card.appendChild(mt); pp.appendChild(card); area(pp, "pl", "Player");

    var hero;
    if (h.next) { h.next.mineLook = pl ? { c1: pl.c1, c2: pl.c2 } : null; hero = heroEl(h.next); }
    else { hero = panel("NEXT", ""); hero.appendChild(el("div", "rb-led", view.title)); if (h.week) hero.appendChild(el("p", "rb-say", h.week)); }
    area(hero, "hero", "Next game");

    var sp = panel(h.table ? h.title : "SEASON", "stand");
    if (h.table) {
      var tb = el("table", "rb-stand"), hd = el("tr");
      ["", "W", "L", "T"].forEach(function (x) { hd.appendChild(el("th", "", x)); }); tb.appendChild(hd);
      h.table.forEach(function (tt) {
        var r = el("tr", tt.me ? "me" : ""), nm = el("td", "nm"), lk = teamByName(tt.name);
        if (lk) nm.appendChild(helmetOf(lk.c1, lk.c2, 2)); else if (tt.me && pl) nm.appendChild(helmetOf(pl.c1, pl.c2, 2));
        nm.appendChild(document.createTextNode(tt.name)); r.appendChild(nm);
        r.appendChild(el("td", "", String(tt.w))); r.appendChild(el("td", "", String(tt.l))); r.appendChild(el("td", "", String(tt.t))); tb.appendChild(r);
      });
      sp.appendChild(tb);
    } else sp.appendChild(el("p", "rb-empty", "No league table yet."));
    area(sp, "stand", "League");

    var mp = panel("MESSAGES", "msgs");
    if (h.messages.length) h.messages.forEach(function (m) {
      var mb = button("", "rb-mailrow" + (m.read ? "" : " new"), function () { go("inbox"); }); mb.dataset.page = "inbox";
      mb.appendChild(el("span", "s", m.subject)); mb.appendChild(el("span", "f", m.from)); mp.appendChild(mb);
    }); else mp.appendChild(el("p", "rb-empty", "No messages yet."));
    area(mp, "msg", "Messages");

    area(statPanel("SEASON", [["RECORD", h.record], ["WEEK", h.week || "-"]].concat(h.stats)), "se", "Season");

    var dp = panel("TO DO", "todo"), tl = el("div", "rb-todo");
    if (h.todo.length) h.todo.forEach(function (x) {
      var b = button("", "rb-btn", function () { go(x.tab); }); b.dataset.page = x.tab;
      b.appendChild(el("span", "", x.label)); b.appendChild(el("span", "go", "\u25B6")); tl.appendChild(b);
    }); else tl.appendChild(el("p", "rb-empty", "Nothing waiting. Play on."));
    dp.appendChild(tl); area(dp, "td", "To do");
    var dashEl = switcher("home", dash);
    main.appendChild(dashEl); body.appendChild(main);

    /* bottom: files, the eight sections, and PLAY */
    var row = el("div", "rb-bottom");
    var wr = button("", "rb-wrench", leaveSlot); wr.title = "Save files"; wr.setAttribute("aria-label", "Save files"); wr.appendChild(icon("wrench", "#ffffff", "#000", 3)); row.appendChild(wr);
    var unreadN = 0; tabs.forEach(function (x) { var m = x[0] === "inbox" && /\((\d+)\)/.exec(x[1]); if (m) unreadN = Number(m[1]); });
    row.appendChild(navButtons(tabs, unreadN));
    var pr = currentPrimary(view);
    var preview = pr && /^(play|scrim:play)$/.test(pr.id); // games open a matchup preview first
    var cont = menuBtn((pr ? pr.label.toUpperCase() : "CONTINUE") + " \u25B6", function () { if (pr && !preview) send(pr); else go("career"); }, "hot go big");
    cont.dataset.page = "career"; row.appendChild(cont);
    body.appendChild(row);
  }

  /* Settings: files, motion, keys. Only the UI's own preferences live here. */
  function settingsView() {
    var b = [];
    b.push({ t: "heading", text: "Save files" });
    b.push({ t: "text", text: "Your career saves itself after every step. Switch files here; nothing is lost." });
    b.push({ t: "choices", items: [{ id: "ui:files", label: "Save files", desc: "Back to the three save slots." }] });
    b.push({ t: "heading", text: "Accessibility" });
    b.push({ t: "choices", items: [
      { id: "ui:calm", label: calm ? "Reduced motion: ON" : "Reduced motion: OFF", desc: "Turns off blinking and sliding. Your device setting is respected too." },
      { id: "ui:large", label: large ? "Large text: ON" : "Large text: OFF", desc: "Makes everything about 20% bigger. Panels scroll if they need to." }] });
    b.push({ t: "heading", text: "Keys" });
    b.push({ t: "keys", rows: [["1-8", "Jump to a section"], ["ENTER", "Play or continue"], ["ESC", "Back to the hub, or close a box"], ["ARROWS", "Move between buttons"], ["TAB", "Move forward"], ["SPACE", "Press a focused button"]] });
    return { title: "Settings", blocks: b, actions: [] };
  }

  /* Every other screen: a title bar with a back button, the page, and the action buttons underneath. */
  function renderPage() {
    var info = E.headerInfo(state), tabs = E.tabs(state), creating = !state.name || state.phase === "commit";
    if (creating) tab = "career";
    else if (tab !== "settings" && !tabs.some(function (t) { return t[0] === tab; })) tab = "home";
    if (tab === "home") return renderHome();
    var view = tab === "settings" ? settingsView() : E.view(state, tab);
    var TITLES = { career: view.title, inbox: "INBOX", player: "CAREER", training: "TRAINING", life: "LIFE", league: "LEAGUE", team: "TEAM", records: "RECORDS", settings: "SETTINGS" };
    var back = menuBtn("\u25C0 HOME", function () { if (state.queue.length && tab === "career") return; go("home"); }, "back");
    back.dataset.page = "home";
    if ((state.queue.length || creating) && tab === "career") back.disabled = true;
    if (creating) { back = menuBtn("\u25C0 FILES", leaveSlot, "back"); }
    body.textContent = ""; body.className = "rb-screen s-page p-" + tab;
    body.appendChild(titleBar(String(TITLES[tab] || view.title).toUpperCase(), back, chip(info.ovr ? info.ovr + " OVR" : "")));

    /* a page that bundles screens gets a yellow band of pills */
    var pages = [], head0 = [];
    view.blocks.forEach(function (b) { if (b.t === "heading" && b.page) pages.push({ title: b.text, blocks: [] }); else if (pages.length) pages[pages.length - 1].blocks.push(b); else head0.push(b); });
    var blocks = view.blocks;
    if (pages.length >= 2) {
      var sel = Math.max(0, Math.min(pages.length - 1, railPick[tab] || 0));
      var band = el("div", "rb-band pills");
      pages.forEach(function (pg, i) { band.appendChild(button(pg.title.toUpperCase(), "rb-pill" + (i === sel ? " on" : ""), function () { railPick[tab] = i; fresh = true; render(); })); });
      body.appendChild(band);
      blocks = head0.concat(pages[sel].blocks);
    }
    var main = el("div", "rb-main page" + (fresh ? " enter" : "") + (state.queue.length && tab === "career" ? " popup" : "")); fresh = false;
    if (notice) { var nt = el("p", "rb-note bad", notice); nt.setAttribute("role", "alert"); main.appendChild(nt); }
    if (state.queue.length && tab === "career") { main.setAttribute("role", "dialog"); main.setAttribute("aria-label", "Decision"); }
    main.appendChild(buildPanels(blocks));
    body.appendChild(main);
    if (view.actions.length) {
      var row = el("div", "rb-bottom actions");
      view.actions.forEach(function (a) {
        var b = menuBtn(String(a.label).toUpperCase() + (a.primary ? " \u25B6" : ""), function () { send(a); }, a.primary ? "hot go" : "");
        b.disabled = !!a.disabled; row.appendChild(b);
      });
      body.appendChild(row);
    }
  }
  /* On a phone only one panel shows at a time, picked from a row of buttons, so the page never scrolls. */
  function switcher(key, grid) {
    var kids = Array.prototype.slice.call(grid.children);
    if (!(narrow.matches || forceTabs) || kids.length < 2) return grid;
    var sel = Math.max(0, Math.min(kids.length - 1, panelPick[key] || 0));
    var wrap = el("div", "rb-switcher"), row = el("div", "rb-pills-row rb-switch-row"); row.setAttribute("role", "group"); row.setAttribute("aria-label", "Panels");
    kids.forEach(function (k, i) {
      var tt = k.querySelector(".rb-panel-t"), lab = (tt ? tt.textContent : k.dataset.label || (i ? "More " + i : "Main"));
      var pb = button(lab.toUpperCase(), "rb-pill" + (i === sel ? " on" : ""), function () { panelPick[key] = i; render(); });
      if (i === sel) pb.setAttribute("aria-pressed", "true"); else pb.setAttribute("aria-pressed", "false");
      pb.dataset.panel = String(i); row.appendChild(pb);
      if (i !== sel) k.classList.add("off");
    });
    wrap.appendChild(row); wrap.appendChild(grid); return wrap;
  }
  /* Controls that open the page (view pickers, filters) sit in a toolbar above the panels, not in a panel of their own. */
  function buildPanels(blocks) {
    var lead = [], i0 = 0;
    while (i0 < blocks.length && /^(options|chips)$/.test(blocks[i0].t) && blocks.length > i0 + 1) lead.push(blocks[i0++]);
    var grid = panelsFor(blocks.slice(i0));
    if (!lead.length) return grid;
    var wrap = el("div", "rb-pagewrap"), tb = el("div", "rb-toolbar");
    lead.forEach(function (b) { tb.appendChild(block(b)); });
    wrap.appendChild(tb); wrap.appendChild(grid); return wrap;
  }
  function panelsFor(blocks) {
    var grid = el("div", "rb-grid"), cur = null;
    function open(title) { if (cur && cur.parentNode === grid && !(cur.body || cur).children.length) grid.removeChild(cur); /* a heading straight after another heading leaves no empty frame */ cur = panel(title, title ? "" : "bare"); grid.appendChild(cur); return cur; }
    var LABELS = { rating: "Rating", attrs: "Attributes", table: "Table", kv: "Details", bars: "Meters", xp: "Progress", text: "Info", big: "Info", people: "People", choices: "Actions", options: "Actions", chips: "Stats", mail: "Messages", week: "Week plan", plan: "Plan", cards: "Cards", roster: "Roster", bracket: "Bracket", create: "Create", share: "Share", list: "List", pips: "Skills" };
    var prev = null;
    blocks.forEach(function (b) {
      var before = prev; prev = b.t;
      if (b.t === "heading") { open(b.text.toUpperCase()); return; }
      if (b.t === "matchup") { var hh = heroEl(b.info); hh.classList.add("wide"); grid.appendChild(hh); cur = null; return; }
      var ctl = b.t === "options" || b.t === "pips" || b.t === "chips";
      var joins = before && /^(rating|big|text)$/.test(before) && cur && cur.classList.contains("bare") && !cur.classList.contains("wide"); // a headline number or note stays with what follows
      if (!cur || (cur.classList.contains("bare") && !(ctl && cur.dataset.ctl) && !joins)) { open(null); cur.dataset.label = LABELS[b.t] || "Info"; }
      if (ctl) cur.dataset.ctl = "1";
      cur.appendChild(block(b));
      if (b.t === "table" || b.t === "mail" || b.t === "people" || b.t === "create" || b.t === "share" || b.t === "week" || b.t === "plan" || b.t === "cards" || b.t === "bracket" || b.t === "roster") cur.classList.add("wide");
    });
    grid.dataset.count = String(grid.children.length);
    return switcher(tab + ":" + (railPick[tab] || 0), grid);
  }
  /* Pages whose panels do not all fit are shown one panel at a time (tab row) so nothing is squeezed or hidden. */
  function overflowing() {
    var g = body.querySelector(".rb-main .rb-grid"); if (!g || g.children.length < 2) return false;
    return Array.prototype.some.call(g.children, function (c) { var b = c.body || c; return c.classList.contains("rb-panel") && b.scrollHeight > b.clientHeight + 2; });
  }
  /* The hub keeps all its panels on screen, but on mid-height screens (e.g. a landscape tablet) they can end up squeezed to a sliver. */
  function squeezed() {
    var g = body.querySelector(".rb-main .rb-dash"); if (!g) return false;
    return Array.prototype.some.call(g.children, function (c) { if (!c.classList.contains("rb-panel")) return false; var b = c.body || c; return b.scrollHeight > b.clientHeight + 2 && b.clientHeight < 90; });
  }
  function render() {
    var key = state ? tab + "|" + (railPick[tab] || 0) + "|" + (state.name || "") : "slots";
    var idx = -1, was = document.activeElement;
    if (key === lastKey && was && body.contains(was)) idx = Array.prototype.indexOf.call(body.querySelectorAll("button,[tabindex='0']"), was);
    if (!state) renderSlots(); else {
      forceTabs = false; renderPage();
      if ((tab !== "home" && overflowing()) || (tab === "home" && squeezed())) { forceTabs = true; renderPage(); forceTabs = false; }
    }
    lastKey = key; a11y();
    var all = body.querySelectorAll("button,[tabindex='0']");
    if (idx >= 0 && all[idx]) { try { all[idx].focus({ preventScroll: true }); } catch (e) {} }
    else if (!confirmBox.classList.contains("show")) focusStart();
  }
  /* Names, states and labels for assistive technology, applied after every draw. */
  function a11y() {
    Array.prototype.forEach.call(body.querySelectorAll("button"), function (b) {
      if (!b.getAttribute("aria-label") && !b.textContent.trim()) b.setAttribute("aria-label", b.title || b.dataset.page || b.dataset.action || "button");
      if (/(^| )on( |$)/.test(b.className) && !b.hasAttribute("aria-pressed") && !/rb-menu|rb-btn t-/.test(b.className)) b.setAttribute("aria-pressed", "true");
    });
    Array.prototype.forEach.call(body.querySelectorAll(".rb-create .rb-choice"), function (b) { b.setAttribute("aria-pressed", /(^| )on( |$)/.test(b.className) ? "true" : "false"); });
    Array.prototype.forEach.call(body.querySelectorAll(".rb-switch"), function (b) { b.setAttribute("aria-pressed", /(^| )on( |$)/.test(b.className) ? "true" : "false"); });
    Array.prototype.forEach.call(body.querySelectorAll("table"), function (tb) {
      var pn = tb.closest(".rb-panel"), h = pn && pn.querySelector(".rb-panel-t"); tb.setAttribute("aria-label", h ? h.textContent : "Table");
    });
    var nav = body.querySelector(".rb-menu"); if (nav) nav.setAttribute("role", "navigation");
    var mn = body.querySelector(".rb-main"); if (mn && !mn.getAttribute("aria-label")) { var h1 = body.querySelector("h1"); mn.setAttribute("aria-label", h1 ? h1.textContent : "Career"); }
  }
  /* a popup puts focus on its first choice; every other screen parks it on the scroll area */
  function focusStart() {
    var pop = body.querySelector(".rb-main.popup .rb-choice:not(:disabled), .rb-main.popup .rb-btn:not(:disabled)");
    if (pop) { try { pop.focus({ preventScroll: true }); } catch (e) {} } else focusMain();
  }
  var live = el("div", "rb-sr"); live.id = "qbc-live"; live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite"); root.appendChild(live);
  function say(msg) { live.textContent = ""; setTimeout(function () { live.textContent = msg; }, 30); }

  function choice(item) {
    var b = button("", "rb-choice" + (item.danger ? " danger" : ""), function () { send(item); });
    b.appendChild(el("span", "rb-choice-l", item.label));
    if (item.desc) b.appendChild(el("span", "rb-choice-d", item.desc));
    b.disabled = !!item.disabled; b.dataset.action = item.id;
    return b;
  }
  function starRow(n) {
    var row = el("span", "rb-starrow");
    for (var i = 1; i <= 5; i++) { var sp = el("span", "rb-s" + (n >= i ? " full" : n >= i - 0.5 ? " half" : ""), "\u2605"); sp.setAttribute("aria-hidden", "true"); row.appendChild(sp); }
    row.title = n + " stars"; row.setAttribute("role", "img"); row.setAttribute("aria-label", n + " out of 5 stars");
    return row;
  }
  function hearts(bond) {
    var d = el("span", "rb-hearts"), n = Math.min(5, Math.ceil(bond / 20));
    for (var i = 1; i <= 5; i++) d.appendChild(el("span", "rb-heart" + (i <= n ? " on" : ""), "\u2665"));
    return d;
  }
  function meterRow(label, v, max, value, tone) {
    var row = el("div", "rb-meter " + (tone || ""));
    row.appendChild(el("span", "rb-meter-l", label));
    var tr = el("span", "rb-meter-t"), f = el("span", "rb-meter-f"); f.style.width = Math.max(0, Math.min(100, v / max * 100)) + "%"; tr.appendChild(f); row.appendChild(tr);
    row.appendChild(el("span", "rb-meter-v", value));
    return row;
  }

  var BLOCKS = {
    share: function (b) {
      var d = el("div", "rb-share");
      if (b.note) d.appendChild(el("p", "rb-say", b.note));
      d.appendChild(el("pre", "rb-code", b.card));
      var row = el("div", "rb-row"), copyCard = menuBtn("COPY CARD", function () { copyText(b.card, copyCard); }, "small"); row.appendChild(copyCard); d.appendChild(row);
      d.appendChild(el("p", "rb-say", "Save code: move this career to another browser or keep a backup. Mail is left out to keep it short."));
      var out = el("textarea", "rb-area"); out.readOnly = true; out.placeholder = "Press MAKE SAVE CODE"; d.appendChild(out);
      var r2 = el("div", "rb-row");
      var mk = menuBtn("MAKE SAVE CODE", function () { try { out.value = window.QBShare.encode(state); out.focus(); out.select(); } catch (e) { out.value = "Could not make a code."; } }, "small");
      var cp = menuBtn("COPY CODE", function () { if (!out.value) mk.onclick(); copyText(out.value, cp); }, "small");
      r2.appendChild(mk); r2.appendChild(cp); d.appendChild(r2);
      d.appendChild(el("p", "rb-say", "Load a save code. This replaces the career on this screen."));
      var inp = el("textarea", "rb-area"); inp.placeholder = "Paste a code here"; d.appendChild(inp);
      d.appendChild(menuBtn("LOAD CODE", function () { if (!inp.value.trim()) return; send({ id: "share:import", confirm: "Replace your current career with this save code?" }, inp.value); }, "small"));
      return d;
    },
    roster: function (b) {
      var g = el("div", "rb-roster");
      b.players.forEach(function (p) {
        var card = button("", "rb-pcardx " + (/^(DL|LB|CB|S)$/.test(p.pos) ? "def" : p.pos === "K" ? "kick" : "atk") + (p.me ? " me" : "") + (p.out ? " out" : ""), function () { send({ id: p.act }); go("league"); });
        card.setAttribute("aria-label", p.pos + " " + p.name + ", overall " + p.ovr + (p.out ? ", out injured" : "") + (p.me ? ", you" : ""));
        var top = el("div", "pc-top"); top.appendChild(el("span", "pc-pos", p.pos));
        if (p.me) top.appendChild(icon(p.out ? "frown" : "smile", "#ffe14d", "#000", 2));
        card.appendChild(top);
        var face = el("div", "pc-face"); face.appendChild(portrait(p.name, "#0a1c66", "#7fb0d8", 5)); card.appendChild(face);
        var pl = el("div", "pc-name"); pl.appendChild(el("span", "", String(p.name).split(" ").slice(-1)[0].toUpperCase())); card.appendChild(pl);
        card.appendChild(starRow(p.stars));
        var bar = el("div", "pc-bar"), fl = el("i"); fl.style.width = Math.max(6, Math.min(100, p.ovr)) + "%"; bar.appendChild(fl); card.appendChild(bar);
        card.appendChild(el("span", "pc-ovr", p.out ? "OUT" : String(p.ovr)));
        g.appendChild(card);
      });
      return g;
    },
    keys: function (b) { var d = el("div", "rb-keys"); b.rows.forEach(function (r) { d.appendChild(el("kbd", "", r[0])); d.appendChild(el("span", "", r[1])); }); return d; },
    bracket: function (b) {
      var d = el("div", "rb-bracket");
      b.rounds.forEach(function (r) {
        var col = el("div", "rb-bcol"); col.appendChild(el("h5", "", String(r.name).toUpperCase()));
        r.games.forEach(function (g) {
          var gm = el("div", "rb-bgame");
          g.forEach(function (tm) {
            var row = el("div", "rb-bteam" + (tm.me ? " me" : "") + (tm.name === "TBD" ? " tbd" : ""));
            if (tm.seed) row.appendChild(el("span", "sd", String(tm.seed)));
            var lk = teamByName(tm.name); if (lk) row.appendChild(helmetOf(lk.c1, lk.c2, 2));
            row.appendChild(el("span", "", tm.name)); gm.appendChild(row);
          });
          col.appendChild(gm);
        });
        d.appendChild(col);
      });
      return d;
    },
    rating: function (b) { var d = el("div", "rb-rating"); d.appendChild(starRow(b.stars)); d.appendChild(el("div", "rb-rating-n", String(b.ovr))); d.appendChild(el("div", "rb-rating-l", "OVERALL")); return d; },
    attrs: function (b) {
      var d = el("div", "rb-attrs");
      b.rows.forEach(function (r) {
        var row = el("div", "rb-attr"); row.appendChild(el("span", "rb-attr-l", r[0]));
        var boxes = el("span", "rb-pips"), now = r[4] === undefined ? r[2] : r[4];
        for (var i = 1; i <= 10; i++) boxes.appendChild(el("span", "rb-pip" + (i <= r[1] ? " on" : i <= now ? " pot" : i <= r[2] ? " lock" : i <= r[3] ? "" : " none")));
        row.appendChild(boxes); row.appendChild(el("span", "rb-attr-v", r[1] + "/" + r[3])); d.appendChild(row);
      });
      if (!b.nokey) d.appendChild(el("div", "rb-key", b.locked ? "YELLOW NOW | OUTLINE OPEN IN COLLEGE | STRIPES UNLOCK IN THE NFL" : "YELLOW NOW | OUTLINE POTENTIAL"));
      return d;
    },
    xp: function (b) { return meterRow("XP LV " + b.level, b.have, b.need, b.have + "/" + b.need + (b.got > 0 ? " +" + b.got : ""), "gold"); },
    text: function (b) { return el("p", "rb-say " + (b.tone || ""), b.text); },
    big: function (b) { return el("div", "rb-led " + (b.tone || ""), b.text); },
    heading: function (b) { return el("h4", "rb-sub", b.text); },
    list: function (b) { var u = el("ul", "rb-list"); if (!b.items || !b.items.length) { u.appendChild(el("li", "rb-empty", "Nothing here yet.")); return u; } b.items.forEach(function (i) { u.appendChild(el("li", "", i)); }); return u; },
    kv: function (b) {
      var t = el("table", "rb-kv");
      b.rows.forEach(function (r) { var tr = el("tr"); tr.appendChild(el("td", "k", r[0])); tr.appendChild(el("td", "v", r[1])); t.appendChild(tr); });
      return t;
    },
    pips: function (b) {
      var d = el("div", "rb-hang"); d.appendChild(el("span", "rb-hang-l", b.label.toUpperCase()));
      var p = el("span", "rb-hang-p"); for (var i = 0; i < b.of; i++) p.appendChild(el("span", "rb-ball" + (i < b.n ? " on" : ""))); d.appendChild(p); return d;
    },
    chips: function (b) {
      var d = el("div", "rb-chips");
      b.items.forEach(function (c) { var x = el("div", "rb-stat " + (c[2] || "")); x.appendChild(el("span", "rb-stat-l", c[0].toUpperCase())); x.appendChild(el("span", "rb-stat-v", c[1])); d.appendChild(x); });
      return d;
    },
    people: function (b) {
      var d = el("div", "rb-people" + (b.solo ? " solo" : ""));
      b.items.forEach(function (p) {
        var card = el("div", "rb-contact" + (p.here ? " here" : "") + (p.drifting ? " drift" : "")); card.dataset.action = p.id;
        if (!b.solo) card.onclick = function () { send({ id: p.id }); };
        var av = el("span", "rb-avatar"); av.style.background = p.color; av.appendChild(portrait(p.name, p.color, "#0a1c66", 4)); card.appendChild(av);
        var mid = el("span", "rb-cmid");
        mid.appendChild(el("span", "rb-cname", p.name));
        mid.appendChild(el("span", "rb-crole", p.role));
        var line = el("span", "rb-cline"); line.appendChild(hearts(p.bond)); line.appendChild(el("span", "rb-ctier", p.tier.toUpperCase())); mid.appendChild(line);
        mid.appendChild(el("span", "rb-cperk" + (p.perkOn ? " on" : ""), (p.here ? "SEEN THIS WEEK  " : p.drifting ? "DRIFTING  " : "") + p.perk));
        card.appendChild(mid); d.appendChild(card);
      });
      return d;
    },
    matchup: function (b) { var h = heroEl(b.info); h.classList.add("wide"); return h; },
    bars: function (b) {
      var d = el("div", "rb-meters");
      b.rows.forEach(function (r) { d.appendChild(meterRow(r[0].toUpperCase(), r[1], r[2], r[1] + (r[3] ? " " + r[3] : ""), r[4] || "")); });
      return d;
    },
    table: function (b) {
      var wrap = el("div", "rb-tablewrap"), t = el("table", "rb-table"), tr = el("tr");
      b.head.forEach(function (h) { tr.appendChild(el("th", "", h)); }); t.appendChild(tr);
      b.rows.forEach(function (r, i) {
        var row = el("tr", i === b.hi || (b.marks && b.marks[i]) ? "hi" : "");
        r.forEach(function (c, ci) {
          var td = el("td", ""), txt = String(c), lk = teamByName(txt), head = String(b.head[ci] || "");
          if (lk) { td.appendChild(helmetOf(lk.c1, lk.c2, 2)); td.appendChild(document.createTextNode(txt)); }
          else if (/^(Player|Name|QB|Recruit|Rival)$/i.test(head) && /[A-Za-z]{2,}/.test(txt) && txt.length < 40) { td.appendChild(portrait(txt.replace(/ \(you\)$/, ""), "#2c5fe6", "#0a1c66", 2)); td.appendChild(document.createTextNode(txt)); }
          else if (/^(OVR|OFF|DEF|RTG|RATING|OVERALL)$/i.test(head) && /^\d{1,3}$/.test(txt)) {
            td.className = "bar"; var cb = el("span", "rb-cbar"), tk = el("i"), fl = el("b"); fl.style.width = Math.max(4, Math.min(100, Number(txt))) + "%"; tk.appendChild(fl); cb.appendChild(tk); cb.appendChild(el("span", "", txt)); td.appendChild(cb);
          } else td.textContent = txt;
          row.appendChild(td);
        });
        if (b.act) { row.className += " tap"; row.dataset.action = b.act[i]; row.onclick = function () { send({ id: b.act[i] }); }; row.tabIndex = 0; row.setAttribute("role", "button"); row.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); send({ id: b.act[i] }); } }; }
        t.appendChild(row);
      });
      wrap.appendChild(t); return wrap;
    },
    mail: function (b) {
      var d = el("div", "rb-mail");
      b.items.forEach(function (m) {
        var card = el("div", "rb-msg k-" + m.kind + (m.read ? "" : " unread") + (m.open ? " open" : ""));
        var top = el("div", "rb-msg-top"); top.appendChild(el("span", "rb-dot2", m.read ? "" : "!"));
        var mid = el("span", "rb-msg-mid"); mid.appendChild(el("span", "rb-msg-s", m.subject)); mid.appendChild(el("span", "rb-msg-f", m.from + (m.label ? " | " + m.label : "")));
        top.appendChild(mid); top.dataset.action = m.id; top.onclick = function () { send({ id: m.id }); }; card.appendChild(top);
        if (m.open) { card.appendChild(el("p", "rb-msg-b", m.body || "(no message)")); var x = menuBtn("DELETE", function () { send({ id: m.del }); }, "small red"); x.dataset.action = m.del; card.appendChild(x); }
        d.appendChild(card);
      });
      return d;
    },
    choices: function (b) { var d = el("div", "rb-choices"); b.items.forEach(function (i) { d.appendChild(choice(i)); }); return d; },
    options: function (b) {
      var d = el("div", "rb-pills-row");
      b.items.forEach(function (i) { var x = button(String(i.label).toUpperCase(), "rb-pill" + (i.on ? " on" : ""), function () { send(i); }); x.dataset.action = i.id; d.appendChild(x); });
      return d;
    },
    cards: function (b) {
      var d = el("div", "rb-tiles");
      b.items.forEach(function (c) {
        var card = el("div", "rb-tile"), t = el("div", "rb-tile-t", c.title); if (c.color) t.style.borderLeftColor = c.color; card.appendChild(t);
        c.lines.forEach(function (l) { card.appendChild(el("p", "", l)); });
        var x = menuBtn(String(c.button.label).toUpperCase(), function () { send(c.button); }, "small"); x.dataset.action = c.button.id; card.appendChild(x); d.appendChild(card);
      });
      return d;
    },
    week: function (b) {
      var d = el("div", "rb-week");
      b.days.forEach(function (day, i) {
        var row = el("div", "rb-day" + (openDay === i ? " open" : "") + (day.counter ? " counter" : ""));
        var head = button("", "rb-day-h", function () { openDay = openDay === i ? -1 : i; render(); }); head.dataset.day = String(i);
        head.appendChild(el("span", "rb-day-n", day.day));
        var mid = el("span", "rb-day-m"); mid.appendChild(el("span", "rb-day-p", day.pick + (day.counter ? "  [COUNTER]" : ""))); mid.appendChild(el("span", "rb-day-t", day.theme)); head.appendChild(mid);
        var bar2 = el("span", "rb-day-e" + (day.low ? " low" : "")), f = el("span", "rb-day-f"); f.style.width = Math.max(4, day.energy) + "%"; bar2.appendChild(f); head.appendChild(bar2);
        row.appendChild(head);
        if (openDay === i) {
          var menu = el("div", "rb-day-menu");
          day.options.forEach(function (o) {
            var x = button("", "rb-choice" + (o.on ? " on" : ""), function () { openDay = -1; send({ id: o.id }); }); x.dataset.action = o.id;
            x.appendChild(el("span", "rb-choice-l", o.label)); x.appendChild(el("span", "rb-choice-d", o.desc)); menu.appendChild(x);
          });
          row.appendChild(menu);
        }
        d.appendChild(row);
      });
      d.appendChild(el("p", "rb-key", "BARS SHOW ENERGY AFTER EACH DAY. +30 MORE BY KICKOFF: WEEK ENDS AT " + b.end + "."));
      return d;
    },
    plan: function (b) {
      var d = el("div"), slots = el("div", "rb-slots");
      for (var i = 0; i < b.slots; i++) (function (item) {
        var s = button(item ? item.label + "  \u00D7" : "EMPTY", "rb-slot" + (item ? " filled" : ""), function () { if (item) send(item); });
        if (item) s.dataset.action = item.id; slots.appendChild(s);
      })(b.chosen[i]);
      d.appendChild(slots);
      var opts = el("div", "rb-choices"); b.options.forEach(function (o) { opts.appendChild(choice(o)); }); d.appendChild(opts);
      return d;
    },
    create: function (b) {
      var d = el("div", "rb-create");
      d.appendChild(el("p", "rb-say", "Create your quarterback. You'll commit to a college, keep your grades up, fight for the starting job, get drafted and play out an NFL career."));
      var names = el("div", "rb-row");
      [["first", "First name"], ["last", "Last name"]].forEach(function (f) {
        var input = el("input", "rb-input"); input.type = "text"; input.maxLength = 12; input.placeholder = f[1]; input.value = draft[f[0]];
        input.setAttribute("aria-label", f[1]); input.autocomplete = "off"; input.spellcheck = false;
        input.oninput = function () { draft[f[0]] = input.value; }; names.appendChild(input);
      });
      d.appendChild(names);
      var sm = button("", "rb-switch" + (draft.story ? " on" : ""), function () { draft.story = !draft.story; render(); });
      var stx = el("span", "rb-switch-t"); stx.appendChild(el("span", "rb-switch-h", "STORY MODE")); stx.appendChild(el("span", "rb-choice-d", "Story scenes with your friend, coaches and rival from high school to retirement. Can't be changed after you start."));
      sm.appendChild(stx); sm.appendChild(el("span", "rb-knob", draft.story ? "ON" : "OFF")); sm.dataset.pick = "story:" + (draft.story ? 1 : 0); d.appendChild(sm);
      function picker(title, items, key, idOf, label) {
        d.appendChild(el("h4", "rb-sub", title));
        var grid = el("div", "rb-choices");
        items.forEach(function (it) {
          var x = button("", "rb-choice" + (draft[key] === idOf(it) ? " on" : ""), function () { draft[key] = idOf(it); render(); });
          x.appendChild(el("span", "rb-choice-l", label(it))); x.appendChild(el("span", "rb-choice-d", it.desc)); x.dataset.pick = key + ":" + idOf(it); grid.appendChild(x);
        });
        d.appendChild(grid);
      }
      picker("PLAY STYLE", b.archetypes, "arch", function (a) { return a.id; }, function (a) { return a.name; });
      picker("RECRUIT RATING (LOWER = HARDER)", b.recruits, "stars", function (r) { return r.stars; }, function (r) { return r.name; });
      d.appendChild(el("h4", "rb-sub", "YOUR HIGH SCHOOL (YOUR SENIOR YEAR STARTS NOW)"));
      function select(label, options, value, onchange) {
        var sel = el("select", "rb-input"); sel.setAttribute("aria-label", label);
        options.forEach(function (o) { var op = el("option", "", o[1]); op.value = o[0]; if (o[0] === value) op.selected = true; sel.appendChild(op); });
        sel.onchange = function () { onchange(sel.value); render(); }; return sel;
      }
      var st = (b.hs || []).filter(function (x) { return x.st === draft.state; })[0];
      var rg = st && st.regions.filter(function (r) { return r.name === draft.region; })[0];
      var row = el("div", "rb-col");
      row.appendChild(select("State", [["", "Random state"]].concat((b.hs || []).map(function (x) { return [x.st, x.name]; })), draft.state, function (v) { draft.state = v; draft.region = ""; draft.school = ""; }));
      if (st) row.appendChild(select("District", [["", "Random district"]].concat(st.regions.map(function (r) { return [r.name, r.name]; })), draft.region, function (v) { draft.region = v; draft.school = ""; }));
      if (rg) row.appendChild(select("School", [["", "Random school"]].concat(rg.ids.map(function (id, i) { return [id, rg.schools[i]]; })), draft.school, function (v) { draft.school = v; }));
      d.appendChild(row);
      d.appendChild(el("p", "rb-say", "Your star rating decides who is calling. A 5 star starts with a pile of Division I offers. A 1 star starts with none and has to earn one."));
      var go2 = menuBtn("START CAREER \u25B6", function () { send({ id: "create" }, draft); }, "hot go"); go2.dataset.action = "create"; d.appendChild(go2);
      return d;
    }
  };
  function block(b) { return (BLOCKS[b.t] || BLOCKS.text)(b); }

  /* ---------- on load: straight into career mode ---------- */
  if (state && state.pending) { E.act(state, "matchAbort"); persist(); if (reopen === null) reopen = "That game wasn't finished, so nothing was recorded."; }
  if (reopen !== null) notice = reopen.trim();
  /* keep the Retro Bowl menus out of sight while the engine boots */
  var blank = document.getElementById("qbc-wait") || el("div", "", "LOADING CAREER...");
  blank.id = "qbc-wait";
  if (!blank.parentNode) document.body.appendChild(blank);
  var tries = 0;
  var wait = setInterval(function () {
    /* wait for the engine to finish booting so pausing it doesn't stall loading */
    var ready = false;
    try { ready = !M.problem(); } catch (e) {}
    if (ready || ++tries > 100) { clearInterval(wait); setTimeout(function () { open(); blank.remove(); }, 600); }
  }, 150);

  window.QBCareer = { open: open, close: close, getState: function () { return state; }, perform: perform, teamColors: teamByName, nflColors: NFL_COLORS };
})();

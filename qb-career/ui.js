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
  var tab = "career", returnTab = null; // returnTab: back to Life after a scene
  var draft = { first: "", last: "", arch: "pocket", stars: 3, story: false, state: "", region: "", school: "" };
  var isOpen = false, fresh = true, railPick = {};
  var notice = "";

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function button(label, cls, onClick) {
    var b = el("button", cls, label);
    b.type = "button";
    b.tabIndex = -1;
    b.onclick = onClick;
    return b;
  }

  /* ---------- pixel art, drawn at runtime ---------- */
  var ART = {
    helmet: ["....######....", "..##########..", ".############.", ".####.....###.", "###.........##", "###.#######.##", "###.#.....#.##", "###.#######.##", "####.......###", ".###########..", ".##.#.#.#.##..", "..##.#.#.###..", "...#########..", "....#######..."],
    mail: ["..............", "##############", "###........###", "#.##......##.#", "#..##....##..#", "#...##..##...#", "#....####....#", "#............#", "#............#", "#............#", "##############"],
    trophy: ["..############..", "###.########.###", "#.#.########.#.#", "#.#.########.#.#", "#.##.######.##.#", ".###..####..###.", "....#.####.#....", ".....######.....", "......####......", ".......##.......", ".......##.......", "....########....", "....########...."],
    shield: ["..############..", ".##############.", ".##.########.##.", ".##.########.##.", ".##.##..####.##.", ".##.########.##.", ".##..######..##.", "..##.######.##..", "..###.####.###..", "...###.##.###...", "....########....", ".....######....."]
  };
  var iconCache = {};
  function icon(kind, fg, bg, px) {
    var key = kind + fg + bg + px, cached = iconCache[key];
    var img = el("img", "qbc-icon"); img.alt = ""; img.draggable = false;
    if (cached) { img.src = cached; return img; }
    var rows;
    if (kind === "ball") { // a tilted football, drawn from a formula
      rows = []; var N = 14;
      for (var y = 0; y < N; y++) { var r = ""; for (var x = 0; x < N; x++) {
        var u = (x - 6.5 + (y - 6.5)) / Math.SQRT2, v = ((y - 6.5) - (x - 6.5)) / Math.SQRT2;
        var inside = (u * u) / 42 + (v * v) / 14 <= 1;
        var lace = inside && Math.abs(v) < 0.6 && Math.abs(u) < 3.2 && Math.round(u) % 2 === 0;
        r += lace ? "o" : inside ? "#" : "."; } rows.push(r); }
    } else rows = ART[kind] || ART.helmet;
    var w = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0), c = document.createElement("canvas");
    c.width = w + 2; c.height = rows.length + 2; var g = c.getContext("2d");
    rows.forEach(function (r, y) { for (var x = 0; x < r.length; x++) { var ch = r[x]; if (ch === ".") continue; g.fillStyle = ch === "o" ? bg : fg; g.fillRect(x + 1, y + 1, 1, 1); } });
    var url = c.toDataURL(); iconCache[key] = url; img.src = url; img.style.width = (c.width * px) + "px"; img.style.height = (c.height * px) + "px";
    return img;
  }
  function meter(label, v, max, cls) {
    var m = el("span", "qbc-meter " + (cls || ""));
    m.appendChild(el("span", "qbc-meter-l", label));
    var tr = el("span", "qbc-meter-t"), f = el("span", "qbc-meter-f"); f.style.width = Math.max(0, Math.min(100, v / max * 100)) + "%";
    tr.appendChild(f); m.appendChild(tr); return m;
  }
  /* The page title as a ribbon with stars either side. */
  function banner(text) {
    var b = el("h2", "qbc-title"); b.appendChild(el("span", "qbc-title-t", text)); return b;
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
    tab = "career"; render(); body.scrollTop = 0;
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
  var box = el("div", "qbc-box");
  var head = el("div", "qbc-head"), tabsRow = el("div", "qbc-tabs"), subRow = el("div", "qbc-tabs qbc-sub"), body = el("div", "qbc-body"), foot = el("div", "qbc-foot");
  var confirmBox = el("div", "qbc-confirm");
  [head, body, foot, tabsRow, confirmBox].forEach(function (n) { box.appendChild(n); });
  root.appendChild(box);
  document.body.appendChild(root);

  /* Keep clicks and typing away from the game underneath. */
  ["keydown", "keyup", "keypress", "mousedown", "mouseup", "click", "pointerdown", "pointerup", "touchstart", "touchmove", "touchend", "wheel"].forEach(function (type) {
    root.addEventListener(type, function (e) { e.stopPropagation(); }, { passive: true });
    openBtn.addEventListener(type, function (e) { e.stopPropagation(); }, { passive: true });
  });

  /* Keyboard: 1-5 jump between dock pages, Enter takes the big yellow action. */
  document.addEventListener("keydown", function (e) {
    if (!isOpen || !state || e.ctrlKey || e.metaKey || e.altKey) return;
    var tg = e.target && e.target.tagName; if (tg === "INPUT" || tg === "TEXTAREA" || tg === "SELECT") return;
    var tabsNow = E.tabs(state);
    if (/^[1-9]$/.test(e.key) && tabsNow[Number(e.key) - 1]) { tab = tabsNow[Number(e.key) - 1][0]; returnTab = null; fresh = true; render(); body.scrollTop = 0; e.preventDefault(); }
    else if (e.key === "Enter") { var pb = foot.querySelector(".qbc-btn.primary:not(:disabled)"); if (pb && !confirmBox.classList.contains("show")) { pb.click(); e.preventDefault(); } }
  });
  function setPaused(p) { if (typeof window._cg4 === "boolean") window._cg4 = p; }
  function open() { isOpen = true; tab = "career"; root.classList.add("open"); openBtn.classList.add("gone"); setPaused(true); render(); }
  function close() { isOpen = false; root.classList.remove("open"); setPaused(false); syncButton(); }

  function syncButton() {
    /* never sit on top of the field: it would get in the way of throws */
    openBtn.classList.toggle("gone", isOpen || M.running() || M.inMatch());
  }
  setInterval(syncButton, 400);

  function ask(text, yes) {
    confirmBox.textContent = "";
    var inner = el("div", "qbc-dialog");
    inner.appendChild(el("p", "", text));
    var row = el("div", "qbc-row");
    row.appendChild(button("NO", "qbc-btn", function () { confirmBox.classList.remove("show"); }));
    row.appendChild(button("YES", "qbc-btn primary", function () { confirmBox.classList.remove("show"); yes(); }));
    inner.appendChild(row);
    confirmBox.appendChild(inner);
    confirmBox.classList.add("show");
  }

  /* ---------- actions ---------- */
  function copyText(text, button) {
    var done = function (ok) { var old = button.textContent; button.textContent = ok ? "Copied" : "Select and copy"; setTimeout(function () { button.textContent = old; }, 1400); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); }); } catch (e) {}
    done(false);
  }
  function send(item, payload) {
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
    notice = "";
    if (!state) return;
    if (!ready && (id === "play" || id === "scrim:play" || id === "mk:hsplay") && !M.problem()) {
      showLoader();
      return setTimeout(function () { try { perform(id, payload, true); } catch (e) { hideLoader(); throw e; } if (M.running()) setTimeout(hideLoader, 600); else hideLoader(); }, 80);
    }
    if ((id === "play" || id === "scrim:play" || id === "mk:hsplay") && M.problem()) { notice = M.problem(); return render(); }
    var snapshot = JSON.stringify(state), fromTab = tab, phaseBefore = state.phase;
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
    /* Stay on the tab you clicked in. Only a popup or a new phase needs the Career screen, and the tab
       you left comes back once that is done. */
    if (state.queue.length || phaseBefore !== state.phase && fromTab !== "life" && fromTab !== "inbox" && fromTab !== "records" && fromTab !== "league" && fromTab !== "staff" && fromTab !== "awards") {
      if (fromTab !== "career") returnTab = returnTab || fromTab;
      tab = "career";
    } else if (returnTab) { tab = returnTab; returnTab = null; }
    else tab = fromTab;
    var keep = tab === fromTab && !/:page:|^lg:(team|player|open)|^records:|^awards:proday/.test(String(id));
    var y = body.scrollTop;
    render();
    body.scrollTop = keep ? y : 0;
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
    var inner = el("div", "qbc-dialog");
    inner.appendChild(el("p", "", "FINAL: " + result.my + " - " + result.opp));
    inner.appendChild(button("CONTINUE CAREER", "qbc-btn primary", function () {
      sessionStorage.setItem(REOPEN_KEY, " ");
      M.leave();
    }));
    cover.appendChild(inner);
    ["mousedown", "mouseup", "click", "pointerdown", "pointerup", "touchstart", "touchend"].forEach(function (t) {
      cover.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true });
    });
    document.body.appendChild(cover);
  }

  /* ---------- rendering ---------- */
  function slotCard(n) {
    var s = readSlot(n), card = el("div", "qbc-card slot");
    card.appendChild(el("div", "qbc-card-title", "Career " + n));
    if (s && s.name) {
      var info = E.headerInfo(s);
      card.appendChild(el("p", "slot-name", info.name));
      card.appendChild(el("p", "", info.info));
      var line = [];
      if (info.ovr) line.push(info.ovr + " OVR");
      if (s.level === "nfl" && s.nfl) line.push(s.nfl.w + "-" + s.nfl.l + " career");
      if (s.awards && s.awards.length) line.push(s.awards.length + (s.awards.length === 1 ? " award" : " awards"));
      if (line.length) card.appendChild(el("p", "", line.join("  |  ")));
      if (s.savedAt) card.appendChild(el("p", "slot-date", "Last played " + new Date(s.savedAt).toLocaleDateString()));
      var row = el("div", "qbc-row");
      var go = button("Continue", "qbc-btn", function () { chooseSlot(n, false); }); go.dataset.action = "slot:" + n;
      var del = button("Delete", "qbc-btn", function () {
        ask("Delete " + info.name + "? This career can't be recovered.", function () { try { localStorage.removeItem(SLOT_KEY + n); } catch (e) {} render(); });
      });
      del.dataset.action = "delete:" + n;
      row.appendChild(go); row.appendChild(del); card.appendChild(row);
    } else {
      card.appendChild(el("p", "slot-name", "Empty"));
      card.appendChild(el("p", "", "Start a new quarterback."));
      var nb = button("New career", "qbc-btn", function () { chooseSlot(n, true); }); nb.dataset.action = "new:" + n;
      card.appendChild(nb);
    }
    return card;
  }
  function renderSlots() {
    head.textContent = "";
    var who = el("div", "qbc-who");
    who.appendChild(el("div", "qbc-name", "Better Retro Bowl"));
    who.appendChild(el("div", "qbc-info", "Quarterback career mode"));
    head.appendChild(who);
    tabsRow.textContent = ""; tabsRow.style.display = "none"; subRow.textContent = ""; subRow.style.display = "none";
    body.textContent = "";
    if (notice) body.appendChild(el("p", "qbc-text bad", notice));
    body.classList.remove("fit");
    var hero = el("div", "qbc-hero"); hero.appendChild(icon("ball", "#ffe14d", "#0b1f66", 6));
    hero.appendChild(el("div", "qbc-hero-t", "BETTER RETRO BOWL")); hero.appendChild(el("div", "qbc-hero-s", "QB CAREER MODE \u2022 SELECT A FILE"));
    body.appendChild(hero);
    var grid = el("div", "qbc-cards");
    for (var n = 1; n <= SLOTS; n++) grid.appendChild(slotCard(n));
    body.appendChild(grid);
    foot.textContent = ""; foot.style.display = "none";
  }

  function render() {
    if (!state) return renderSlots();
    var info = E.headerInfo(state);
    var tabs = E.tabs(state);
    if (!tabs.some(function (t) { return t[0] === tab; })) tab = "career";
    var view = E.view(state, tab);

    /* Top HUD: helmet portrait, name, team line, two meters, the OVR scoreboard. */
    head.textContent = "";
    var port = el("div", "qbc-port"); port.appendChild(icon("helmet", "#ffe14d", "#0b1f66", 5));
    head.appendChild(port);
    var who = el("div", "qbc-who");
    who.appendChild(el("div", "qbc-name", info.name));
    if (info.info) who.appendChild(el("div", "qbc-info", info.info));
    if (state.rb && state.energy !== undefined) {
      var meters = el("div", "qbc-meters");
      meters.appendChild(meter("NRG", state.energy, 100, state.energy < 35 ? "low" : ""));
      if (state.trust !== undefined && state.level !== "hs" && state.phase !== "recruit") meters.appendChild(meter("TRUST", state.trust, 100, "trust"));
      who.appendChild(meters);
    }
    head.appendChild(who);
    if (info.ovr) {
      var badge = el("div", "qbc-ovr");
      badge.appendChild(el("div", "qbc-ovr-n", String(info.ovr)));
      badge.appendChild(el("div", "qbc-ovr-l", "OVR"));
      badge.appendChild(starRow(info.stars));
      head.appendChild(badge);
    }
    head.appendChild(button("\u2261", "qbc-x", leaveSlot)); head.lastChild.title = "Saves";

    /* Bottom dock: big pixel icons, like a game's main menu. */
    var DOCK = { career: ["ball", "HOME"], inbox: ["mail", "MAIL"], player: ["helmet", "ME"], league: ["trophy", "LEAGUE"], team: ["shield", "TEAM"] };
    tabsRow.textContent = "";
    tabs.forEach(function (x) {
      var d = DOCK[x[0]] || ["ball", x[1]], on = x[0] === tab, news = /\((\d+)\)/.exec(x[1]);
      var b = button("", "qbc-tab t-" + x[0] + (on ? " on" : "") + (news ? " new" : ""), function () { if (tab !== x[0]) fresh = true; tab = x[0]; returnTab = null; render(); body.scrollTop = 0; });
      b.appendChild(icon(d[0], on ? "#0b1f66" : "#ffffff", on ? "#ffffff" : "#0b1f66", 3));
      b.appendChild(el("span", "qbc-tab-l", d[1]));
      if (news) b.appendChild(el("span", "qbc-badge", news[1]));
      b.title = x[1]; b.dataset.k = String(tabs.indexOf(x) + 1);
      tabsRow.appendChild(b);
    });
    subRow.style.display = "none";
    tabsRow.style.display = tabs.length ? "" : "none";
    box.className = "qbc-box s-" + tab;

    var keepScroll = body.scrollTop;
    body.textContent = "";
    if (notice) body.appendChild(el("p", "qbc-text bad", notice));
    var scene = el("div", "qbc-scene" + (fresh ? " enter" : "")); fresh = false;
    scene.appendChild(banner(view.title));
    /* On a wide screen the page is a dashboard: every heading starts a framed panel, and panels sit side by side. */
    function longish(b) { return (b.t === "table" && b.rows.length > 8) || ((b.t === "mail" || b.t === "people" || b.t === "cards") && b.items.length > 4) || (b.t === "list" && b.items.length > 8); }
    function buildPanels(blocks) {
      var panels = el("div", "qbc-panels"), cur = null;
      function open(title) { cur = el("section", "qbc-sec" + (title ? "" : " bare")); if (title) cur.appendChild(el("h3", "qbc-sec-h", title)); panels.appendChild(cur); return cur; }
      blocks.forEach(function (b) {
        if (b.t === "heading") { open(b.text); return; }
        if (!cur || cur.classList.contains("bare")) open(null);
        cur.appendChild(block(b));
        if (longish(b)) cur.classList.add("long");
        if (b.t === "choices" || b.t === "options" || b.t === "week") cur.classList.add("act");
      });
      return panels;
    }
    /* Pages that bundle several screens (Player, League, Team) get a side rail: pick a screen, no endless scrolling. */
    var pages = [], head0 = [];
    view.blocks.forEach(function (b) { if (b.t === "heading" && b.page) pages.push({ title: b.text, blocks: [] }); else if (pages.length) pages[pages.length - 1].blocks.push(b); else head0.push(b); });
    var panels;
    if (pages.length >= 2) {
      var sel = Math.max(0, Math.min(pages.length - 1, railPick[tab] || 0)), split = el("div", "qbc-split"), rail = el("div", "qbc-rail"), pane = el("div", "qbc-pane");
      pages.forEach(function (pg, i) {
        var rb = button(pg.title, "qbc-rail-b" + (i === sel ? " on" : ""), function () { railPick[tab] = i; fresh = true; render(); });
        rail.appendChild(rb);
      });
      pane.appendChild(buildPanels(head0.concat(pages[sel].blocks)));
      split.appendChild(rail); split.appendChild(pane);
      panels = split; scene.classList.add("fit"); body.classList.add("fit");
    } else { panels = buildPanels(view.blocks); body.classList.remove("fit"); }
    scene.appendChild(panels);
    body.appendChild(scene);
    body.scrollTop = keepScroll;

    foot.textContent = "";
    view.actions.forEach(function (a) {
      var btn = button(a.label, "qbc-btn" + (a.primary ? " primary" : ""), function () { send(a); });
      btn.disabled = !!a.disabled;
      foot.appendChild(btn);
    });
    foot.style.display = view.actions.length ? "" : "none";
  }

  function choice(item) {
    var b = button("", "qbc-choice" + (item.danger ? " danger" : ""), function () { send(item); });
    b.appendChild(el("span", "qbc-choice-label", item.label));
    if (item.desc) b.appendChild(el("span", "qbc-choice-desc", item.desc));
    b.disabled = !!item.disabled;
    b.dataset.action = item.id;
    return b;
  }

  /* Five stars, filled to the nearest half. */
  function starRow(n) {
    var row = el("span", "qbc-stars");
    for (var i = 1; i <= 5; i++) row.appendChild(el("span", "qbc-star" + (n >= i ? " full" : n >= i - 0.5 ? " half" : ""), "\u2605"));
    row.title = n + " stars";
    return row;
  }

  var BLOCKS = {
    /* career card text, a save code you can copy, and a box to paste one in */
    share: function (b) {
      var d = el("div", "qbc-share");
      if (b.note) d.appendChild(el("p", "qbc-text", b.note));
      var card = el("pre", "qbc-card", b.card); d.appendChild(card);
      var row = el("div", "qbc-row");
      var copyCard = el("button", "qbc-btn small", "Copy card");
      copyCard.onclick = function () { copyText(b.card, copyCard); };
      row.appendChild(copyCard); d.appendChild(row);
      d.appendChild(el("p", "qbc-text", "Save code: move this career to another browser or keep a backup. Mail is left out to keep it short."));
      var out = el("textarea", "qbc-area"); out.readOnly = true; out.placeholder = "Press Make save code"; d.appendChild(out);
      var r2 = el("div", "qbc-row");
      var mk = el("button", "qbc-btn small", "Make save code");
      mk.onclick = function () { try { out.value = window.QBShare.encode(state); out.focus(); out.select(); } catch (e) { out.value = "Could not make a code."; } };
      var cp = el("button", "qbc-btn small", "Copy code");
      cp.onclick = function () { if (!out.value) mk.onclick(); copyText(out.value, cp); };
      r2.appendChild(mk); r2.appendChild(cp); d.appendChild(r2);
      d.appendChild(el("p", "qbc-text", "Load a save code. This replaces the career on this screen."));
      var inp = el("textarea", "qbc-area"); inp.placeholder = "Paste a code here"; d.appendChild(inp);
      var load = el("button", "qbc-btn full", "Load code");
      load.onclick = function () { if (!inp.value.trim()) return; send({ id: "share:import", confirm: "Replace your current career with this save code?" }, inp.value); };
      d.appendChild(load);
      return d;
    },
    rating: function (b) {
      var d = el("div", "qbc-rating");
      d.appendChild(starRow(b.stars));
      d.appendChild(el("div", "qbc-rating-ovr", b.ovr + " Overall"));
      return d;
    },
    /* rows: [name, value, potential, cap, reachable now], one box per pip. */
    attrs: function (b) {
      var d = el("div", "qbc-attrs");
      b.rows.forEach(function (r) {
        var row = el("div", "qbc-attr");
        row.appendChild(el("span", "qbc-bar-label", r[0]));
        var boxes = el("span", "qbc-pips");
        var now = r[4] === undefined ? r[2] : r[4];
        for (var i = 1; i <= 10; i++) boxes.appendChild(el("span", "qbc-pip" + (i <= r[1] ? " on" : i <= now ? " pot" : i <= r[2] ? " lock" : i <= r[3] ? "" : " none")));
        row.appendChild(boxes);
        row.appendChild(el("span", "qbc-bar-value", r[1] + "/" + r[3]));
        d.appendChild(row);
      });
      if (!b.nokey) d.appendChild(el("div", "qbc-key", b.locked ? "Yellow: now. Outlined: open in college. Striped: unlocks in the NFL." : "Yellow: now. Outlined: your potential."));
      return d;
    },
    xp: function (b) {
      var d = el("div", "qbc-xp");
      d.appendChild(el("div", "qbc-xp-text", "XP Level " + b.level + "   " + b.have + "/" + b.need + (b.got > 0 ? "   +" + b.got + " XP" : "")));
      var track = el("span", "qbc-track"), fill = el("span", "qbc-fill");
      fill.style.width = Math.max(0, Math.min(100, (b.have / b.need) * 100)) + "%";
      track.appendChild(fill); d.appendChild(track);
      return d;
    },
    text: function (b) { return el("p", "qbc-text " + (b.tone || ""), b.text); },
    big: function (b) { return el("div", "qbc-big " + (b.tone || ""), b.text); },
    heading: function (b) { return el("h3", "qbc-heading", b.text); },
    list: function (b) { var u = el("ul", "qbc-list"); b.items.forEach(function (i) { u.appendChild(el("li", "", i)); }); return u; },
    kv: function (b) {
      var d = el("dl", "qbc-kv");
      b.rows.forEach(function (r) { d.appendChild(el("dt", "", r[0])); d.appendChild(el("dd", "", r[1])); });
      return d;
    },
    people: function (b) {
      var d = el("div", "qbc-people");
      b.items.forEach(function (p) {
        var card = el("div", "qbc-person" + (p.here ? " here" : "") + (p.drifting ? " drift" : ""));
        card.dataset.action = p.id;
        if (!b.solo) card.onclick = function () { send({ id: p.id }); };
        var av = el("span", "qbc-avatar", p.name.replace(/^(Coach|Your) /, "").split(" ").map(function (w) { return w[0]; }).join("").slice(0, 2).toUpperCase());
        av.style.background = p.color; card.appendChild(av);
        var mid = el("span", "qbc-pmid");
        mid.appendChild(el("span", "qbc-pname", p.name));
        mid.appendChild(el("span", "qbc-prole", p.role + " | " + p.trait));
        var track = el("span", "qbc-track"), fill = el("span", "qbc-fill" + (p.tierIdx >= 3 ? " gold" : ""));
        fill.style.width = p.bond + "%";
        [60, 85].forEach(function (m) { var tick = el("span", "qbc-tick"); tick.style.left = m + "%"; track.appendChild(tick); });
        track.appendChild(fill); mid.appendChild(track);
        mid.appendChild(el("span", "qbc-ptier", p.tier + " (" + p.bond + ")" + (p.here ? " | seen this week" : p.drifting ? " | drifting" : "")));
        mid.appendChild(el("span", "qbc-pperk" + (p.perkOn ? " on" : ""), p.perk));
        card.appendChild(mid);
        d.appendChild(card);
      });
      return d;
    },
    bars: function (b) {
      var d = el("div", "qbc-bars");
      b.rows.forEach(function (r) {
        var row = el("div", "qbc-bar " + (r[4] || ""));
        row.appendChild(el("span", "qbc-bar-label", r[0]));
        var track = el("span", "qbc-track"), fill = el("span", "qbc-fill");
        fill.style.width = Math.max(0, Math.min(100, (r[1] / r[2]) * 100)) + "%";
        track.appendChild(fill); row.appendChild(track);
        row.appendChild(el("span", "qbc-bar-value", r[1] + (r[3] ? "  " + r[3] : "")));
        d.appendChild(row);
      });
      return d;
    },
    table: function (b) {
      var wrap = el("div", "qbc-tablewrap"), t = el("table"), tr = el("tr");
      b.head.forEach(function (h) { tr.appendChild(el("th", "", h)); });
      t.appendChild(tr);
      b.rows.forEach(function (r, i) {
        var row = el("tr", i === b.hi || (b.marks && b.marks[i]) ? "hi" : "");
        r.forEach(function (c) { row.appendChild(el("td", "", c)); });
        if (b.act) { // a row that opens something
          row.className += " tap";
          row.dataset.action = b.act[i];
          row.onclick = function () { send({ id: b.act[i] }); };
        }
        t.appendChild(row);
      });
      wrap.appendChild(t);
      return wrap;
    },
    mail: function (b) {
      var d = el("div", "qbc-mail");
      b.items.forEach(function (m) {
        var card = el("div", "qbc-msg k-" + m.kind + (m.read ? "" : " unread") + (m.open ? " open" : ""));
        var top = el("div", "qbc-msg-top");
        top.appendChild(el("span", "qbc-dot", m.read ? "" : "!"));
        var mid = el("span", "qbc-msg-mid");
        mid.appendChild(el("span", "qbc-msg-subject", m.subject));
        mid.appendChild(el("span", "qbc-msg-from", m.from + (m.label ? " | " + m.label : "")));
        top.appendChild(mid);
        top.dataset.action = m.id;
        top.onclick = function () { send({ id: m.id }); };
        card.appendChild(top);
        if (m.open) {
          card.appendChild(el("p", "qbc-msg-body", m.body || "(no message)"));
          var x = button("DELETE", "qbc-btn small", function () { send({ id: m.del }); }); x.dataset.action = m.del;
          card.appendChild(x);
        }
        d.appendChild(card);
      });
      return d;
    },
    choices: function (b) { var d = el("div", "qbc-choices"); b.items.forEach(function (i) { d.appendChild(choice(i)); }); return d; },
    options: function (b) {
      var d = el("div", "qbc-row");
      b.items.forEach(function (i) { var x = button(i.label, "qbc-btn small" + (i.on ? " primary" : ""), function () { send(i); }); x.dataset.action = i.id; d.appendChild(x); });
      return d;
    },
    cards: function (b) {
      var d = el("div", "qbc-cards");
      b.items.forEach(function (c) {
        var card = el("div", "qbc-card");
        var title = el("div", "qbc-card-title", c.title);
        if (c.color) title.style.borderLeftColor = c.color;
        card.appendChild(title);
        c.lines.forEach(function (l) { card.appendChild(el("p", "", l)); });
        var x = button(c.button.label, "qbc-btn", function () { send(c.button); });
        x.dataset.action = c.button.id;
        card.appendChild(x);
        d.appendChild(card);
      });
      return d;
    },
    week: function (b) {
      var d = el("div", "qbc-week");
      b.days.forEach(function (day, i) {
        var row = el("div", "qbc-day" + (openDay === i ? " open" : "") + (day.counter ? " counter" : ""));
        var head = button("", "qbc-day-head", function () { openDay = openDay === i ? -1 : i; render(); });
        head.dataset.day = String(i);
        head.appendChild(el("span", "qbc-day-name", day.day));
        var mid = el("span", "qbc-day-mid");
        mid.appendChild(el("span", "qbc-day-pick", day.pick + (day.counter ? "  [counter]" : "")));
        mid.appendChild(el("span", "qbc-day-theme", day.theme));
        head.appendChild(mid);
        var bar = el("span", "qbc-day-energy" + (day.low ? " low" : ""));
        var fill = el("span", "qbc-day-fill"); fill.style.width = Math.max(4, day.energy) + "%";
        bar.appendChild(fill);
        head.appendChild(bar);
        row.appendChild(head);
        if (openDay === i) {
          var menu = el("div", "qbc-day-menu");
          day.options.forEach(function (o) {
            var x = button("", "qbc-day-opt" + (o.on ? " on" : ""), function () { openDay = -1; send({ id: o.id }); });
            x.dataset.action = o.id;
            x.appendChild(el("span", "qbc-choice-label", o.label));
            x.appendChild(el("span", "qbc-choice-desc", o.desc));
            menu.appendChild(x);
          });
          row.appendChild(menu);
        }
        d.appendChild(row);
      });
      d.appendChild(el("p", "qbc-day-note", "Bars show your energy after each day. You recover 30 more by kickoff: ends the week at " + b.end + "."));
      return d;
    },
    plan: function (b) {
      var d = el("div");
      var slots = el("div", "qbc-slots");
      for (var i = 0; i < b.slots; i++) {
        (function (item) {
          var s = button(item ? item.label + "  x" : "Empty", "qbc-slot" + (item ? " filled" : ""), function () { if (item) send(item); });
          if (item) s.dataset.action = item.id;
          slots.appendChild(s);
        })(b.chosen[i]);
      }
      d.appendChild(slots);
      var opts = el("div", "qbc-choices grid");
      b.options.forEach(function (o) { opts.appendChild(choice(o)); });
      d.appendChild(opts);
      return d;
    },
    create: function (b) {
      var d = el("div");
      d.appendChild(el("p", "qbc-text", "Create your quarterback. You'll commit to a college, keep your grades up, fight for the starting job, get drafted and play out an NFL career."));
      var names = el("div", "qbc-row");
      [["first", "First name"], ["last", "Last name"]].forEach(function (f) {
        var input = el("input", "qbc-input");
        input.type = "text"; input.maxLength = 12; input.placeholder = f[1]; input.value = draft[f[0]];
        input.setAttribute("aria-label", f[1]);
        input.autocomplete = "off"; input.spellcheck = false;
        input.oninput = function () { draft[f[0]] = input.value; };
        names.appendChild(input);
      });
      d.appendChild(names);
      /* story mode: a switch, right under the name */
      var sm = button("", "qbc-switch" + (draft.story ? " on" : ""), function () { draft.story = !draft.story; render(); });
      var knob = el("span", "qbc-knob", draft.story ? "ON" : "OFF");
      var stx = el("span", "qbc-switch-t"); stx.appendChild(el("span", "qbc-switch-h", "STORY MODE")); stx.appendChild(el("span", "qbc-choice-desc", "Story scenes with your friend, coaches and rival from high school to retirement. Can't be changed after you start."));
      sm.appendChild(stx); sm.appendChild(knob); sm.dataset.pick = "story:" + (draft.story ? 1 : 0);
      d.appendChild(sm);
      function picker(title, items, key, idOf, label) {
        d.appendChild(el("h3", "qbc-heading", title));
        var grid = el("div", "qbc-choices grid");
        items.forEach(function (it) {
          var x = button("", "qbc-choice" + (draft[key] === idOf(it) ? " on" : ""), function () { draft[key] = idOf(it); render(); });
          x.appendChild(el("span", "qbc-choice-label", label(it)));
          x.appendChild(el("span", "qbc-choice-desc", it.desc));
          x.dataset.pick = key + ":" + idOf(it);
          grid.appendChild(x);
        });
        d.appendChild(grid);
      }
      picker("Play style", b.archetypes, "arch", function (a) { return a.id; }, function (a) { return a.name; });
      picker("Recruit rating (lower = harder)", b.recruits, "stars", function (r) { return r.stars; }, function (r) { return r.name; });
      /* hometown: a real high school, or a random one */
      d.appendChild(el("h3", "qbc-heading", "Your high school (your senior year starts now)"));
      function select(label, options, value, onchange) {
        var sel = el("select", "qbc-input");
        sel.setAttribute("aria-label", label);
        options.forEach(function (o) { var op = el("option", "", o[1]); op.value = o[0]; if (o[0] === value) op.selected = true; sel.appendChild(op); });
        sel.onchange = function () { onchange(sel.value); render(); };
        return sel;
      }
      var st = (b.hs || []).filter(function (x) { return x.st === draft.state; })[0];
      var rg = st && st.regions.filter(function (r) { return r.name === draft.region; })[0];
      var row = el("div", "qbc-col");
      row.appendChild(select("State", [["", "Random state"]].concat((b.hs || []).map(function (x) { return [x.st, x.name]; })), draft.state,
        function (v) { draft.state = v; draft.region = ""; draft.school = ""; }));
      if (st) row.appendChild(select("District", [["", "Random district"]].concat(st.regions.map(function (r) { return [r.name, r.name]; })), draft.region,
        function (v) { draft.region = v; draft.school = ""; }));
      if (rg) row.appendChild(select("School", [["", "Random school"]].concat(rg.ids.map(function (id, i) { return [id, rg.schools[i]]; })), draft.school,
        function (v) { draft.school = v; }));
      d.appendChild(row);
      d.appendChild(el("p", "qbc-text", "Your star rating decides who is calling. A 5 star starts with a pile of Division I offers. A 1 star starts with none and has to earn one."));
      var go = button("Start career", "qbc-btn primary full", function () { send({ id: "create" }, draft); });
      go.dataset.action = "create";
      d.appendChild(go);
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

  window.QBCareer = { open: open, close: close, getState: function () { return state; }, perform: perform };
})();

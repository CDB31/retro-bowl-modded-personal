/* QB Career: overlay screens. Renders whatever QBEngine.view() describes. */
(function () {
  "use strict";

  var SAVE_KEY = "jaxqb_career_v1";
  var REOPEN_KEY = "jaxqb_reopen";
  var E = window.QBEngine, M = window.QBMatch;
  var state = load();
  var tab = "career";
  var draft = { first: "", last: "", arch: "pocket", stars: 3 };
  var isOpen = false;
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

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (s && s.v === 1 && s.phase) return s;
    } catch (e) {}
    return E.newState();
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); }
    catch (e) { notice = "Could not save: browser storage is full."; }
  }

  /* ---------- shell ---------- */
  var openBtn = button("QB CAREER", "", function () { open(); });
  openBtn.id = "qbc-open";
  var root = el("div"); root.id = "qbc";
  var box = el("div", "qbc-box");
  var head = el("div", "qbc-head"), tabsRow = el("div", "qbc-tabs"), body = el("div", "qbc-body"), foot = el("div", "qbc-foot");
  var confirmBox = el("div", "qbc-confirm");
  [head, tabsRow, body, foot, confirmBox].forEach(function (n) { box.appendChild(n); });
  root.appendChild(box);
  document.body.appendChild(openBtn);
  document.body.appendChild(root);

  /* Keep clicks and typing away from the game underneath. */
  ["keydown", "keyup", "keypress", "mousedown", "mouseup", "click", "pointerdown", "pointerup", "touchstart", "touchmove", "touchend", "wheel"].forEach(function (type) {
    root.addEventListener(type, function (e) { e.stopPropagation(); }, { passive: true });
    openBtn.addEventListener(type, function (e) { e.stopPropagation(); }, { passive: true });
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
  function send(item, payload) {
    if (item.confirm) return ask(item.confirm, function () { perform(item.id, payload); });
    perform(item.id, payload);
  }
  function perform(id, payload) {
    notice = "";
    if ((id === "play" || id === "scrim:play") && M.problem()) { notice = M.problem(); return render(); }
    var snapshot = JSON.stringify(state);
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
    if (String(id).indexOf("lg:") !== 0) tab = "career"; // browsing the league stays on its tab
    render();
    body.scrollTop = 0;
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
  function render() {
    var info = E.headerInfo(state);
    var tabs = E.tabs(state);
    if (!tabs.some(function (t) { return t[0] === tab; })) tab = "career";
    var view = E.view(state, tab);

    head.textContent = "";
    var who = el("div", "qbc-who");
    who.appendChild(el("div", "qbc-name", info.name));
    if (info.info) who.appendChild(el("div", "qbc-info", info.info));
    head.appendChild(who);
    if (info.ovr) {
      var badge = el("div", "qbc-ovr");
      badge.appendChild(el("div", "", info.ovr + " OVR"));
      badge.appendChild(starRow(info.stars));
      head.appendChild(badge);
    }
    if (state.phase !== "create") head.appendChild(button("NEW", "qbc-x wide", function () {
      ask("Delete this career and start a new one?", function () { state = E.newState(); persist(); tab = "career"; notice = ""; render(); });
    }));
    head.appendChild(button("X", "qbc-x", close));

    tabsRow.textContent = "";
    tabs.forEach(function (t) {
      tabsRow.appendChild(button(t[1], "qbc-tab" + (t[0] === tab ? " on" : ""), function () { tab = t[0]; render(); body.scrollTop = 0; }));
    });
    tabsRow.style.display = tabs.length ? "" : "none";

    var keepScroll = body.scrollTop;
    body.textContent = "";
    if (notice) body.appendChild(el("p", "qbc-text bad", notice));
    body.appendChild(el("h2", "qbc-title", view.title));
    view.blocks.forEach(function (b) { body.appendChild(block(b)); });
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
        var row = el("tr", i === b.hi ? "hi" : "");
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
      var go = button("Start career", "qbc-btn primary full", function () { send({ id: "create" }, draft); });
      go.dataset.action = "create";
      d.appendChild(go);
      return d;
    }
  };
  function block(b) { return (BLOCKS[b.t] || BLOCKS.text)(b); }

  /* ---------- after a career game the page reloads; come straight back ---------- */
  var reopen = null;
  try { reopen = sessionStorage.getItem(REOPEN_KEY); sessionStorage.removeItem(REOPEN_KEY); } catch (e) {}
  if (state.pending) { E.act(state, "matchAbort"); persist(); if (reopen === null) reopen = "That game wasn't finished, so nothing was recorded."; }
  if (reopen !== null) {
    notice = reopen.trim();
    /* keep the coaching home screen out of sight while the engine boots */
    var blank = el("div", "", "LOADING CAREER..."); blank.id = "qbc-wait";
    document.body.appendChild(blank);
    var tries = 0;
    var wait = setInterval(function () {
      /* wait for the engine to finish booting so pausing it doesn't stall loading */
      if (!M.problem() || ++tries > 100) { clearInterval(wait); setTimeout(function () { open(); blank.remove(); }, 600); }
    }, 150);
  }

  window.QBCareer = { open: open, close: close, getState: function () { return state; } };
})();

/* QB Career: life off the field. Teammate and coach chemistry, endorsements, businesses,
   captaincy. Pure rules, no DOM. The engine passes its own helpers in through bind(),
   and everything lives in the lazily created s.life, so older saves load unchanged. */
(function (root) {
  "use strict";

  var H = null; // engine helpers: clamp, ri, chance, pick, applyFx, money, isCollege, addXP
  function bind(h) { H = h; }

  var SLOTS = 2;
  var CHEM = [["ol", "Offensive line"], ["wr", "Receivers"], ["coach", "Coaches"], ["team", "Locker room"]];
  var CHEM_NAME = { ol: "Offensive line", wr: "Receivers", coach: "Coaches", team: "Locker room" };

  /* Costs are in thousands. NFL money is about eight times college NIL money. */
  function scale(s) { return H.isCollege(s) ? 1 : 8; }

  var ACTIVITIES = {
    dinner: { name: "Team dinner", desc: "Buy the room dinner. Locker room +7, line +4.", cost: 3, chem: { team: 7, ol: 4 }, fx: { energy: -4 } },
    film: { name: "Film with receivers", desc: "Extra reps with the receivers. Receivers +8.", chem: { wr: 8 }, fx: { energy: -6 } },
    linemen: { name: "Linemen BBQ", desc: "Cook for the big guys. Line +9.", cost: 2, chem: { ol: 9 }, fx: { energy: -5 } },
    coach: { name: "Office hours with coaches", desc: "Talk game plan. Coaches +8, coach trust +2.", chem: { coach: 8 }, fx: { trust: 2, energy: -4 } },
    charity: { name: "Community event", desc: "Hospital visit and autographs. Fans +2, character +3.", fx: { pop: 2, char: 3, energy: -5 }, chem: { team: 2 } },
    social: { name: "Build your brand", desc: "Content and appearances. Fans +4. Brands notice.", fx: { pop: 4, energy: -4 }, brand: 1 },
    rest: { name: "Family and rest", desc: "Switch off for a night. Energy +16.", fx: { energy: 16 } },
    party: { name: "Go out with the guys", desc: "Fans +5, locker room +5. Might make the news.", fx: { pop: 5, energy: -8 }, chem: { team: 5 }, risk: 0.22 }
  };
  var ORDER = ["dinner", "film", "linemen", "coach", "charity", "social", "rest", "party"];

  /* Things you can buy once. */
  var VENTURES = {
    guru: { name: "Private QB guru", desc: "A personal trainer. Skill XP +10%.", cost: 20 },
    nutri: { name: "Nutritionist and recovery", desc: "Fewer injuries (-12%) and +3 energy a week.", cost: 15 },
    software: { name: "Film software", desc: "Your reads get faster. Grades +1 a game, XP +5%.", cost: 10 },
    business: { name: "Local business", desc: "A restaurant with your name on it. Pays every week.", cost: 30 },
    foundation: { name: "Your foundation", desc: "Slowly builds character and legacy.", cost: 25 }
  };
  var V_ORDER = ["guru", "nutri", "software", "business", "foundation"];

  var BRANDS = [
    ["Gridiron Gear", 1, 0], ["Blitz Energy", 2, 0], ["Turf Sneakers", 3, 35], ["Pocket Pizza", 2, 0],
    ["Zeta Motors", 5, 55], ["Summit Watches", 6, 65], ["BigScreen TV", 4, 45], ["Rally Mobile", 3, 25],
    ["Arc Headphones", 4, 40], ["Prime Bank", 7, 70]
  ];

  function ensure(s) {
    if (!s.life) {
      s.life = { used: 0, chem: { ol: 50, wr: 50, coach: 50, team: 50 }, deals: [], offers: [], owned: {}, captain: 0, brand: 0, log: [], earned: 0, lastRun: -1 };
    }
    return s.life;
  }
  function note(s, text) { var l = ensure(s); l.log.unshift(text); if (l.log.length > 6) l.log.pop(); }
  function chem(s, k, d) { var l = ensure(s); l.chem[k] = H.clamp(l.chem[k] + d, 0, 100); }
  function chemFx(s, k, d) { chem(s, k, d); }
  function bumpChem(s, map) { Object.keys(map || {}).forEach(function (k) { chem(s, k, map[k]); }); }
  function capName(s) { return H.isCollege(s) ? "Team captain" : "Team captain"; }

  /* ---------- how it feeds the game ---------- */
  function mods(s) {
    var l = ensure(s), c = l.chem;
    var off = (c.ol - 50) / 16 + (c.wr - 50) / 16 + (c.team - 50) / 30 + (l.captain ? 1 : 0);
    var low = Math.max(0, 50 - c.ol) / 250;
    return {
      off: Math.round(H.clamp(off, -4, 5)),
      xp: 1 + (l.owned.guru ? 0.1 : 0) + (l.owned.software ? 0.05 : 0) + Math.max(0, c.coach - 50) / 400,
      inj: H.clamp(1 - (l.owned.nutri ? 0.12 : 0) + low, 0.8, 1.2),
      grade: Math.round(H.clamp((c.wr - 50) / 30 + (l.owned.software ? 1 : 0), -2, 3)),
      trust: (c.coach - 50) / 100
    };
  }
  function legacy(s) {
    var l = ensure(s), v = 0;
    if (l.owned.foundation) v += 8;
    if (l.owned.business) v += 3;
    v += l.captain * 4;
    return v;
  }

  /* ---------- weekly tick ---------- */
  function weekly(s) {
    var l = ensure(s), k = scale(s);
    l.used = 0;
    CHEM.forEach(function (c) { // chemistry needs upkeep and fades toward neutral
      var v = l.chem[c[0]];
      l.chem[c[0]] = v > 50 ? Math.max(50, v - 1) : v < 50 ? Math.min(50, v + 1) : v;
    });
    var pay = 0;
    l.deals = l.deals.filter(function (d) {
      if (s.flags.scandal && d.minChar > s.char) { note(s, d.brand + " dropped you after the headlines."); return false; }
      pay += d.pay; d.weeks--;
      if (d.weeks <= 0) { note(s, d.brand + " deal ended."); return false; }
      return true;
    });
    if (l.owned.business) pay += 2 * k + Math.round(s.pop / 25) * k * 0.4;
    pay = Math.round(pay);
    if (pay > 0) { s.money += pay; l.earned += pay; }
    if (l.owned.nutri) s.energy = H.clamp(s.energy + 3, 0, 100);
    if (l.owned.foundation) { s.char = H.clamp(s.char + 0.5, 0, 100); }
    l.offers = l.offers.filter(function (o) { o.weeks--; return o.weeks > 0; });
    if (l.offers.length < 2 && l.deals.length < dealLimit(s) && s.pop >= 20 && H.chance(s, 0.12 + s.pop / 400 + l.brand * 0.04)) offerDeal(s);
    l.brand = Math.max(0, l.brand - 0.25);
  }
  function dealLimit(s) { return 2 + (s.pop >= 70 ? 1 : 0); }
  function offerDeal(s) {
    var l = ensure(s), k = scale(s);
    var pool = BRANDS.filter(function (b) {
      return b[1] * 6 <= s.pop + 20 && s.char >= b[2] &&
        !l.deals.some(function (d) { return d.brand === b[0]; }) && !l.offers.some(function (o) { return o.brand === b[0]; });
    });
    if (!pool.length) return;
    var b = H.pick(s, pool);
    var pay = Math.round(b[1] * k * (0.7 + s.pop / 100) * (H.isCollege(s) ? 0.7 : 1.4));
    l.offers.push({ brand: b[0], pay: Math.max(1, pay), weeks: H.ri(s, 6, 12), term: H.ri(s, 8, 16), minChar: b[2] });
    note(s, b[0] + " wants to sign you.");
  }

  /* ---------- actions ---------- */
  function canAct(s) { return ["week", "gameday", "camp", "offseason", "nflOffseason"].indexOf(s.phase) >= 0 && !s.queue.length; }

  function act(s, id, rest) {
    var l = ensure(s);
    if (!canAct(s)) return;
    if (id === "do") {
      var a = ACTIVITIES[rest[0]];
      if (!a || l.used >= SLOTS) return;
      var cost = (a.cost || 0) * scale(s);
      if (cost > s.money) return;
      l.used++;
      if (cost) s.money -= cost;
      bumpChem(s, a.chem);
      H.applyFx(s, a.fx || {});
      if (a.brand) l.brand += a.brand;
      if (a.risk && H.chance(s, a.risk * (s.char < 40 ? 1.5 : 1))) {
        H.applyFx(s, { char: -8, pop: -3 });
        chem(s, "coach", -6);
        note(s, "A night out ended up online. Coaches are not happy.");
        s.queue.push({ k: "msg", title: "Caught on Camera", blocks: [{ t: "text", text: "Someone posted video from the night out. Fans are talking and the coaches are not thrilled." }] });
      } else note(s, a.name + ".");
    } else if (id === "deal") {
      var o = l.offers[Number(rest[0])];
      if (!o || l.deals.length >= dealLimit(s)) return;
      l.offers.splice(Number(rest[0]), 1);
      l.deals.push({ brand: o.brand, pay: o.pay, weeks: o.term, minChar: o.minChar });
      note(s, "Signed with " + o.brand + ".");
    } else if (id === "pass") {
      l.offers.splice(Number(rest[0]), 1);
    } else if (id === "buy") {
      var v = VENTURES[rest[0]], c = v && v.cost * scale(s) * (v === VENTURES.business ? 1 : 1);
      if (!v || l.owned[rest[0]] || c > s.money) return;
      s.money -= c; l.owned[rest[0]] = true;
      note(s, "Started: " + v.name + ".");
    } else if (id === "captain") {
      if (!canRunCaptain(s)) return;
      l.lastRun = s.calYear || 0; l.used++;
      var score = l.chem.team + l.chem.coach * 0.4 + (s.starter ? 12 : -10) + (s.char - 50) * 0.3 + H.ri(s, -12, 12);
      if (score >= 88) {
        l.captain++; chem(s, "team", 6);
        note(s, "Voted team captain.");
        s.queue.push({ k: "msg", title: "Captain", blocks: [{ t: "text", text: "Your teammates voted you captain. The locker room follows you now." }] });
      } else { chem(s, "team", -2); note(s, "Lost the captain vote."); }
    }
  }
  function canRunCaptain(s) {
    var l = ensure(s);
    var yearOk = H.isCollege(s) ? s.year >= 2 : s.age >= 23;
    return !!(canAct(s) && s.starter && yearOk && l.used < SLOTS && l.lastRun !== (s.calYear || 0) && l.chem.team >= 60 && l.chem.coach >= 50 && !s.flags.scandal);
  }

  /* Fast forward: spend the slots where chemistry is lowest. */
  function auto(s) {
    var l = ensure(s);
    if (!canAct(s)) return;
    while (l.used < SLOTS) {
      var pick = "film", low = 999;
      [["film", "wr"], ["linemen", "ol"], ["coach", "coach"], ["dinner", "team"]].forEach(function (p) { if (l.chem[p[1]] < low) { low = l.chem[p[1]]; pick = p[0]; } });
      if (s.energy < 40) pick = "rest";
      if (ACTIVITIES[pick].cost && ACTIVITIES[pick].cost * scale(s) > s.money * 0.2) pick = s.energy < 70 ? "rest" : "film";
      act(s, "do", [pick]);
    }
    l.offers.forEach(function (o, i) { }); // offers stay on the table; the player decides
  }

  /* After each game: winning together builds the room. */
  function gameResult(s, won, started) {
    var l = ensure(s);
    chem(s, "team", won ? 1.5 : -1);
    if (started) { chem(s, "ol", won ? 0.8 : -0.5); chem(s, "wr", won ? 0.8 : -0.5); }
  }

  /* ---------- screen ---------- */
  function view(s, btn) {
    var l = ensure(s), b = [], k = scale(s), m = mods(s);
    var open = canAct(s);
    b.push({ t: "text", text: "Football is only part of it. Build chemistry, take sponsors, and put your money to work. Each week you get " + SLOTS + " life actions." });
    b.push({ t: "bars", rows: CHEM.map(function (c) { var v = Math.round(l.chem[c[0]]); return [c[1], v, 100, "", v >= 70 ? "good" : v < 35 ? "bad" : ""]; }) });
    var bits = [];
    if (m.off) bits.push("offense " + (m.off > 0 ? "+" : "") + m.off);
    if (m.grade) bits.push("game grade " + (m.grade > 0 ? "+" : "") + m.grade);
    if (l.captain) bits.push("team captain");
    b.push({ t: "kv", rows: [["Life actions left", String(Math.max(0, SLOTS - l.used))], ["Effect on the field", bits.join(", ") || "None yet"], ["Brand deals", l.deals.length + " of " + dealLimit(s)], ["Brand money earned", H.money(l.earned)], ["Your money", H.money(s.money)]] });

    b.push({ t: "heading", text: "This week" });
    b.push({ t: "choices", items: ORDER.map(function (id) {
      var a = ACTIVITIES[id], cost = (a.cost || 0) * k;
      return btn("life:do:" + id, a.name, { desc: a.desc + (cost ? " (" + H.money(cost) + ")" : ""), disabled: !open || l.used >= SLOTS || cost > s.money, danger: id === "party" });
    }) });
    if (canRunCaptain(s)) b.push({ t: "choices", items: [btn("life:captain", "Run for team captain", { desc: "Uses a life action. Needs a tight locker room." })] });

    if (l.offers.length) {
      b.push({ t: "heading", text: "Sponsor offers" });
      var items = [];
      l.offers.forEach(function (o, i) {
        items.push(btn("life:deal:" + i, "Sign with " + o.brand, { desc: H.money(o.pay) + " a week for " + o.term + " weeks", disabled: l.deals.length >= dealLimit(s) }));
        items.push(btn("life:pass:" + i, "Pass on " + o.brand, {}));
      });
      b.push({ t: "choices", items: items });
    }
    if (l.deals.length) b.push({ t: "table", head: ["Sponsor", "Pays", "Weeks left"], rows: l.deals.map(function (d) { return [d.brand, H.money(d.pay) + "/wk", String(d.weeks)]; }) });

    b.push({ t: "heading", text: "Invest your money" });
    b.push({ t: "choices", items: V_ORDER.map(function (id) {
      var v = VENTURES[id], c = v.cost * k;
      if (l.owned[id]) return btn("life:none:" + id, v.name + " (owned)", { desc: v.desc, disabled: true });
      return btn("life:buy:" + id, v.name, { desc: v.desc + " (" + H.money(c) + ")", disabled: !open || c > s.money });
    }) });
    if (l.log.length) { b.push({ t: "heading", text: "Lately" }); b.push({ t: "list", items: l.log }); }
    return { title: "Life", blocks: b, actions: [] };
  }

  var QBLife = { bind: bind, ensure: ensure, mods: mods, legacy: legacy, chemFx: chemFx, weekly: weekly, act: act, auto: auto, view: view, gameResult: gameResult, ACTIVITIES: ACTIVITIES, VENTURES: VENTURES, SLOTS: SLOTS, CHEM_NAME: CHEM_NAME };
  root.QBLife = QBLife;
  if (typeof module !== "undefined" && module.exports) module.exports = QBLife;
})(typeof window !== "undefined" ? window : globalThis);

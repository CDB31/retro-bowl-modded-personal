/* QB Career: life off the field. Name, image and likeness deals in college, an agent and contract
   talks heading into the pros, and media interviews. All of it builds (or wrecks) your reputation, and
   reputation feeds recruiting buzz, draft stock and what teams pay. Pure rules, no DOM; lives in s.biz.
   Decisions arrive as queue items { k: "off", kind } that the engine hands back to view() and act(). */
(function (root) {
  "use strict";
  var X = root.QBX || (typeof require === "function" ? require("./xt.js") : null);

  var BRANDS = [
    { n: "Hometown Auto Group", kind: "local", pay: 0.8, desc: "A local dealership wants you on billboards." },
    { n: "Big Joe's Barbecue", kind: "local", pay: 0.7, desc: "A beloved rib joint wants you on the menu." },
    { n: "Riverside Credit Union", kind: "local", pay: 0.9, desc: "A credit union wants a face for its student accounts." },
    { n: "Pine Valley Mattress", kind: "local", pay: 0.8, desc: "A mattress chain wants a sleepy-eyed commercial." },
    { n: "Sprint Cola", kind: "national", pay: 1.5, desc: "A national soda brand wants a tailgate spot." },
    { n: "Ridgeline Trucks", kind: "national", pay: 1.7, desc: "A truck maker wants you in a fall campaign." },
    { n: "Apex Cleats", kind: "national", pay: 1.6, desc: "A shoe company wants a signature colorway." },
    { n: "Summit Sports Drink", kind: "national", pay: 1.4, desc: "A sports drink wants you on shelves and on screen." },
    { n: "QuickCash Loans", kind: "sketchy", pay: 2.0, desc: "A payday lender is offering a lot of money for a few ads." },
    { n: "MegaBet Fantasy", kind: "sketchy", pay: 2.2, desc: "A betting site wants you as its college face." },
    { n: "Wonder Slim Tea", kind: "sketchy", pay: 1.6, desc: "A \"detox tea\" brand wants endorsements and a lot of posts." }
  ];
  var AGENTS = [
    { id: "bulldog", name: "Marty Kessler", style: "Big-name agent", fee: 5, net: 3, neg: 3, desc: "Takes 5% of everything, but every GM takes his call." },
    { id: "steady", name: "Dana Whitfield", style: "Established agent", fee: 4, net: 2, neg: 2, desc: "4% fee. Solid contacts, fair negotiator." },
    { id: "friend", name: "Cole Ramirez", style: "Family friend", fee: 3, net: 1, neg: 1, desc: "3% fee. Trusted, but small network." },
    { id: "none", name: "No agent", style: "Go it alone", fee: 0, net: 0, neg: 0, desc: "No fee. You negotiate and sell yourself." }
  ];
  var SCENES = [
    { q: "A reporter asks about your last game: \"Take us through the big play.\"", a: [
      ["Credit the offensive line", { rep: 2, trust: 2, pop: 0 }], ["\"I saw it before the snap\"", { rep: 1, pop: 2, trust: -1 }], ["Keep it short and move on", { rep: 0, trust: 1 }]] },
    { q: "A podcast host asks if you are the best quarterback in the conference.", a: [
      ["\"I let the film talk\"", { rep: 2, trust: 1 }], ["\"Yes. Next question.\"", { rep: -1, pop: 3, trust: -2 }], ["Name three other QBs you respect", { rep: 3, pop: 0 }]] },
    { q: "A rival's fans are flooding your mentions after the last meeting.", a: [
      ["Post a classy message", { rep: 3, pop: 1 }], ["Clap back with a joke", { rep: 0, pop: 3 }], ["Log off for a week", { rep: 1, char: 1 }]] },
    { q: "A writer asks about the rumors that you will leave early for the draft.", a: [
      ["\"I'm focused on this team\"", { rep: 2, trust: 3 }], ["\"I'll weigh every option\"", { rep: 0, pop: 1, trust: -2 }], ["\"No comment\"", { rep: -1 }]] },
    { q: "A sideline reporter catches you after a loss: \"What went wrong?\"", a: [
      ["Own your mistakes", { rep: 3, trust: 2, char: 1 }], ["Blame the play-calling", { rep: -3, trust: -5, pop: 1 }], ["Credit the other team", { rep: 1, trust: 1 }]] },
    { q: "A feature writer wants to spend a day with you for a profile.", a: [
      ["Show off the weight room and film room", { rep: 2, trust: 1, char: 1 }], ["Show off the cars and the clothes", { rep: -1, pop: 4 }], ["Politely decline", { rep: 0 }]] }
  ];

  function ensure(s) {
    if (!s.biz) s.biz = { rep: 50, nil: [], nilTotal: 0, agent: null, media: 0, lastMedia: -9, nilWeek: -9 };
    return s.biz;
  }
  function rep(s) { return ensure(s).rep; }
  function addRep(s, n) { var b = ensure(s); b.rep = X.clamp(b.rep + n, 0, 100); }
  function label(s) { var r = rep(s); return r >= 80 ? "Beloved" : r >= 62 ? "Respected" : r >= 38 ? "Neutral" : r >= 22 ? "Controversial" : "Villain"; }
  /* After each game you played. */
  function repGame(s, grade, won, big) {
    addRep(s, (grade >= 85 ? 1.5 : grade >= 72 ? 0.5 : grade < 50 ? -1.2 : 0) + (won ? 0.15 : -0.1) + (big && won ? 0.8 : 0));
  }

  /* ---------- NIL (college) ---------- */
  /* A deal offer, now and then. info: { prestige 1-5, tier "d1"|"d2"|"juco", week, game } */
  function nilOffer(s, info) {
    var b = ensure(s);
    if (b.nilWeek === (s.calYear * 30 + info.week)) return null;
    var active = b.nil.filter(function (d) { return d.year === s.calYear; }).length;
    if (active >= 3) return null;
    var tier = { d1: 1, d2: 0.45, juco: 0.25 }[info.tier] || 1;
    var p = X.clamp(0.1 + (s.pop - 45) * 0.006 + (b.rep - 50) * 0.003 + (info.prestige - 3) * 0.03, 0.03, 0.5) * (info.tier === "juco" ? 0.6 : 1);
    if (!X.chance(s, p)) return null;
    b.nilWeek = s.calYear * 30 + info.week;
    var pool = BRANDS.filter(function (x) { return x.kind !== "sketchy" || X.chance(s, 0.35); });
    var br = X.pick(s, pool);
    var pay = Math.round((18 + s.pop * 1.3 + (b.rep - 50) * 0.7 + info.prestige * 7) * br.pay * tier * (0.85 + X.rnd(s) * 0.3));
    return { k: "off", kind: "nil", brand: br.n, bk: br.kind, desc: br.desc, pay: Math.max(5, pay) };
  }
  function nilView(s, q, btn) {
    var risky = q.bk === "sketchy";
    return { title: "Endorsement Offer", blocks: [
      { t: "big", text: q.brand },
      { t: "text", text: q.desc },
      { t: "kv", rows: [["Offer", X.money(q.pay)], ["Type", q.bk === "local" ? "Local business" : q.bk === "national" ? "National brand" : "Questionable brand"], ["Your reputation", label(s)]] },
      risky ? { t: "text", text: "Fans and the school may not love this brand.", tone: "bad" } : { t: "text", text: "Ads take a little time and energy but build your name." },
      { t: "choices", items: [
        btn("off:sign", "Sign the deal", { desc: X.money(q.pay) + " now, " + (risky ? "reputation risk" : "reputation up") + ", a little energy", danger: risky }),
        btn("off:haggle", "Negotiate for more", { desc: "They may pay more, take it or leave it, or walk away" }),
        btn("off:pass", "Pass", { desc: "No money, no risk" })] }], actions: [] };
  }
  function signNil(s, q, mult) {
    var b = ensure(s), pay = Math.round(q.pay * (mult || 1));
    s.money += pay; b.nilTotal += pay; b.nil.push({ year: s.calYear, brand: q.brand, pay: pay, kind: q.bk });
    s.energy = X.clamp(s.energy - 6, 0, 100);
    var text = "You signed with " + q.brand + " for " + X.money(pay) + ".";
    if (q.bk === "sketchy") {
      addRep(s, -5); s.pop = X.clamp(s.pop + 2, 0, 100);
      if (X.chance(s, 0.15)) { s.flags.scandal = true; text += " The deal blew up in the press. People are talking about your judgment."; addRep(s, -6); }
    } else addRep(s, q.bk === "national" ? 3 : 2);
    return { title: "Deal Signed", text: text };
  }

  /* ---------- the agent ---------- */
  function agentItem(s) { var b = ensure(s); b.agentAsked = true; return { k: "off", kind: "agent" }; }
  function agentView(s, q, btn) {
    return { title: "Choose an Agent", blocks: [
      { t: "text", text: "Agents take a cut of your contracts, but they can open doors with every team and push for more money." },
      { t: "kv", rows: [["Reputation", label(s)]] },
      { t: "choices", items: AGENTS.map(function (a) { return btn("off:agent:" + a.id, a.name + " (" + a.style + ")", { desc: a.desc }); }) }], actions: [] };
  }
  function signAgent(s, id) {
    var a = AGENTS.filter(function (x) { return x.id === id; })[0] || AGENTS[3], b = ensure(s);
    b.agent = { id: a.id, name: a.name, fee: a.fee, net: a.net, neg: a.neg };
    s.flags.stockAdj = (s.flags.stockAdj || 0) + a.net * 0.35;
    return { title: a.id === "none" ? "No Agent" : "Signed with " + a.name, text: a.id === "none" ? "You will handle everything yourself." : a.name + " will handle your contracts for " + a.fee + "% and works the phones with the teams." + (a.net ? " Scouts hear your name a bit more." : "") };
  }
  /* Money after the agent's cut. */
  function income(s, k) { var b = ensure(s); return Math.round(k * (1 - (b.agent ? b.agent.fee : 0) / 100)); }
  function agentFee(s) { var b = ensure(s); return b.agent ? b.agent.fee : 0; }
  /* How contract talks go. */
  function negotiation(s) {
    var b = ensure(s), neg = b.agent ? b.agent.neg : 0;
    return { odds: neg * 0.045 + (b.rep - 50) * 0.0015 - (b.agent ? 0 : 0.04), raise: 1.1 + neg * 0.015 };
  }

  /* ---------- media ---------- */
  function mediaItem(s, ctx) {
    var b = ensure(s), t = (s.calYear || 0) * 40 + (s.week || 0);
    if (t - b.lastMedia < 3) return null;
    var p = ctx.big ? 0.45 : ctx.hot ? 0.25 : ctx.cold ? 0.2 : 0.06;
    if (!X.chance(s, p)) return null;
    b.lastMedia = t;
    return { k: "off", kind: "media", i: Math.floor(X.rnd(s) * SCENES.length) };
  }
  function mediaView(s, q, btn) {
    var sc = SCENES[q.i];
    return { title: "Media Interview", blocks: [{ t: "text", text: sc.q }, { t: "choices", items: sc.a.map(function (a, i) { return btn("off:ans:" + i, a[0], { desc: fxLine(a[1]) }); }) }], actions: [] };
  }
  function fxLine(fx) {
    var n = { rep: "Image", pop: "Fans", trust: "Coach", char: "Character" }, out = [];
    Object.keys(fx).forEach(function (k) { if (fx[k]) out.push((fx[k] > 0 ? "+" : "") + fx[k] + " " + n[k]); });
    return out.join(", ") || "No change";
  }
  function apply(s, fx) {
    if (fx.rep) addRep(s, fx.rep);
    if (fx.pop) s.pop = X.clamp(s.pop + fx.pop, 0, 100);
    if (fx.trust) s.trust = X.clamp(s.trust + fx.trust, 0, 100);
    if (fx.char) s.char = X.clamp(s.char + fx.char, 0, 100);
  }
  function answer(s, q, i) {
    var sc = SCENES[q.i], a = sc.a[i] || sc.a[0];
    ensure(s).media++;
    apply(s, a[1]);
    return { title: "Interview Out", text: "You said: \"" + a[0] + "\". " + fxLine(a[1]) + "." };
  }

  /* ---------- views and actions the engine calls ---------- */
  function view(s, q, btn) {
    if (q.kind === "nil") return nilView(s, q, btn);
    if (q.kind === "agent") return agentView(s, q, btn);
    return mediaView(s, q, btn);
  }
  /* parts: the action id split on ":" ("off", "sign" ...). Returns { title, text } for a follow-up report, or null. */
  function act(s, q, parts) {
    var a = parts[1];
    if (q.kind === "nil") {
      if (a === "sign") return signNil(s, q, 1);
      if (a === "haggle") {
        var r = X.rnd(s);
        if (r < 0.5) return signNil(s, q, 1.25);
        if (r < 0.75) return signNil(s, q, 1);
        return { title: "They Walked", text: q.brand + " moved on to another player." };
      }
      return { title: "Passed", text: "You turned down " + q.brand + "." };
    }
    if (q.kind === "agent") return signAgent(s, parts[2]);
    return answer(s, q, Number(parts[2]));
  }

  function panel(s, btn) {
    var b = ensure(s), out = [];
    out.push({ t: "heading", text: "Reputation" });
    out.push({ t: "kv", rows: [["Image", label(s) + " (" + Math.round(b.rep) + ")"], ["Agent", b.agent ? b.agent.name + " (" + b.agent.fee + "% fee)" : "None"], ["Interviews given", String(b.media)], ["Endorsement income", X.money(b.nilTotal)]] });
    out.push({ t: "bars", rows: [["Image", Math.round(b.rep), 100, "", b.rep < 30 ? "bad" : ""]] });
    var deals = b.nil.slice(-6).reverse();
    if (deals.length) {
      out.push({ t: "heading", text: "Endorsements" });
      out.push({ t: "table", head: ["Year", "Brand", "Paid"], rows: deals.map(function (d) { return [String(d.year), d.brand, X.money(d.pay)]; }) });
    }
    return out;
  }
  /* What reputation does to the rest of the game. */
  function stockBonus(s) { return (ensure(s).rep - 50) * 0.05; }
  function valueBonus(s) { return (ensure(s).rep - 50) * 0.04; }
  function buzzBonus(s) { return (ensure(s).rep - 50) * 0.002; }

  var QBOffField = { ensure: ensure, rep: rep, addRep: addRep, label: label, repGame: repGame, nilOffer: nilOffer, agentItem: agentItem, mediaItem: mediaItem, view: view, act: act, panel: panel,
    income: income, agentFee: agentFee, negotiation: negotiation, stockBonus: stockBonus, valueBonus: valueBonus, buzzBonus: buzzBonus, AGENTS: AGENTS, BRANDS: BRANDS };
  root.QBOffField = QBOffField;
  if (typeof module !== "undefined" && module.exports) module.exports = QBOffField;
})(typeof window !== "undefined" ? window : globalThis);

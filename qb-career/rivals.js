/* QB Career: rivalries. Every program has one or two rivals with a long series, a trophy and bad blood.
   Rivalry week is a bigger game with trash talk in the inbox, and the series record goes in the book.
   Pure rules, no DOM; lives in s.rivals. */
(function (root) {
  "use strict";
  var X = root.QBX || (typeof require === "function" ? require("./xt.js") : null);
  var ADJ = ["Iron", "Golden", "Old", "Brass", "Crimson", "Rusty", "Silver", "Granite", "Cedar", "Copper", "Bronze", "Timber"];
  var NOUN = ["Anvil", "Boot", "Bucket", "Axe", "Lantern", "Jug", "Cannon", "Bell", "Shield", "Hammer", "Keg", "Spade"];
  var TALK = [
    "{p} says your offense \"has not seen a defense like ours\".",
    "{p} told the local paper this one is \"personal\".",
    "{p} promised to \"end the streak\" and hang the trophy in the lobby.",
    "{p} thinks your team is overrated. His words: \"We'll see on Saturday.\"",
    "{p} was spotted in your stadium parking lot with a camera and a smirk.",
    "{p} says the trophy \"belongs where it was born\"."
  ];
  var WIN_LINES = ["The whole town is celebrating.", "Bragging rights are yours for the year.", "You can hear the band from the parking lot.", "The trophy rides home on the team bus."];
  var LOSE_LINES = ["Nobody on the bus said a word.", "You will hear about this until next year.", "The trophy goes back on their shelf.", "Film study starts at dawn."];

  function ensure(s, tier, team, cands) {
    var r = s.rivals;
    if (!r || r.tier !== tier || r.team !== team) {
      var pool = (cands || []).filter(function (c) { return c && c.key !== undefined; });
      var n = tier === "hs" ? 1 : 2, chosen = pool.slice(0, 1);
      var rest = pool.slice(1).sort(function (a, b) { return X.hash(team + a.key) - X.hash(team + b.key); });
      while (chosen.length < Math.min(n, pool.length) && rest.length) chosen.push(rest.shift());
      r = s.rivals = { tier: tier, team: team, list: chosen.map(function (c) { return seed(c, team); }) };
    }
    return r;
  }
  function seed(c, team) {
    var h = X.hash(team + "|" + c.key + "|series");
    var total = 24 + (h % 40), w = Math.round(total * (0.4 + ((h >>> 5) % 21) / 100)), t = h % 4;
    return { key: String(c.key), name: c.name, trophy: "The " + ADJ[h % ADJ.length] + " " + NOUN[(h >>> 4) % NOUN.length], w: w, l: Math.max(0, total - w - t), t: t,
      holder: (h >>> 9) % 2 ? "you" : "them", streak: { res: (h >>> 3) % 2 ? "W" : "L", n: 1 + (h >>> 11) % 3 }, hist: [], talked: -1 };
  }
  function find(s, key) {
    var r = s.rivals; if (!r) return null;
    key = String(key);
    for (var i = 0; i < r.list.length; i++) if (r.list[i].key === key) return r.list[i];
    return null;
  }
  /* The week before the game: the other side talks. */
  function weekStart(s, key, label, mail) {
    var e = find(s, key); if (!e || e.talked === label) return false;
    e.talked = label;
    var line = X.pick(s, TALK).replace("{p}", X.name(s));
    mail(e.name, "Rivalry week: " + e.name, line + " " + e.trophy + " is on the line. The series stands " + e.w + "-" + e.l + (e.t ? "-" + e.t : "") + ", " + (e.w >= e.l ? "you lead." : "they lead.") + (e.holder === "them" ? " They hold the trophy." : " You hold the trophy."), "game");
    return true;
  }
  function result(s, key, my, opp, year, mail) {
    var e = find(s, key); if (!e) return null;
    var won = my > opp, tie = my === opp, before = e.holder;
    if (won) e.w++; else if (tie) e.t++; else e.l++;
    var res = won ? "W" : tie ? "T" : "L";
    e.streak = e.streak.res === res ? { res: res, n: e.streak.n + 1 } : { res: res, n: 1 };
    e.hist.unshift({ y: year, my: my, opp: opp });
    if (e.hist.length > 10) e.hist.length = 10;
    if (won) e.holder = "you"; else if (!tie) e.holder = "them";
    var swing = e.holder !== before ? (won ? " You took the trophy back." : " They took the trophy.") : "";
    mail(e.name, (won ? "Rivalry win: " : tie ? "Rivalry tie: " : "Rivalry loss: ") + e.name + " " + my + "-" + opp,
      (won ? "You beat " : tie ? "You tied " : "You lost to ") + e.name + " " + my + "-" + opp + " for " + e.trophy + "." + swing + " The series is now " + e.w + "-" + e.l + (e.t ? "-" + e.t : "") + ", " + (e.streak.res === "W" ? "a " + e.streak.n + "-game win streak for you." : e.streak.res === "L" ? "a " + e.streak.n + "-game win streak for them." : "all square.") + " " + X.pick(s, won ? WIN_LINES : LOSE_LINES), "game");
    return e;
  }
  /* HS: one regular-season game against a rival school. */
  function markSchedule(s, sched) {
    var cand = sched.filter(function (g) { return g.round === undefined && !g.played; });
    if (!cand.length) return;
    var team = s.hs ? s.hs.name : "hs";
    var idx = X.hash(team + "|rival") % cand.length, g = cand[idx];
    ensure(s, "hs", team, [{ key: g.opp, name: g.opp }]);
    var e = find(s, g.opp);
    if (e) cand.forEach(function (x) { x.rival = x.opp === e.key; });
    else cand.forEach(function (x) { x.rival = false; });
  }
  function rows(s) {
    var r = s.rivals; if (!r) return [];
    return r.list.map(function (e) {
      var last = e.hist[0];
      return [e.name, e.w + "-" + e.l + (e.t ? "-" + e.t : ""), (e.streak.res === "T" ? "Tied" : e.streak.res + e.streak.n), e.trophy + (e.holder === "you" ? " (yours)" : " (theirs)"), last ? last.y + " " + last.my + "-" + last.opp : "-"];
    });
  }
  function view(s) {
    var r = s.rivals, b = [];
    if (!r || !r.list.length) return [{ t: "text", text: "Your rivals show up with your schedule." }];
    b.push({ t: "table", head: ["Rival", "Series", "Streak", "Trophy", "Last"], rows: rows(s), marks: r.list.map(function (e) { return e.holder === "you"; }) });
    b.push({ t: "text", text: "Yellow rows are rivalries where you hold the trophy. Rivalry games are bigger games: more crowd, more pressure." });
    return b;
  }
  var QBRivals = { ensure: ensure, find: find, weekStart: weekStart, result: result, markSchedule: markSchedule, rows: rows, view: view };
  root.QBRivals = QBRivals;
  if (typeof module !== "undefined" && module.exports) module.exports = QBRivals;
})(typeof window !== "undefined" ? window : globalThis);

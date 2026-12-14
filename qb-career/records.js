/* QB Career: the league record books. One book per level (high school, college, pro) with
   fictional holders. Break one and your name goes in it. Pure rules, no DOM; the book is kept in
   s.records so older saves pick it up lazily. */
(function (root) {
  "use strict";

  /* [id, scope, label, stat, value, holder, year, unit, flags] flags: inv = lower is better is NOT used; bad = a dubious record */
  var SEEDS = {
    hs: [
      ["g_yds", "game", "Passing yards", "yds", 612, "Colt Brannigan", 2009],
      ["g_td", "game", "Passing touchdowns", "td", 9, "Deshawn Riker", 2014],
      ["g_ryds", "game", "Rushing yards (QB)", "ryds", 354, "Mateo Valdez", 2017],
      ["g_int", "game", "Interceptions thrown", "int", 7, "Ty Hollis", 1998, true],
      ["s_yds", "season", "Passing yards", "yds", 5410, "Colt Brannigan", 2009],
      ["s_td", "season", "Passing touchdowns", "td", 68, "Eli Thornbury", 2012],
      ["s_pct", "season", "Completion %", "pct", 78.4, "Wes Tanaka", 2016, false, 120],
      ["s_rate", "season", "Passer rating", "rate", 171.2, "Eli Thornbury", 2012, false, 120],
      ["s_ryds", "season", "Rushing yards (QB)", "ryds", 2486, "Mateo Valdez", 2017]
    ],
    college: [
      ["g_yds", "game", "Passing yards", "yds", 734, "Cody Maddox", 2018],
      ["g_td", "game", "Passing touchdowns", "td", 8, "Jaylen Brooks", 2021],
      ["g_ryds", "game", "Rushing yards (QB)", "ryds", 297, "Marcus Dell", 2015],
      ["g_int", "game", "Interceptions thrown", "int", 7, "Rusty Pruitt", 2003, true],
      ["s_yds", "season", "Passing yards", "yds", 5833, "Cody Maddox", 2018],
      ["s_td", "season", "Passing touchdowns", "td", 62, "Jaylen Brooks", 2021],
      ["s_pct", "season", "Completion %", "pct", 76.1, "Nate Ferris", 2019, false, 200],
      ["s_rate", "season", "Passer rating", "rate", 205.8, "Nate Ferris", 2019, false, 200],
      ["s_ryds", "season", "Rushing yards (QB)", "ryds", 1621, "Marcus Dell", 2015],
      ["c_yds", "career", "Passing yards", "yds", 17240, "Cody Maddox", 2019],
      ["c_td", "career", "Passing touchdowns", "td", 158, "Jaylen Brooks", 2022],
      ["c_w", "career", "Wins as a starter", "w", 49, "Austin Pell", 2016]
    ],
    pro: [
      ["g_yds", "game", "Passing yards", "yds", 554, "Dale Whitcomb", 2011],
      ["g_td", "game", "Passing touchdowns", "td", 7, "Rex Calloway", 2013],
      ["g_ryds", "game", "Rushing yards (QB)", "ryds", 188, "Terrence Moody", 2008],
      ["g_int", "game", "Interceptions thrown", "int", 8, "Hank Dillard", 1983, true],
      ["s_yds", "season", "Passing yards", "yds", 5477, "Dale Whitcomb", 2011],
      ["s_td", "season", "Passing touchdowns", "td", 55, "Rex Calloway", 2013],
      ["s_pct", "season", "Completion %", "pct", 72.8, "Gus Lindqvist", 2020, false, 224],
      ["s_rate", "season", "Passer rating", "rate", 121.9, "Rex Calloway", 2013, false, 224],
      ["s_ryds", "season", "Rushing yards (QB)", "ryds", 1206, "Terrence Moody", 2008],
      ["c_yds", "career", "Passing yards", "yds", 81400, "Dale Whitcomb", 2019],
      ["c_td", "career", "Passing touchdowns", "td", 610, "Rex Calloway", 2021],
      ["c_w", "career", "Wins as a starter", "w", 224, "Bart Ellingson", 2015]
    ]
  };
  var LEVEL_NAME = { hs: "High School", college: "College", pro: "Pro" };
  var SCOPE_NAME = { game: "Single game", season: "Single season", career: "Career" };

  function ensure(s) {
    if (!s.records) {
      s.records = { broken: 0, tied: 0, book: {} };
      Object.keys(SEEDS).forEach(function (lv) {
        s.records.book[lv] = SEEDS[lv].map(function (r) {
          return { id: r[0], scope: r[1], label: r[2], stat: r[3], val: r[4], holder: r[5], year: r[6], bad: !!r[7], minAtt: r[8] || 0, you: false };
        });
      });
    }
    return s.records;
  }
  function levelOf(s) { return s.level === "college" ? "college" : s.level === "nfl" ? "pro" : "pro"; }
  function fmt(r, v) { return r.stat === "pct" ? v.toFixed(1) + "%" : r.stat === "rate" ? v.toFixed(1) : String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  function passer(q) { // same formula as the engine's passer rating
    if (!q.att) return 0;
    function c(x) { return Math.max(0, Math.min(2.375, x)); }
    return (c((q.cmp / q.att - 0.3) * 5) + c((q.yds / q.att - 3) * 0.25) + c((q.td / q.att) * 20) + c(2.375 - (q.int / q.att) * 25)) / 6 * 100;
  }
  function value(r, q) {
    if (r.stat === "pct") return q.att >= r.minAtt && q.att ? q.cmp / q.att * 100 : 0;
    if (r.stat === "rate") return q.att >= r.minAtt && q.att ? passer(q) : 0;
    return q[r.stat] || 0;
  }

  /* Check one set of numbers against every record of a scope. mail(from, subject, body) tells the player. */
  function check(s, level, scope, q, year, note, mail) {
    var rec = ensure(s), out = [];
    rec.book[level].forEach(function (r) {
      if (r.scope !== scope) return;
      var v = value(r, q);
      if (!(v > 0)) return;
      var eps = r.stat === "pct" || r.stat === "rate" ? 0.05 : 0;
      if (v > r.val + eps) {
        var prev = r.holder + ", " + fmt(r, r.val);
        r.val = r.stat === "pct" || r.stat === "rate" ? Math.round(v * 10) / 10 : Math.round(v);
        r.holder = s.name.first + " " + s.name.last; r.year = year; r.you = true; r.tied = false;
        rec.broken++; out.push(r);
        mail("League Office", "RECORD BROKEN: " + r.label, "You set the " + LEVEL_NAME[level] + " " + SCOPE_NAME[r.scope].toLowerCase() + " record for " + r.label.toLowerCase() + ": " + fmt(r, r.val) + (note ? " (" + note + ")" : "") + ". Old mark: " + prev + ".");
      } else if (Math.round(v) === Math.round(r.val) && !r.you && !r.tied && r.stat !== "pct" && r.stat !== "rate") {
        r.tied = true; r.holder = r.holder.replace(/ & .*$/, "") + " & " + s.name.first + " " + s.name.last; rec.tied++;
        out.push(r);
        mail("League Office", "Record tied: " + r.label, "You tied the " + LEVEL_NAME[level] + " " + SCOPE_NAME[r.scope].toLowerCase() + " record for " + r.label.toLowerCase() + " at " + fmt(r, r.val) + ".");
      }
    });
    return out;
  }

  function game(s, level, q, note, mail) { return check(s, level, "game", q, s.calYear || 0, note, mail); }
  function season(s, level, st, mail) { return check(s, level, "season", st, s.calYear || 0, "season total", mail); }
  function career(s, level, st, mail) { return check(s, level, "career", st, s.calYear || 0, "career total", mail); }

  function yours(s) {
    var rec = ensure(s), list = [];
    Object.keys(rec.book).forEach(function (lv) { rec.book[lv].forEach(function (r) { if (r.you || r.tied) list.push({ level: lv, r: r }); }); });
    return list;
  }

  /* Rows for the Records screen. */
  function rows(s, level) {
    var rec = ensure(s), out = [];
    ["game", "season", "career"].forEach(function (sc) {
      var list = rec.book[level].filter(function (r) { return r.scope === sc; });
      if (list.length) out.push({ heading: SCOPE_NAME[sc], list: list.map(function (r) { return { cells: [r.label + (r.bad ? " (dubious)" : ""), fmt(r, r.val), r.holder, String(r.year)], you: r.you || !!r.tied }; }) });
    });
    return out;
  }

  var QBRecords = { ensure: ensure, game: game, season: season, career: career, yours: yours, rows: rows, levelOf: levelOf, LEVEL_NAME: LEVEL_NAME, passer: passer, SEEDS: SEEDS };
  root.QBRecords = QBRecords;
  if (typeof module !== "undefined" && module.exports) module.exports = QBRecords;
})(typeof window !== "undefined" ? window : globalThis);

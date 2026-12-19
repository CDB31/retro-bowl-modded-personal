/* Levels of football: high school, college and the pros.

   One table says how each level plays: how fast the field is, how good the defenders are,
   how far and how often teams throw, how reliable kickers are. Another says what each
   coaching scheme (and each coach's temperament) does to the playbook and to a simulated drive.
   Pure data and a few helpers, so it runs in Node too (the career engine and tests use it). */
(function (root) {
  "use strict";

  var TIERS = {
    hs: {
      name: "High School", short: "HS",
      blurb: "Short, simple passes, lots of runs and mistakes. The kicker is a coin flip.",
      pace: 0.97,       // every player's speed
      defShift: -1.3, db: -0.3,   // opposing defenders, on the 1-15 rating scale
      audibles: 2,      // most a quarterback can have in a half
      pass: -0.22,      // share of yards that come through the air
      ypc: [5.5, 9.5],  // yards per completion
      cmp: -0.14,       // completion percentage
      run: 1.5,         // how much more the ground game is used
      lost: 1.4,        // turnovers
      fg: 0.5,          // field goals
      td: 1.0
    },
    college: {
      name: "College", short: "College",
      blurb: "The scheme decides everything: spread, air raid, option or pro style.",
      pace: 1, defShift: 0, db: 0.7, audibles: 4,
      pass: 0, ypc: [9, 14], cmp: -0.04, run: 1, lost: 1, fg: 0.9, td: 1.0
    },
    pro: {
      name: "Pro", short: "Pro",
      blurb: "The full book. Tight windows, fast defenders, and almost nobody runs the option.",
      pace: 1.035, defShift: 0.9, db: 1.2, audibles: 5,
      pass: 0.06, ypc: [10, 14.5], cmp: 0, run: 0.8, lost: 0.85, fg: 1.15, td: 0.95
    }
  };

  /* Every scheme: how it leans (pass share), how far it throws (ypc, yards) and how
     steady it is (cmp, lost). */
  var SCHEMES = {
    "Pro Style":  { pass: 0,     ypc: 0,    cmp: 0,     lost: 1,    desc: "Balanced, play action off the run" },
    "Spread":     { pass: 0.04,  ypc: 0,    cmp: 0.01,  lost: 1,    desc: "Space, tempo and read plays" },
    "Air Raid":   { pass: 0.12,  ypc: 0.5,  cmp: 0,     lost: 1.1,  desc: "Throw it every down, spread them out" },
    "Option":     { pass: -0.16, ypc: 0.5,  cmp: -0.02, lost: 0.95, desc: "Run it, then run it again" },
    "Power Run":  { pass: -0.12, ypc: 0,    cmp: 0,     lost: 0.9,  desc: "Big blockers and a heavy back" },
    "West Coast": { pass: 0.03,  ypc: -1.2, cmp: 0.04,  lost: 0.9,  desc: "Short, timing passes that move the chains" },
    "Vertical":   { pass: 0.06,  ypc: 2,    cmp: -0.04, lost: 1.12, desc: "Stretch the field with deep shots" }
  };
  var TIER_SCHEMES = {
    hs: ["Power Run", "Spread", "Option", "Pro Style", "Spread", "Air Raid"],
    college: ["Pro Style", "Spread", "Air Raid", "Option"],
    pro: ["West Coast", "Vertical", "Power Run", "Spread", "West Coast"]
  };
  /* A coach's temperament pushes the whole book one way. */
  var COACH = {
    conservative: { name: "Conservative", td: 0.93, lost: 0.85, deep: -1, desc: "Plays it safe: short throws, ball control" },
    balanced: { name: "Balanced", td: 1, lost: 1, deep: 0, desc: "Takes what the defense gives" },
    aggressive: { name: "Aggressive", td: 1.07, lost: 1.15, deep: 1, desc: "Goes for it: deep shots, fourth downs" }
  };
  /* How well each archetype suits each scheme: -1 poor, 0 fine, 1 great. */
  var FIT = {
    pocket: { "Pro Style": 1, "West Coast": 1, "Air Raid": 0, "Spread": 0, "Vertical": 0, "Power Run": 0, "Option": -1 },
    gun: { "Air Raid": 1, "Vertical": 1, "Pro Style": 0, "Spread": 0, "West Coast": 0, "Power Run": -1, "Option": -1 },
    dual: { "Option": 1, "Spread": 1, "Power Run": 0, "Air Raid": 0, "Pro Style": -1, "West Coast": -1, "Vertical": 0 },
    general: { "Pro Style": 1, "Spread": 1, "West Coast": 1, "Air Raid": 0, "Option": 0, "Vertical": 0, "Power Run": 0 }
  };

  function hash(text) {
    var h = 7;
    for (var i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 99991;
    return h;
  }
  function tierOf(id) { return TIERS[id] || TIERS.college; }
  function schemeFor(tier, name) {
    var list = TIER_SCHEMES[tier] || TIER_SCHEMES.college;
    return list[hash(String(name)) % list.length];
  }
  function coachStyle(name, scheme) {
    var h = hash(String(name) + "|coach");
    var lean = (SCHEMES[scheme] ? SCHEMES[scheme].pass : 0) + (h % 100) / 100 - 0.5;
    return lean > 0.22 ? "aggressive" : lean < -0.18 ? "conservative" : "balanced";
  }
  function fitOf(arch, scheme) { return (FIT[arch] && FIT[arch][scheme]) || 0; }

  /* What a game needs to know: level, scheme, coach, and how the scheme suits this quarterback.
     name seeds the scheme when the team has none of its own. */
  function context(tier, name, arch, scheme) {
    var sch = scheme || schemeFor(tier, name);
    return { tier: tier, scheme: sch, coach: coachStyle(name, sch), fit: fitOf(arch, sch) };
  }

  /* Parameters for a simulated stretch of play (see sim.js). */
  function simParams(ctx, dual) {
    var t = tierOf(ctx && ctx.tier), s = SCHEMES[ctx && ctx.scheme] || SCHEMES["Pro Style"], c = COACH[ctx && ctx.coach] || COACH.balanced;
    var pass = (dual ? 0.52 : 0.64) + t.pass + s.pass;
    var runner = dual ? 0.2 : 0.035;
    return {
      passShare: Math.max(0.2, Math.min(0.85, pass)),
      runShare: runner * t.run * (1 + Math.max(0, -s.pass) * 2),
      ypc: [t.ypc[0] + s.ypc, t.ypc[1] + s.ypc],
      cmp: t.cmp + s.cmp,
      lost: t.lost * s.lost * c.lost,
      td: t.td * c.td,
      fg: t.fg,
      fit: ctx && ctx.fit || 0
    };
  }

  var QBLevels = { TIERS: TIERS, SCHEMES: SCHEMES, TIER_SCHEMES: TIER_SCHEMES, COACH: COACH, FIT: FIT,
    tier: tierOf, schemeFor: schemeFor, coachStyle: coachStyle, fitOf: fitOf, context: context, simParams: simParams };
  root.QBLevels = QBLevels;
  if (typeof module !== "undefined" && module.exports) module.exports = QBLevels;
})(typeof window !== "undefined" ? window : globalThis);

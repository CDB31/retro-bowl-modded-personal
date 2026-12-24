/* Playbook data: formations, routes and plays.

   Units are game pixels (20 = one yard). A formation spot is [side, split, depth]:
   side +1 is the wide side of the field and -1 the short side, split is the distance
   from the ball across the field, depth is the distance behind the line.
   A path is a list of [downfield, across] points from where the player lines up.
   In ROUTES, positive "across" is toward the middle of the field and negative toward his
   sideline. In a play's own run paths, positive "across" is toward the wide side.

   Slots: x = wide receiver (short side), z = wide receiver (wide side),
          y = inner receiver (short side), h = tight end (wide side), rb = running back.

   A play's routes give each slot a route id, "block", "lead" (pulling blocker) or
   "run" (follow the play's own path in `paths`).
   type "handoff": the running back gets the ball at the snap.
   type "qbrun": the quarterback tucks it and goes, starting along `qb.pts`.
   type "option": the quarterback runs and chooses to give or pitch while the play is live.
   styles: which quarterback styles have the play (leave it out for everyone).
   tiers: the levels that run it (hs, college, pro); schemes: the schemes that run it. Leave either out for all.
   reach: "short" or "deep", which an aggressive or conservative coach leans toward. */
(function (root) {
  "use strict";

  var ROUTES = {
    go: { name: "Go", pts: [[0, 0], [260, 0]] },
    fade: { name: "Fade", pts: [[0, 0], [60, -22], [270, -34]] },
    slant: { name: "Slant", pts: [[0, 0], [70, 0], [150, 90]] },
    drag: { name: "Drag", pts: [[0, 0], [40, 28], [58, 230]] },
    deepDrag: { name: "Deep Cross", pts: [[0, 0], [70, 8], [135, 220]] },
    hitch: { name: "Hitch", pts: [[0, 0], [110, 0], [90, 14]] },
    curl: { name: "Curl", pts: [[0, 0], [215, 0], [175, 26]] },
    out: { name: "Out", pts: [[0, 0], [130, 0], [134, -60]] },
    dig: { name: "Dig", pts: [[0, 0], [170, 0], [174, 130]] },
    post: { name: "Post", pts: [[0, 0], [160, 0], [285, 75]] },
    corner: { name: "Corner", pts: [[0, 0], [150, 0], [250, -55]] },
    flat: { name: "Flat", pts: [[0, 0], [28, -45], [55, -85]] },
    seam: { name: "Seam", pts: [[0, 0], [90, 6], [270, 14]] },
    wheel: { name: "Wheel", pts: [[0, 0], [26, -60], [75, -92], [260, -98]] },
    sluggo: { name: "Slant & Go", pts: [[0, 0], [70, 0], [112, 36], [280, 40]] },
    outUp: { name: "Out & Up", pts: [[0, 0], [90, 0], [100, -36], [260, -42]] },
    whip: { name: "Whip", pts: [[0, 0], [60, 0], [85, 34], [80, -40]] },
    swing: { name: "Swing", pts: [[0, 0], [-6, -55], [30, -95]] },
    check: { name: "Check Down", pts: [[0, 0], [60, -12], [58, 6]] },
    leak: { name: "Leak", pts: [[0, 0], [40, 4], [90, 60]] },
    comeback: { name: "Comeback", pts: [[0, 0], [200, 0], [165, -22]] },
    stick: { name: "Stick", pts: [[0, 0], [70, 0], [72, 14]] },
    angle: { name: "Angle", pts: [[0, 0], [38, -6], [30, 20], [90, 70]] },
    crossFlat: { name: "Shallow Cross", pts: [[0, 0], [24, 40], [34, 260]] },
    stutter: { name: "Stutter Go", pts: [[0, 0], [60, 0], [76, 8], [270, 10]] },
    jerk: { name: "Jerk", pts: [[0, 0], [120, 0], [122, 70], [118, 150]] },
    texas: { name: "Texas", pts: [[0, 0], [24, 10], [70, 62], [130, 70]] },
    chip: { name: "Chip & Flat", pts: [[0, 0], [10, -18], [44, -80]] },
    quickOut: { name: "Quick Out", pts: [[0, 0], [70, 0], [74, -44]] },
    shortHitch: { name: "Short Hitch", pts: [[0, 0], [58, 0], [48, 8]] },
    arrow: { name: "Arrow", pts: [[0, 0], [14, -30], [40, -112]] },
    snag: { name: "Snag", pts: [[0, 0], [72, 0], [84, 24]] },
    shallowIn: { name: "Shallow In", pts: [[0, 0], [50, 0], [56, 96]] },
    slip: { name: "Slip", pts: [[0, 0], [18, 32], [46, 66]] },
    pivot: { name: "Pivot", pts: [[0, 0], [52, 0], [62, -34]] },
    tunnel: { name: "Tunnel", pts: [[0, 0], [-12, -30], [8, -104]] },
    curlShort: { name: "Short Curl", pts: [[0, 0], [92, 0], [74, 16]] }
  };

  var FORMATIONS = {
    spread: { name: "Spread", qb: 100, spots: { x: [-1, 112, 20], y: [-1, 66, 28], h: [1, 82, 28], z: [1, 145, 20], rb: [1, 36, 100] } },
    trips: { name: "Trips", qb: 100, spots: { x: [-1, 112, 20], y: [1, 55, 32], h: [1, 98, 28], z: [1, 145, 20], rb: [-1, 36, 100] } },
    bunch: { name: "Bunch", qb: 100, spots: { x: [-1, 112, 20], h: [1, 50, 14], y: [1, 70, 40], z: [1, 92, 22], rb: [-1, 36, 100] } },
    empty: { name: "Empty", qb: 100, spots: { x: [-1, 112, 20], y: [-1, 60, 28], h: [1, 60, 28], rb: [1, 102, 28], z: [1, 145, 20] } },
    iform: { name: "I Form", qb: 42, spots: { x: [-1, 112, 20], y: [1, 0, 86], h: [1, 46, 12], z: [1, 145, 20], rb: [1, 0, 134] } },
    heavy: { name: "Heavy", qb: 32, heavy: true, spots: { x: [-1, 112, 20], y: [-1, 46, 12], h: [1, 46, 12], z: [1, 145, 20], rb: [1, 0, 100] } },
    pistol: { name: "Pistol", qb: 68, spots: { x: [-1, 112, 20], y: [-1, 66, 28], h: [1, 46, 12], z: [1, 145, 20], rb: [1, 0, 120] } },
    twins: { name: "Twins", qb: 100, spots: { x: [-1, 118, 20], y: [-1, 78, 28], h: [1, 46, 12], z: [1, 145, 20], rb: [-1, 36, 100] } },
    wing: { name: "Wing", qb: 42, heavy: true, spots: { x: [-1, 112, 20], y: [-1, 54, 70], h: [1, 46, 12], z: [1, 100, 70], rb: [1, 0, 120] } },
    flex: { name: "Flexbone", qb: 56, spots: { x: [-1, 118, 20], y: [-1, 58, 76], h: [1, 58, 76], z: [1, 145, 20], rb: [1, 0, 112] } },
    quads: { name: "Quads", qb: 100, spots: { x: [-1, 112, 20], y: [1, 50, 26], h: [1, 84, 28], z: [1, 128, 22], rb: [-1, 36, 100] } }
  };

  var PASS = [
    { id: "slants", tiers: ["hs", "college", "pro"], reach: "short", name: "Quick Slants", formation: "spread", tip: "Fast throws inside", routes: { x: "slant", y: "flat", h: "slant", z: "slant", rb: "check" } },
    { id: "verts", tiers: ["hs", "college", "pro"], schemes: ["Air Raid", "Spread", "Vertical", "Pro Style"], reach: "deep", name: "Four Verts", formation: "spread", tip: "Attack deep", routes: { x: "go", y: "seam", h: "seam", z: "fade", rb: "check" } },
    { id: "mesh", tiers: ["college", "pro"], schemes: ["Air Raid", "Spread", "West Coast", "Pro Style"], name: "Mesh", formation: "spread", tip: "Crossers beat man", routes: { x: "corner", y: "drag", h: "deepDrag", z: "post", rb: "swing" } },
    { id: "smash", tiers: ["hs", "college", "pro"], name: "Smash", formation: "trips", tip: "High-low the corners", routes: { x: "corner", y: "corner", h: "flat", z: "hitch", rb: "block" } },
    { id: "flood", tiers: ["hs", "college", "pro"], name: "Flood", formation: "trips", tip: "Three levels, one side", routes: { x: "post", y: "flat", h: "out", z: "fade", rb: "block" } },
    { id: "bunch", tiers: ["college", "pro"], schemes: ["Spread", "Pro Style", "West Coast", "Air Raid"], name: "Bunch Cross", formation: "bunch", tip: "Free a man in traffic", routes: { x: "dig", h: "drag", y: "corner", z: "flat", rb: "wheel" } },
    { id: "stick", tiers: ["college", "pro"], schemes: ["Air Raid", "Spread"], reach: "short", name: "Empty Wheel", formation: "empty", tip: "Five out, no help", routes: { x: "hitch", y: "whip", h: "dig", rb: "wheel", z: "curl" } },
    { id: "shot", tiers: ["college", "pro"], schemes: ["Pro Style", "Vertical", "Power Run"], reach: "deep", name: "Deep Shot", formation: "iform", tip: "Max protect, go long", routes: { x: "post", y: "block", h: "deepDrag", z: "sluggo", rb: "block" } },
    { id: "sail", tiers: ["college", "pro"], schemes: ["Pro Style", "Vertical", "West Coast"], reach: "deep", name: "Pistol Sail", formation: "pistol", tip: "Double move outside", routes: { x: "outUp", y: "dig", h: "corner", z: "curl", rb: "leak" } },
    { id: "levels", tiers: ["college", "pro"], schemes: ["Pro Style", "West Coast", "Air Raid"], name: "Levels", formation: "spread", tip: "Pick the open depth", styles: ["pocket", "general"], routes: { x: "dig", y: "drag", h: "deepDrag", z: "curl", rb: "check" } },
    { id: "spacing", tiers: ["hs", "college", "pro"], reach: "short", name: "Spacing", formation: "twins", tip: "Five quick, easy throws", routes: { x: "hitch", y: "stick", h: "flat", z: "curl", rb: "check" } },
    { id: "dagger", tiers: ["college", "pro"], schemes: ["Pro Style", "Vertical", "Air Raid", "West Coast"], reach: "deep", name: "Dagger", formation: "trips", tip: "A seam clears the dig", routes: { x: "dig", y: "seam", h: "curl", z: "go", rb: "block" } },
    { id: "ycross", tiers: ["college", "pro"], schemes: ["Pro Style", "Vertical", "Air Raid", "West Coast"], name: "Y Cross", formation: "spread", tip: "Deep crosser over the top", routes: { x: "curl", y: "flat", h: "deepDrag", z: "post", rb: "check" } },
    { id: "texas", tiers: ["college", "pro"], schemes: ["Pro Style", "West Coast", "Power Run"], name: "Texas", formation: "twins", tip: "Back works the middle", routes: { x: "post", y: "dig", h: "out", z: "go", rb: "texas" } },
    { id: "boot", tiers: ["hs", "college", "pro"], schemes: ["Pro Style", "Option", "Power Run", "West Coast"], name: "Play Action Boot", formation: "iform", tip: "Fake the run, then throw", routes: { x: "post", y: "leak", h: "flat", z: "comeback", rb: "block" } },
    { id: "stutter", tiers: ["college", "pro"], schemes: ["Air Raid", "Vertical", "Spread"], reach: "deep", name: "Stutter Go", formation: "quads", tip: "Freeze the corner, run past", routes: { x: "stutter", y: "angle", h: "seam", z: "outUp", rb: "chip" } },
    { id: "jerk", tiers: ["pro"], schemes: ["West Coast", "Pro Style"], name: "Jerk Route", formation: "spread", tip: "Sit down late in the zone", routes: { x: "jerk", y: "crossFlat", h: "slant", z: "comeback", rb: "swing" } },
    { id: "bomb", tiers: ["college", "pro"], schemes: ["Air Raid", "Vertical"], reach: "deep", name: "Bomb", formation: "trips", tip: "For the big arm", styles: ["gun"], routes: { x: "go", y: "post", h: "seam", z: "go", rb: "block" } }
  ];

  /* Short plays for the level where the passing game is simple. */
  PASS.push(
    { id: "bubble", name: "Bubble Screen", formation: "trips", tip: "Quick throw outside, let him run", tiers: ["hs", "college"], schemes: ["Spread", "Air Raid", "Option"], reach: "short", routes: { x: "block", y: "swing", h: "flat", z: "hitch", rb: "block" } },
    { id: "hbscreen", name: "RB Screen", formation: "spread", tip: "Let them rush, then dump it", tiers: ["hs", "college", "pro"], schemes: ["West Coast", "Pro Style", "Spread"], reach: "short", routes: { x: "go", y: "block", h: "block", z: "go", rb: "swing" } },
    { id: "curlflat", name: "Curl Flat", formation: "twins", tip: "Two easy reads", tiers: ["hs", "college", "pro"], reach: "short", routes: { x: "curl", y: "flat", h: "stick", z: "hitch", rb: "check" } },
    { id: "quickout", name: "Quick Outs", formation: "spread", tip: "Throw before they react", tiers: ["hs", "college"], reach: "short", routes: { x: "out", y: "stick", h: "out", z: "out", rb: "check" } },
    { id: "dposts", name: "Double Posts", formation: "trips", tip: "Two deep, one safety", tiers: ["college", "pro"], schemes: ["Vertical", "Pro Style", "Air Raid"], reach: "deep", routes: { x: "post", y: "corner", h: "post", z: "go", rb: "block" } },
    { id: "wcslant", name: "West Coast Slants", formation: "twins", tip: "Timing: slant, flat, check", tiers: ["college", "pro"], schemes: ["West Coast", "Pro Style"], reach: "short", routes: { x: "slant", y: "flat", h: "drag", z: "slant", rb: "check" } },
    { id: "hbwheel", name: "Fullback Flat", formation: "iform", tip: "Hit the back out of the backfield", tiers: ["hs", "college", "pro"], schemes: ["Power Run", "Pro Style", "West Coast"], reach: "short", routes: { x: "go", y: "block", h: "flat", z: "post", rb: "swing" } }
  );

  /* More short passes, the bread and butter at every level. */
  PASS.push(
    { id: "arrows", name: "Arrows", formation: "spread", tip: "Quick throws to the sideline", tiers: ["hs", "college", "pro"], reach: "short", routes: { x: "arrow", y: "arrow", h: "slip", z: "arrow", rb: "check" } },
    { id: "snags", name: "Snag", formation: "trips", tip: "Settle in the soft spot", tiers: ["hs", "college", "pro"], schemes: ["West Coast", "Spread", "Pro Style", "Air Raid"], reach: "short", routes: { x: "go", y: "snag", h: "snag", z: "flat", rb: "block" } },
    { id: "shallow", name: "Shallow Cross", formation: "spread", tip: "Cross them under the linebackers", tiers: ["college", "pro"], reach: "short", routes: { x: "shallowIn", y: "shallowIn", h: "curlShort", z: "shortHitch", rb: "check" } },
    { id: "tunnelscreen", name: "Tunnel Screen", formation: "trips", tip: "Throw behind the line and block", tiers: ["hs", "college", "pro"], reach: "short", routes: { x: "block", y: "block", h: "block", z: "tunnel", rb: "block" } },
    { id: "pivots", name: "Pivots", formation: "twins", tip: "Short, safe, on the move", tiers: ["hs", "college"], reach: "short", routes: { x: "pivot", y: "shortHitch", h: "quickOut", z: "pivot", rb: "slip" } },
    { id: "hitchflat", name: "Hitch Flat", formation: "twins", tip: "A throw you can make blindfolded", tiers: ["hs", "college", "pro"], reach: "short", routes: { x: "shortHitch", y: "flat", h: "shortHitch", z: "quickOut", rb: "check" } }
  );

  var RUN = [
    /* handoffs */
    { id: "dive", tiers: ["hs", "college", "pro"], name: "HB Dive", type: "handoff", formation: "iform", tip: "Straight up the gut",
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [130, 6], [250, 6]] } },
    { id: "offtackle", tiers: ["hs", "college", "pro"], name: "Off Tackle", type: "handoff", formation: "heavy", tip: "Behind the tight ends",
      routes: { x: "block", y: "block", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [70, 30], [150, 60], [260, 66]] } },
    { id: "zone", tiers: ["hs", "college", "pro"], schemes: ["Spread", "Pro Style", "West Coast", "Option"], name: "Outside Zone", type: "handoff", formation: "pistol", tip: "Pick a lane outside",
      routes: { x: "block", y: "block", h: "lead", z: "block", rb: "run" }, paths: { rb: [[0, 0], [60, 55], [115, 105], [240, 120]] } },
    { id: "toss", tiers: ["hs", "college"], schemes: ["Spread", "Option", "Power Run"], name: "HB Toss", type: "handoff", formation: "trips", tip: "Get to the edge",
      routes: { x: "go", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [16, 70], [65, 125], [230, 140]] } },
    { id: "hbcounter", tiers: ["college", "pro"], schemes: ["Pro Style", "Power Run", "Option", "West Coast"], name: "HB Counter", type: "handoff", formation: "pistol", tip: "Cut back short side", runSide: -1,
      routes: { x: "block", y: "lead", h: "block", z: "go", rb: "run" }, paths: { rb: [[0, 0], [50, 20], [110, -40], [240, -70]] } },
    { id: "hbdraw", tiers: ["college", "pro"], schemes: ["Spread", "Air Raid", "West Coast", "Pro Style"], name: "HB Draw", type: "handoff", formation: "spread", tip: "Run at a spread out defense",
      routes: { x: "go", y: "corner", h: "corner", z: "go", rb: "run" }, paths: { rb: [[0, 0], [40, 0], [80, -26], [240, -34]] } },
    { id: "hbpower", tiers: ["hs", "college", "pro"], schemes: ["Power Run", "Pro Style", "Option"], name: "Power O", type: "handoff", formation: "wing", tip: "Pull a guard and follow",
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [50, 28], [120, 50], [250, 54]] } },
    { id: "stretch", tiers: ["college", "pro"], schemes: ["West Coast", "Pro Style", "Spread", "Vertical"], name: "HB Stretch", type: "handoff", formation: "twins", tip: "Press the edge, then cut",
      routes: { x: "block", y: "block", h: "lead", z: "block", rb: "run" }, paths: { rb: [[0, 0], [24, 90], [80, 130], [250, 120]] } },
    { id: "hbiso", tiers: ["hs", "college", "pro"], schemes: ["Power Run", "Pro Style", "Option"], name: "HB Iso", type: "handoff", formation: "heavy", tip: "Fullback leads the way",
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [90, -6], [210, -10]] } },
    { id: "trap", tiers: ["hs", "college"], schemes: ["Power Run", "Option", "Pro Style"], name: "HB Trap", type: "handoff", formation: "pistol", tip: "Let them come, then hit the gap",
      routes: { x: "go", y: "block", h: "block", z: "go", rb: "run" }, paths: { rb: [[0, 0], [60, 4], [150, -24], [250, -30]] } },
    /* quarterback runs */
    { id: "sneak", tiers: ["hs", "college", "pro"], name: "QB Sneak", type: "qbrun", formation: "heavy", tip: "A yard or two", qb: { pts: null },
      routes: { x: "block", y: "block", h: "block", z: "block", rb: "block" } },
    { id: "draw", tiers: ["college", "pro"], name: "QB Draw", type: "qbrun", formation: "spread", tip: "Drop back, then go", styles: ["dual", "general"], qb: { pts: [[0, 0], [8, 2], [40, 8]] },
      routes: { x: "go", y: "corner", h: "corner", z: "go", rb: "block" } },
    { id: "power", tiers: ["hs", "college"], name: "QB Power", type: "qbrun", formation: "iform", tip: "Follow the lead blockers", styles: ["dual"], qb: { pts: [[0, 0], [14, 34], [40, 52]] },
      routes: { x: "go", y: "lead", h: "block", z: "block", rb: "lead" } },
    { id: "sweep", tiers: ["hs", "college"], name: "QB Sweep", type: "qbrun", formation: "trips", tip: "Race to the wide side", styles: ["dual"], qb: { pts: [[0, 0], [6, 40], [22, 96], [60, 130]] },
      routes: { x: "go", y: "block", h: "block", z: "block", rb: "lead" } },
    { id: "bootleg", tiers: ["hs", "college", "pro"], name: "QB Bootleg", type: "qbrun", formation: "iform", tip: "Fake the handoff, run the other way", styles: ["dual", "general"], runSide: -1, qb: { pts: [[0, 0], [6, -34], [24, -84]] },
      routes: { x: "go", y: "corner", h: "flat", z: "post", rb: "block" } },
    { id: "qbiso", tiers: ["hs", "college"], name: "QB Iso", type: "qbrun", formation: "wing", tip: "Power up the middle", styles: ["dual"], qb: { pts: [[0, 0], [20, 6], [44, 10]] },
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "lead" } },
    { id: "counter", tiers: ["hs", "college"], name: "QB Counter", type: "qbrun", formation: "pistol", tip: "Hit the short side", styles: ["dual"], runSide: -1, qb: { pts: [[0, 0], [8, 16], [22, -34], [48, -70]] },
      routes: { x: "block", y: "lead", h: "block", z: "go", rb: "lead" } }
  ];

  var OPTION = [
    { id: "zoneread", tiers: ["hs", "college", "pro"], schemes: ["Spread", "Option", "Air Raid"], name: "Zone Read", type: "option", formation: "spread", tip: "Give it or keep it", styles: ["dual", "general"],
      option: { give: "rb", window: 1500 }, qb: { pts: [[0, 0], [6, 28], [30, 76], [190, 96]] },
      routes: { x: "block", y: "block", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [70, -40], [220, -55]] } },
    { id: "speed", tiers: ["hs", "college"], schemes: ["Option"], name: "Speed Option", type: "option", formation: "pistol", tip: "Keep it or pitch it", styles: ["dual"],
      option: { pitch: "rb" }, qb: { pts: [[0, 0], [12, 62], [50, 110], [220, 128]] },
      routes: { x: "block", y: "block", h: "lead", z: "block", rb: "run" }, paths: { rb: [[0, 0], [4, 90], [60, 170], [250, 190]] } },
    { id: "midline", tiers: ["hs", "college"], schemes: ["Option", "Spread", "Power Run"], name: "Midline", type: "option", formation: "flex", tip: "Read the middle, give or keep", styles: ["dual", "general"],
      option: { give: "rb", window: 1000 }, qb: { pts: [[0, 0], [6, 20], [30, 58], [190, 78]] },
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [60, 2], [220, 4]] } },
    { id: "load", tiers: ["hs"], schemes: ["Option", "Power Run"], name: "Load Option", type: "option", formation: "wing", tip: "Pitch it to the edge", styles: ["dual"],
      option: { pitch: "rb" }, qb: { pts: [[0, 0], [10, 58], [46, 104], [210, 118]] },
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [6, 82], [56, 160], [240, 178]] } },
    { id: "triple", tiers: ["hs", "college"], schemes: ["Option"], name: "Triple Option", type: "option", formation: "iform", tip: "Give, keep or pitch", styles: ["dual"],
      option: { give: "y", pitch: "rb", window: 1300 }, qb: { pts: [[0, 0], [6, 36], [36, 90], [220, 112]] },
      routes: { x: "block", y: "run", h: "block", z: "block", rb: "run" }, paths: { y: [[0, 0], [110, 8], [240, 10]], rb: [[0, 0], [0, 70], [40, 145], [240, 172]] } }
  ];

  /* Blocking paths, in the same units as routes. */
  var BLOCKS = {
    block: [[0, 0], [30, 0]],
    lead: [[0, 0], [60, 20], [150, 40]]
  };

  var STYLES = { dual: "Dual Threat", general: "Field General", pocket: "Pocket Passer", gun: "Gunslinger" };
  /* A career quarterback brings his archetype; otherwise his ratings (1-10) decide. */
  function styleOf(arch, speed, arm) {
    if (STYLES[arch]) return arch !== "dual" && speed >= 7 ? "general" : arch;
    if (speed >= 7) return "dual";
    if (speed >= 4) return "general";
    return arm >= 8 ? "gun" : "pocket";
  }
  function forStyle(list, style) { return list.filter(function (p) { return !p.styles || p.styles.indexOf(style) >= 0; }); }


  /* The book a coach actually hands you: your style, the level, the scheme and the coach's temperament.
     ctx is { tier, scheme, coach } or null for a plain game (every play). Plays the scheme is built on
     come first and are marked as staples; an aggressive coach puts the deep shots up front, a
     conservative one the short throws. */
  function book(list, style, ctx) {
    var plays = forStyle(list, style);
    if (!ctx) return plays.map(function (p) { return { play: p, staple: false }; });
    var out = plays.filter(function (p) {
      if (p.tiers && ctx.tier && p.tiers.indexOf(ctx.tier) < 0) return false;
      if (p.schemes && ctx.scheme && p.schemes.indexOf(ctx.scheme) < 0) return false;
      return true;
    }).map(function (p) {
      var staple = !!(p.schemes && ctx.scheme && p.schemes.indexOf(ctx.scheme) >= 0);
      var lean = ctx.coach === "aggressive" ? "deep" : ctx.coach === "conservative" ? "short" : null;
      return { play: p, staple: staple, lean: !!(lean && p.reach === lean) };
    });
    function rank(x) { return (x.staple ? 0 : 2) + (x.lean ? 0 : 1); }
    return out.map(function (x, i) { x.i = i; return x; }).sort(function (a, b) { return rank(a) - rank(b) || a.i - b.i; });
  }


  // Relative route weights, not percentages. Scheme multipliers apply on top.
  var routeWeights = {
    hs: {slant:9,drag:8,hitch:9,flat:8,quickOut:8,shortHitch:9,stick:6,arrow:6,go:3,fade:3,post:3,corner:3,dig:2,deepDrag:2,whip:1,sluggo:1,outUp:1,jerk:1,wheel:2,angle:2,stutter:1},
    college: {slant:8,drag:7,hitch:5,flat:5,quickOut:5,shortHitch:4,stick:7,arrow:4,go:8,fade:6,post:6,corner:6,dig:7,deepDrag:8,whip:4,sluggo:4,outUp:3,jerk:2,wheel:6,angle:4,stutter:4},
    pro: {slant:6,drag:5,hitch:5,flat:6,quickOut:5,shortHitch:4,stick:7,arrow:3,go:5,fade:4,post:7,corner:7,dig:9,deepDrag:7,whip:6,sluggo:4,outUp:5,jerk:7,wheel:5,angle:7,stutter:4,comeback:8,curl:8,out:8,texas:7,pivot:7}
  };
  var schemeWeights = {
    "Air Raid": {seam:1.7,crossFlat:1.6,deepDrag:1.6,go:1.4,dig:1.4},
    "Spread": {slant:1.4,wheel:1.5,seam:1.4,quickOut:1.4},
    "West Coast": {slant:1.5,angle:1.6,jerk:1.5,curl:1.4,hitch:1.3},
    "Vertical": {post:1.7,go:1.8,seam:1.6,deepDrag:1.4},
    "Option": {flat:1.5,hitch:1.4,slant:1.3},
    "Power Run": {post:1.5,corner:1.4,flat:1.3},
    "Pro Style": {dig:1.4,comeback:1.4,curl:1.3,corner:1.3}
  };
  function routeWeight(id, ctx) {
    var weights = routeWeights[ctx && ctx.tier] || {};
    var scheme = schemeWeights[ctx && ctx.scheme] || {};
    return (weights[id] || 1) * (scheme[id] || 1);
  }
  function pickRoute(ids, ctx, random) {
    if (!ids.length) return null;
    var weights = ids.map(function(id) { return routeWeight(id, ctx); });
    var total = weights.reduce(function(a,b) { return a+b; }, 0);
    var roll = (random || Math.random)() * total;
    for (var i=0; i<ids.length; i++) { roll -= weights[i]; if (roll < 0) return ids[i]; }
    return ids[ids.length-1];
  }
  // Coordinated concepts using existing route geometry and formations.
  PASS.push(
    {id:"drive",name:"Drive",formation:"trips",tiers:["college","pro"],schemes:["West Coast","Pro Style","Air Raid"],tip:"Shallow cross under a dig",routes:{x:"dig",y:"crossFlat",h:"seam",z:"go",rb:"check"}},
    {id:"mills",name:"Mills",formation:"twins",tiers:["college","pro"],schemes:["Pro Style","Vertical","West Coast"],reach:"deep",tip:"Post over a dig",routes:{x:"post",y:"dig",h:"flat",z:"go",rb:"block"}},
    {id:"yankee",name:"Yankee",formation:"iform",tiers:["college","pro"],schemes:["Pro Style","Vertical","Power Run"],reach:"deep",tip:"Deep cross with a post",routes:{x:"post",y:"block",h:"deepDrag",z:"go",rb:"block"}},
    {id:"slantflat",name:"Slant Flat",formation:"twins",tiers:["hs","college","pro"],reach:"short",tip:"Read the underneath defender",routes:{x:"slant",y:"flat",h:"stick",z:"slant",rb:"check"}},
    {id:"stickflat",name:"Stick Flat",formation:"trips",tiers:["hs","college","pro"],reach:"short",tip:"Quick sideline triangle",routes:{x:"go",y:"flat",h:"stick",z:"fade",rb:"check"}},
    {id:"switchvert",name:"Switch Verticals",formation:"bunch",tiers:["college","pro"],schemes:["Spread","Air Raid","Vertical"],reach:"deep",tip:"Attack the seams",routes:{x:"post",y:"seam",h:"wheel",z:"go",rb:"check"}},
    {id:"spacing2",name:"Spacing",formation:"empty",tiers:["college","pro"],schemes:["West Coast","Spread","Air Raid"],reach:"short",tip:"Spread the underneath zones",routes:{x:"hitch",y:"stick",h:"curlShort",z:"quickOut",rb:"flat"}},
    {id:"curlwheel",name:"Curl Wheel",formation:"spread",tiers:["college","pro"],schemes:["Spread","Air Raid","West Coast"],tip:"Curl underneath the wheel",routes:{x:"curl",y:"flat",h:"dig",z:"go",rb:"wheel"}},
    {id:"postcorner",name:"Post Corner",formation:"trips",tiers:["pro"],schemes:["Pro Style","Vertical"],reach:"deep",tip:"Attack the deep outside",routes:{x:"comeback",y:"flat",h:"corner",z:"sluggo",rb:"block"}}
  );

  var QBPlays = { ROUTES: ROUTES, FORMATIONS: FORMATIONS, PASS: PASS, RUN: RUN, OPTION: OPTION, BLOCKS: BLOCKS,
    routeWeight: routeWeight, pickRoute: pickRoute, STYLES: STYLES, styleOf: styleOf, forStyle: forStyle, book: book };
  root.QBPlays = QBPlays;
  if (typeof module !== "undefined" && module.exports) module.exports = QBPlays;
})(typeof window !== "undefined" ? window : globalThis);

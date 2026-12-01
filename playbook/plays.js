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
   styles: which quarterback styles have the play (leave it out for everyone). */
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
    chip: { name: "Chip & Flat", pts: [[0, 0], [10, -18], [44, -80]] }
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
    { id: "slants", name: "Quick Slants", formation: "spread", tip: "Fast throws inside", routes: { x: "slant", y: "flat", h: "slant", z: "slant", rb: "check" } },
    { id: "verts", name: "Four Verts", formation: "spread", tip: "Attack deep", routes: { x: "go", y: "seam", h: "seam", z: "fade", rb: "check" } },
    { id: "mesh", name: "Mesh", formation: "spread", tip: "Crossers beat man", routes: { x: "corner", y: "drag", h: "deepDrag", z: "post", rb: "swing" } },
    { id: "smash", name: "Smash", formation: "trips", tip: "High-low the corners", routes: { x: "corner", y: "corner", h: "flat", z: "hitch", rb: "block" } },
    { id: "flood", name: "Flood", formation: "trips", tip: "Three levels, one side", routes: { x: "post", y: "flat", h: "out", z: "fade", rb: "block" } },
    { id: "bunch", name: "Bunch Cross", formation: "bunch", tip: "Free a man in traffic", routes: { x: "dig", h: "drag", y: "corner", z: "flat", rb: "wheel" } },
    { id: "stick", name: "Empty Wheel", formation: "empty", tip: "Five out, no help", routes: { x: "hitch", y: "whip", h: "dig", rb: "wheel", z: "curl" } },
    { id: "shot", name: "Deep Shot", formation: "iform", tip: "Max protect, go long", routes: { x: "post", y: "block", h: "deepDrag", z: "sluggo", rb: "block" } },
    { id: "sail", name: "Pistol Sail", formation: "pistol", tip: "Double move outside", routes: { x: "outUp", y: "dig", h: "corner", z: "curl", rb: "leak" } },
    { id: "levels", name: "Levels", formation: "spread", tip: "Pick the open depth", styles: ["pocket", "general"], routes: { x: "dig", y: "drag", h: "deepDrag", z: "curl", rb: "check" } },
    { id: "spacing", name: "Spacing", formation: "twins", tip: "Five quick, easy throws", routes: { x: "hitch", y: "stick", h: "flat", z: "curl", rb: "check" } },
    { id: "dagger", name: "Dagger", formation: "trips", tip: "A seam clears the dig", routes: { x: "dig", y: "seam", h: "curl", z: "go", rb: "block" } },
    { id: "ycross", name: "Y Cross", formation: "spread", tip: "Deep crosser over the top", routes: { x: "curl", y: "flat", h: "deepDrag", z: "post", rb: "check" } },
    { id: "texas", name: "Texas", formation: "twins", tip: "Back works the middle", routes: { x: "post", y: "dig", h: "out", z: "go", rb: "texas" } },
    { id: "boot", name: "Play Action Boot", formation: "iform", tip: "Fake the run, then throw", routes: { x: "post", y: "leak", h: "flat", z: "comeback", rb: "block" } },
    { id: "stutter", name: "Stutter Go", formation: "quads", tip: "Freeze the corner, run past", routes: { x: "stutter", y: "angle", h: "seam", z: "outUp", rb: "chip" } },
    { id: "jerk", name: "Jerk Route", formation: "spread", tip: "Sit down late in the zone", routes: { x: "jerk", y: "crossFlat", h: "slant", z: "comeback", rb: "swing" } },
    { id: "bomb", name: "Bomb", formation: "trips", tip: "For the big arm", styles: ["gun"], routes: { x: "go", y: "post", h: "seam", z: "go", rb: "block" } }
  ];

  var RUN = [
    /* handoffs */
    { id: "dive", name: "HB Dive", type: "handoff", formation: "iform", tip: "Straight up the gut",
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [130, 6], [250, 6]] } },
    { id: "offtackle", name: "Off Tackle", type: "handoff", formation: "heavy", tip: "Behind the tight ends",
      routes: { x: "block", y: "block", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [70, 30], [150, 60], [260, 66]] } },
    { id: "zone", name: "Outside Zone", type: "handoff", formation: "pistol", tip: "Pick a lane outside",
      routes: { x: "block", y: "block", h: "lead", z: "block", rb: "run" }, paths: { rb: [[0, 0], [60, 55], [115, 105], [240, 120]] } },
    { id: "toss", name: "HB Toss", type: "handoff", formation: "trips", tip: "Get to the edge",
      routes: { x: "go", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [16, 70], [65, 125], [230, 140]] } },
    { id: "hbcounter", name: "HB Counter", type: "handoff", formation: "pistol", tip: "Cut back short side", runSide: -1,
      routes: { x: "block", y: "lead", h: "block", z: "go", rb: "run" }, paths: { rb: [[0, 0], [50, 20], [110, -40], [240, -70]] } },
    { id: "hbdraw", name: "HB Draw", type: "handoff", formation: "spread", tip: "Run at a spread out defense",
      routes: { x: "go", y: "corner", h: "corner", z: "go", rb: "run" }, paths: { rb: [[0, 0], [40, 0], [80, -26], [240, -34]] } },
    { id: "hbpower", name: "Power O", type: "handoff", formation: "wing", tip: "Pull a guard and follow",
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [50, 28], [120, 50], [250, 54]] } },
    { id: "stretch", name: "HB Stretch", type: "handoff", formation: "twins", tip: "Press the edge, then cut",
      routes: { x: "block", y: "block", h: "lead", z: "block", rb: "run" }, paths: { rb: [[0, 0], [24, 90], [80, 130], [250, 120]] } },
    { id: "hbiso", name: "HB Iso", type: "handoff", formation: "heavy", tip: "Fullback leads the way",
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [90, -6], [210, -10]] } },
    { id: "trap", name: "HB Trap", type: "handoff", formation: "pistol", tip: "Let them come, then hit the gap",
      routes: { x: "go", y: "block", h: "block", z: "go", rb: "run" }, paths: { rb: [[0, 0], [60, 4], [150, -24], [250, -30]] } },
    /* quarterback runs */
    { id: "sneak", name: "QB Sneak", type: "qbrun", formation: "heavy", tip: "A yard or two", qb: { pts: null },
      routes: { x: "block", y: "block", h: "block", z: "block", rb: "block" } },
    { id: "draw", name: "QB Draw", type: "qbrun", formation: "spread", tip: "Drop back, then go", styles: ["dual", "general"], qb: { pts: [[0, 0], [-52, 0]] },
      routes: { x: "go", y: "corner", h: "corner", z: "go", rb: "block" } },
    { id: "power", name: "QB Power", type: "qbrun", formation: "iform", tip: "Follow the lead blockers", styles: ["dual"], qb: { pts: [[0, 0], [8, 48]] },
      routes: { x: "go", y: "lead", h: "block", z: "block", rb: "lead" } },
    { id: "sweep", name: "QB Sweep", type: "qbrun", formation: "trips", tip: "Race to the wide side", styles: ["dual"], qb: { pts: [[0, 0], [-14, 62], [-6, 118]] },
      routes: { x: "go", y: "block", h: "block", z: "block", rb: "lead" } },
    { id: "bootleg", name: "QB Bootleg", type: "qbrun", formation: "iform", tip: "Fake the handoff, run the other way", styles: ["dual", "general"], runSide: -1, qb: { pts: [[0, 0], [-10, -40], [10, -90]] },
      routes: { x: "go", y: "corner", h: "flat", z: "post", rb: "block" } },
    { id: "qbiso", name: "QB Iso", type: "qbrun", formation: "wing", tip: "Power up the middle", styles: ["dual"], qb: { pts: [[0, 0], [6, 14]] },
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "lead" } },
    { id: "counter", name: "QB Counter", type: "qbrun", formation: "pistol", tip: "Hit the short side", styles: ["dual"], runSide: -1, qb: { pts: [[0, 0], [-16, 20], [-2, -66]] },
      routes: { x: "block", y: "lead", h: "block", z: "go", rb: "lead" } }
  ];

  var OPTION = [
    { id: "zoneread", name: "Zone Read", type: "option", formation: "spread", tip: "Give it or keep it", styles: ["dual", "general"],
      option: { give: "rb", window: 1500 }, qb: { pts: [[0, 0], [-6, 32], [24, 80], [190, 96]] },
      routes: { x: "block", y: "block", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [70, -40], [220, -55]] } },
    { id: "speed", name: "Speed Option", type: "option", formation: "pistol", tip: "Keep it or pitch it", styles: ["dual"],
      option: { pitch: "rb" }, qb: { pts: [[0, 0], [12, 62], [50, 110], [220, 128]] },
      routes: { x: "block", y: "block", h: "lead", z: "block", rb: "run" }, paths: { rb: [[0, 0], [4, 90], [60, 170], [250, 190]] } },
    { id: "midline", name: "Midline", type: "option", formation: "flex", tip: "Read the middle, give or keep", styles: ["dual", "general"],
      option: { give: "rb", window: 1000 }, qb: { pts: [[0, 0], [-4, 22], [28, 60], [190, 78]] },
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [60, 2], [220, 4]] } },
    { id: "load", name: "Load Option", type: "option", formation: "wing", tip: "Pitch it to the edge", styles: ["dual"],
      option: { pitch: "rb" }, qb: { pts: [[0, 0], [10, 58], [46, 104], [210, 118]] },
      routes: { x: "block", y: "lead", h: "block", z: "block", rb: "run" }, paths: { rb: [[0, 0], [6, 82], [56, 160], [240, 178]] } },
    { id: "triple", name: "Triple Option", type: "option", formation: "iform", tip: "Give, keep or pitch", styles: ["dual"],
      option: { give: "y", pitch: "rb", window: 1300 }, qb: { pts: [[0, 0], [-4, 40], [34, 92], [220, 112]] },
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

  var QBPlays = { ROUTES: ROUTES, FORMATIONS: FORMATIONS, PASS: PASS, RUN: RUN, OPTION: OPTION, BLOCKS: BLOCKS,
    STYLES: STYLES, styleOf: styleOf, forStyle: forStyle };
  root.QBPlays = QBPlays;
  if (typeof module !== "undefined" && module.exports) module.exports = QBPlays;
})(typeof window !== "undefined" ? window : globalThis);

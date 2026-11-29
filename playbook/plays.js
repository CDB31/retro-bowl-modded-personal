/* Playbook data: formations, routes and plays.

   Units are game pixels (20 = one yard). A formation spot is [side, split, depth]:
   side +1 is the wide side of the field and -1 the short side, split is the distance
   from the ball across the field, depth is the distance behind the line.
   A route is a list of [downfield, across] points from where the player lines up;
   positive "across" is toward the middle of the field, negative toward his sideline.

   Slots: x = wide receiver (short side), z = wide receiver (wide side),
          y = inner receiver (short side), h = tight end (wide side), rb = running back. */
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
    leak: { name: "Leak", pts: [[0, 0], [40, 4], [90, 60]] }
  };

  var FORMATIONS = {
    spread: { name: "Spread", qb: 100, spots: { x: [-1, 112, 20], y: [-1, 66, 28], h: [1, 82, 28], z: [1, 145, 20], rb: [1, 36, 100] } },
    trips: { name: "Trips", qb: 100, spots: { x: [-1, 112, 20], y: [1, 55, 32], h: [1, 98, 28], z: [1, 145, 20], rb: [-1, 36, 100] } },
    bunch: { name: "Bunch", qb: 100, spots: { x: [-1, 112, 20], h: [1, 50, 14], y: [1, 70, 40], z: [1, 92, 22], rb: [-1, 36, 100] } },
    empty: { name: "Empty", qb: 100, spots: { x: [-1, 112, 20], y: [-1, 60, 28], h: [1, 60, 28], rb: [1, 102, 28], z: [1, 145, 20] } },
    iform: { name: "I Form", qb: 42, spots: { x: [-1, 112, 20], y: [1, 0, 86], h: [1, 46, 12], z: [1, 145, 20], rb: [1, 0, 134] } },
    heavy: { name: "Heavy", qb: 32, spots: { x: [-1, 112, 20], y: [-1, 46, 12], h: [1, 46, 12], z: [1, 145, 20], rb: [1, 0, 100] } },
    pistol: { name: "Pistol", qb: 68, spots: { x: [-1, 112, 20], y: [-1, 66, 28], h: [1, 46, 12], z: [1, 145, 20], rb: [1, 0, 120] } }
  };

  /* routes: slot -> route id, or "block". */
  var PASS = [
    { id: "slants", name: "Quick Slants", formation: "spread", tip: "Fast throws inside", routes: { x: "slant", y: "flat", h: "slant", z: "slant", rb: "check" } },
    { id: "verts", name: "Four Verts", formation: "spread", tip: "Attack deep", routes: { x: "go", y: "seam", h: "seam", z: "fade", rb: "check" } },
    { id: "mesh", name: "Mesh", formation: "spread", tip: "Crossers beat man", routes: { x: "corner", y: "drag", h: "deepDrag", z: "post", rb: "swing" } },
    { id: "smash", name: "Smash", formation: "trips", tip: "High-low the corners", routes: { x: "corner", y: "corner", h: "flat", z: "hitch", rb: "block" } },
    { id: "flood", name: "Flood", formation: "trips", tip: "Three levels, one side", routes: { x: "post", y: "flat", h: "out", z: "fade", rb: "block" } },
    { id: "bunch", name: "Bunch Cross", formation: "bunch", tip: "Free a man in traffic", routes: { x: "dig", h: "drag", y: "corner", z: "flat", rb: "wheel" } },
    { id: "stick", name: "Empty Wheel", formation: "empty", tip: "Five out, no help", routes: { x: "hitch", y: "whip", h: "dig", rb: "wheel", z: "curl" } },
    { id: "shot", name: "Deep Shot", formation: "iform", tip: "Max protect, go long", routes: { x: "post", y: "block", h: "deepDrag", z: "sluggo", rb: "block" } },
    { id: "sail", name: "Pistol Sail", formation: "pistol", tip: "Double move outside", routes: { x: "outUp", y: "dig", h: "corner", z: "curl", rb: "leak" } }
  ];

  /* qb: where the quarterback goes after the snap, and when he tucks the ball and runs (ms). */
  var RUN = [
    { id: "sneak", name: "QB Sneak", formation: "heavy", tip: "Short yardage", qb: { after: 60, pts: null },
      routes: { x: "block", y: "block", h: "block", z: "block", rb: "block" } },
    { id: "draw", name: "QB Draw", formation: "spread", tip: "Fake pass, then go", qb: { after: 750, pts: [[0, 0], [-52, 0]] },
      routes: { x: "go", y: "corner", h: "corner", z: "go", rb: "block" } },
    { id: "power", name: "QB Power", formation: "iform", tip: "Follow the lead blockers", qb: { after: 330, pts: [[0, 0], [8, 48]] },
      routes: { x: "go", y: "lead", h: "block", z: "block", rb: "lead" } },
    { id: "sweep", name: "QB Sweep", formation: "trips", tip: "Race to the wide side", qb: { after: 520, pts: [[0, 0], [-14, 62], [-6, 118]] },
      routes: { x: "go", y: "block", h: "block", z: "block", rb: "lead" } },
    { id: "counter", name: "QB Counter", formation: "pistol", tip: "Hit the short side", qb: { after: 500, pts: [[0, 0], [-16, 20], [-2, -66]] },
      routes: { x: "block", y: "lead", h: "block", z: "go", rb: "lead" } }
  ];

  /* Blocking paths, in the same units as routes. */
  var BLOCKS = {
    block: [[0, 0], [30, 0]],
    lead: [[0, 0], [60, 20], [150, 40]]
  };

  var QBPlays = { ROUTES: ROUTES, FORMATIONS: FORMATIONS, PASS: PASS, RUN: RUN, BLOCKS: BLOCKS };
  root.QBPlays = QBPlays;
  if (typeof module !== "undefined" && module.exports) module.exports = QBPlays;
})(typeof window !== "undefined" ? window : globalThis);

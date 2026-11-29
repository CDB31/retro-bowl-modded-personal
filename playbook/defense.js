/* How the defense lines up against a called play. It sees what a real one would: the
   formation, your recent tendencies and your quarterback's style.

   Defenders are plain objects with x, y and _O01 (6 lineman, 7 linebacker, 8 corner,
   9 safety). Depth is measured from the line of scrimmage toward the defense's end. */
(function (root) {
  "use strict";
  var LINE = 6, BACKER = 7, CORNER = 8, SAFETY = 9;

  function depthOf(d, c) { return (d.x - c.scrimX) * c.facing; }
  function move(d, c, depth, y) {
    d.x = c.scrimX + depth * c.facing;
    if (y !== undefined) d.y = Math.max(30, Math.min(570, y));
    if (d._D61 !== undefined) { d._D61 = d.x; d._E61 = d.y; }
  }
  function at(list, position) { return list.filter(function (d) { return Number(d._O01) === position; }).sort(function (a, b) { return a.y - b.y; }); }

  /* Share of runs among the last few calls; 0.5 until there is enough to go on. */
  function runShare(history) {
    var recent = history.slice(-8);
    if (recent.length < 4) return 0.5;
    return recent.filter(function (t) { return t === "run"; }).length / recent.length;
  }

  /* c: { scrimX, scrimY, facing, history, style }. Returns the look it chose. */
  function adjust(play, formation, defenders, c) {
    var line = at(defenders, LINE), backers = at(defenders, BACKER), corners = at(defenders, CORNER), safeties = at(defenders, SAFETY);
    var share = runShare(c.history), run = !!play.type;
    safeties.sort(function (a, b) { return depthOf(a, c) - depthOf(b, c); });

    if (play.id === "sneak") { // everyone crowds the middle
      line.forEach(function (d, i) { move(d, c, 16, c.scrimY + (i - (line.length - 1) / 2) * 17); });
      backers.forEach(function (d, i) { move(d, c, 32, c.scrimY + (i - (backers.length - 1) / 2) * 22); });
      if (safeties[0]) move(safeties[0], c, 54, c.scrimY + 10);
      return "goalline";
    }
    var look = "base";
    if (formation.heavy || play.formation === "iform" && share >= 0.5 || run && share >= 0.65) {
      look = "stacked"; // more bodies near the line
      backers.forEach(function (d) { move(d, c, Math.min(depthOf(d, c), 40), c.scrimY + (d.y - c.scrimY) * 0.75); });
      if (safeties[0]) move(safeties[0], c, Math.min(depthOf(safeties[0], c), 80), c.scrimY + (safeties[0].y - c.scrimY) * 0.6);
    } else if (share <= 0.3 && !run) {
      look = "deep"; // you've been throwing: sit back
      safeties.forEach(function (d) { move(d, c, depthOf(d, c) + 35); });
      corners.forEach(function (d) { move(d, c, depthOf(d, c) + 20); });
    }
    /* A running quarterback gets a linebacker who watches him. */
    if (c.style === "dual" && backers.length) {
      var spy = backers[Math.floor(backers.length / 2)];
      move(spy, c, Math.min(Math.max(depthOf(spy, c), 40), 70), c.scrimY);
    }
    return look;
  }

  /* How far a sneak gets, in yards: usually 0 to 3. null means he breaks through. */
  function sneakTarget(power, random) {
    if (random() < 0.025 + 0.008 * power) return null;
    var r = random();
    var yards = r < 0.12 ? 0.3 : r < 0.42 ? 1.1 : r < 0.8 ? 1.9 : 2.7;
    return yards + (power >= 8 ? 0.4 : 0);
  }

  var QBDefense = { adjust: adjust, runShare: runShare, sneakTarget: sneakTarget };
  root.QBDefense = QBDefense;
  if (typeof module !== "undefined" && module.exports) module.exports = QBDefense;
})(typeof window !== "undefined" ? window : globalThis);

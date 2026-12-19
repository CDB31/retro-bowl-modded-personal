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
    return recent.filter(function (t) { return t === "run" || t === "option"; }).length / recent.length;
  }
  /* Share of option plays among the last several calls: how much the defense has seen. */
  function optionShare(history) {
    var recent = history.slice(-8);
    if (recent.length < 3) return 0;
    return recent.filter(function (t) { return t === "option"; }).length / recent.length;
  }

  /* Option defense. Every man has a job: someone takes the quarterback, someone the dive man,
     someone the pitch, the rest the ball. A defense that has seen the option a lot (adapt near 1)
     plays it right; one that hasn't plays the way the game does and gets fooled more.
     c: { qb, back, pitch: {id,x,y}|null, carrier: id, adapt: 0..1 }. Returns { defenderId: targetId }. */
  function optionCover(defenders, c) {
    var out = {}, taken = {};
    var d2 = function (a, b) { return Math.hypot(a.x - b.x, a.y - b.y); };
    function claim(list, target, n) {
      if (!target) return;
      list.filter(function (d) { return !taken[d.id]; }).sort(function (a, b) { return d2(a, target) - d2(b, target); })
        .slice(0, n).forEach(function (d) { out[d.id] = target.id; taken[d.id] = true; });
    }
    var ends = defenders.filter(function (d) { return d.role === LINE || d.role === BACKER; });
    var deep = defenders.filter(function (d) { return d.role === CORNER || d.role === SAFETY; });
    if (c.adapt < 0.3) { claim(ends, c.qb, 1); return out; } // a defense that hasn't seen it: one man on the quarterback
    claim(ends, c.back, 1);                                    // the dive
    claim(ends, c.qb, c.adapt > 0.6 ? 2 : 1);                  // the keeper: contain and squeeze
    claim(deep, c.pitch, c.adapt > 0.6 ? 2 : 1);               // the pitch: corner and safety come up
    var carrier = c.carrier === (c.pitch && c.pitch.id) ? c.pitch : c.carrier === (c.qb && c.qb.id) ? c.qb : c.back;
    claim(defenders, carrier, 2);                              // pursuit
    return out;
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
    if (play.type === "option" && optionShare(c.history) >= 0.25) { // they've seen it: backers fan out, corners squeeze
      look = "option";
      backers.forEach(function (d, i) { move(d, c, Math.min(depthOf(d, c), 34), c.scrimY + (i - (backers.length - 1) / 2) * 46); });
      corners.forEach(function (d) { move(d, c, Math.min(depthOf(d, c), 36)); });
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

  /* Who covers whom while a pass play is live.
     The game's own defenders each chase the nearest offensive player, so two of them often
     shadow one receiver while another runs free, and a crosser walks away from everyone.
     This hands every receiver one defender, matched by the receiver's depth and the
     defender's role, then gives the leftover defenders a job: a safety goes over the top of the
     deepest receiver, a backer sits on the most open one, and a scrambling quarterback draws
     a spy. Inputs are plain {id, x, y, role} objects. Returns { defenderId: targetId }.
     c: { scrimX, facing, qb: {id, x, y, startX, startY} | null, scramble, last: previous result }. */
  function depthTo(p, c) { return (p.x - c.scrimX) * c.facing; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function cover(defenders, receivers, c) {
    var out = {}, taken = {}, covered = {};
    var cover = defenders.filter(function (d) { return d.role === BACKER || d.role === CORNER || d.role === SAFETY; });
    var rushers = defenders.filter(function (d) { return d.role === LINE; });
    /* A quarterback on the move draws the two closest rushers and a backer. */
    var q = c.qb, loose = false;
    if (q && c.scramble) {
      var wandered = Math.hypot(q.x - q.startX, q.y - q.startY);
      loose = wandered > 50 || depthTo(q, c) > 5;
    }
    if (loose) {
      var near = rushers.concat(cover.filter(function (d) { return d.role === BACKER; })).sort(function (a, b) { return dist(a, q) - dist(b, q); });
      near.slice(0, 3).forEach(function (d) { out[d.id] = q.id; taken[d.id] = true; });
      if (depthTo(q, c) > 25) { // he is past the line: someone deep comes down too
        var safe = cover.filter(function (d) { return d.role === SAFETY && !taken[d.id]; }).sort(function (a, b) { return dist(a, q) - dist(b, q); })[0];
        if (safe) { out[safe.id] = q.id; taken[safe.id] = true; }
      }
    }
    var pool = cover.filter(function (d) { return !taken[d.id]; });
    var order = receivers.slice().sort(function (a, b) { return depthTo(b, c) - depthTo(a, c); });
    order.forEach(function (r) {
      var deep = depthTo(r, c) >= 140, best = null, bestCost = 1e9;
      pool.forEach(function (d) {
        if (taken[d.id]) return;
        var cost = dist(d, r);
        if (d.role === BACKER && deep) cost += 110;          // backers stay out of deep races
        if (d.role === SAFETY && !deep) cost += 50;          // safeties help over the top
        if (d.role === CORNER && depthTo(r, c) < 60 && Math.abs(r.y - c.scrimY) < 70) cost += 40; // inside targets belong to backers
        if (c.last && c.last[d.id] === r.id) cost -= 45;     // stick with what you had unless it is clearly wrong
        if (cost < bestCost) { bestCost = cost; best = d; }
      });
      if (best) { out[best.id] = r.id; taken[best.id] = true; covered[r.id] = best; }
    });
    /* Whoever is left helps: over the top of the deepest, under the loosest. */
    var spare = pool.filter(function (d) { return !taken[d.id]; });
    spare.sort(function (a, b) { return (a.role === SAFETY ? 0 : 1) - (b.role === SAFETY ? 0 : 1); });
    spare.forEach(function (d) {
      var pick = null, score = -1e9;
      order.forEach(function (r) {
        var cb = covered[r.id], gap = cb ? dist(cb, r) : 400, s = d.role === SAFETY ? depthTo(r, c) * 0.6 + gap * 0.4 : gap - dist(d, r) * 0.5;
        if (s > score) { score = s; pick = r; }
      });
      if (pick) out[d.id] = pick.id;
    });
    return out;
  }

  var QBDefense = { optionCover: optionCover, optionShare: optionShare, adjust: adjust, runShare: runShare, sneakTarget: sneakTarget, cover: cover };
  root.QBDefense = QBDefense;
  if (typeof module !== "undefined" && module.exports) module.exports = QBDefense;
})(typeof window !== "undefined" ? window : globalThis);

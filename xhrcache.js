/* The game re-reads its static text files with blocking requests every time a match starts (names, uniforms, file checks).
   Each one stalls the page for a network round trip, so the first answer is kept and reused. Must load before the game. */
(function () {
  "use strict";
  if (!window.XMLHttpRequest) return;
  var P = XMLHttpRequest.prototype, open = P.open, send = P.send, cache = {};
  P.open = function (method, url, async) {
    this.__qx = { m: String(method).toUpperCase(), u: String(url), a: async !== false };
    return open.apply(this, arguments);
  };
  P.send = function (body) {
    var q = this.__qx;
    if (q && !q.a && (q.m === "GET" || q.m === "HEAD") && !body && /(^|\/)html5game\//.test(q.u) && !(q.m === "GET" && /savedata|optiondata/.test(q.u))) {
      var key = q.m + " " + q.u, hit = cache[key];
      if (hit) {
        Object.defineProperties(this, {
          readyState: { value: 4, configurable: true }, status: { value: hit.s, configurable: true }, statusText: { value: hit.t, configurable: true },
          responseText: { value: hit.r, configurable: true }, response: { value: hit.r, configurable: true }
        });
        return;
      }
      send.apply(this, arguments);
      try { cache[key] = { s: this.status, t: this.statusText, r: q.m === "GET" ? this.responseText : "" }; } catch (e) {}
      return;
    }
    return send.apply(this, arguments);
  };
})();

/* QB Career: sharing. A text summary card of the career and a save code (compressed JSON, base64) you can paste into
   another browser. Import replaces the state object in place and validates the shape. */
(function (root) {
  "use strict";
  var PREFIX = "BRB2.";
  function lzw(str) {
    var d = {}, out = [], p = "", c, next = 256, i;
    for (i = 0; i < 256; i++) d[String.fromCharCode(i)] = i;
    var u = unescape(encodeURIComponent(str));
    for (i = 0; i < u.length; i++) {
      c = u.charAt(i);
      if (d.hasOwnProperty(p + c)) p += c;
      else { out.push(d[p]); d[p + c] = next++; p = c; }
    }
    if (p !== "") out.push(d[p]);
    return out;
  }
  function unlzw(codes) {
    var d = [], i, w, k, entry, out = "", next = 256;
    for (i = 0; i < 256; i++) d[i] = String.fromCharCode(i);
    w = d[codes[0]];
    if (w === undefined) throw new Error("bad code");
    out = w;
    for (i = 1; i < codes.length; i++) {
      k = codes[i];
      if (d[k] !== undefined) entry = d[k];
      else if (k === next) entry = w + w.charAt(0);
      else throw new Error("bad code");
      out += entry;
      d[next++] = w + entry.charAt(0);
      w = entry;
    }
    return decodeURIComponent(escape(out));
  }
  function b64(bytes) {
    var s = "", i; for (i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return (typeof btoa === "function" ? btoa(s) : Buffer.from(s, "binary").toString("base64")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unb64(t) {
    t = t.replace(/-/g, "+").replace(/_/g, "/"); while (t.length % 4) t += "=";
    var s = typeof atob === "function" ? atob(t) : Buffer.from(t, "base64").toString("binary"), a = [], i;
    for (i = 0; i < s.length; i++) a.push(s.charCodeAt(i));
    return a;
  }
  function bits(n) { var b = 1; while (n >> b) b++; return b; }
  /* codes are packed with just enough bits for the dictionary size at that point */
  function pack(codes) {
    var bytes = [], acc = 0, n = 0;
    codes.forEach(function (c, i) {
      var w = bits(256 + i);
      acc = acc * Math.pow(2, w) + c; n += w;
      while (n >= 8) { n -= 8; var p = Math.pow(2, n); bytes.push(Math.floor(acc / p) & 255); acc = acc % p; }
    });
    if (n) bytes.push((acc * Math.pow(2, 8 - n)) & 255);
    return bytes;
  }
  function unpack(bytes) {
    var codes = [], acc = 0, n = 0, pos = 0, i = 0;
    for (;;) {
      var w = bits(256 + i);
      while (n < w && pos < bytes.length) { acc = acc * 256 + bytes[pos++]; n += 8; }
      if (n < w) break;
      n -= w; var p = Math.pow(2, n);
      codes.push(Math.floor(acc / p)); acc = acc % p; i++;
    }
    return codes;
  }
  function encode(s) {
    var c = {}, k; for (k in s) c[k] = s[k];
    c.inbox = []; c.mailOpen = 0; /* mail is the biggest part and not worth carrying */
    return PREFIX + b64(pack(lzw(JSON.stringify(c))));
  }
  /* returns { ok, state, error } */
  function decode(code) {
    try {
      code = String(code || "").replace(/\s+/g, "");
      if (code.indexOf(PREFIX) !== 0) return { ok: false, error: "That does not look like a save code." };
      var codes = unpack(unb64(code.slice(PREFIX.length)));
      if (!codes.length) return { ok: false, error: "The code is cut off or damaged." };
      var st = JSON.parse(unlzw(codes));
      if (!st || typeof st !== "object" || st.v !== 1 || typeof st.phase !== "string" || !st.name || typeof st.rs !== "number") return { ok: false, error: "That save is not from this game." };
      return { ok: true, state: st };
    } catch (e) { return { ok: false, error: "The code is cut off or damaged." }; }
  }
  /* summary: info is built by the engine: { name, level, line, rows: [[k,v]], awards: [] } */
  function card(info) {
    var L = [];
    L.push("=== " + info.name + " ===");
    L.push(info.line);
    (info.rows || []).forEach(function (r) { L.push(r[0] + ": " + r[1]); });
    if (info.awards && info.awards.length) L.push("Honors: " + info.awards.join(", "));
    L.push("Made in Better Retro Bowl");
    return L.join("\n");
  }
  var QBShare = { encode: encode, decode: decode, card: card, PREFIX: PREFIX };
  root.QBShare = QBShare;
  if (typeof module !== "undefined" && module.exports) module.exports = QBShare;
})(typeof window !== "undefined" ? window : globalThis);

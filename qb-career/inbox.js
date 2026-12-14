/* QB Career: the inbox. News, recruiting letters, record notices and life updates arrive as mail
   instead of bullet lists. Pure rules, no DOM, lives in s.inbox so older saves migrate with [] . */
(function (root) {
  "use strict";
  var CAP = 60;

  function box(s) { if (!s.inbox) s.inbox = []; return s.inbox; }
  function stamp(s) {
    var yr = s.calYear || "", wk = s.market ? (s.market.kind === "hs" ? "Recruiting" : "Portal") : (s.season && s.week !== undefined ? "Week " + (s.week + 1) : "");
    return String(yr + " " + wk).trim();
  }
  /* kind: news, recruit, record, life, game, school */
  function mail(s, from, subject, body, kind) {
    var b = box(s);
    s.mailId = (s.mailId || 0) + 1;
    b.unshift({ id: s.mailId, label: stamp(s), from: from, subject: subject, body: body || "", read: false, kind: kind || "news" });
    if (b.length > CAP) { // drop the oldest read mail first, then the oldest
      var i = b.length - 1;
      while (i >= 0 && !b[i].read) i--;
      b.splice(i >= 0 ? i : b.length - 1, 1);
    }
  }
  function unread(s) { return box(s).filter(function (m) { return !m.read; }).length; }
  function find(s, id) { return box(s).filter(function (m) { return String(m.id) === String(id); })[0]; }
  function open(s, id) { var m = find(s, id); if (m) { m.read = true; s.mailOpen = s.mailOpen === m.id ? 0 : m.id; } }
  function del(s, id) { s.inbox = box(s).filter(function (m) { return String(m.id) !== String(id); }); if (String(s.mailOpen) === String(id)) s.mailOpen = 0; }
  function readAll(s) { box(s).forEach(function (m) { m.read = true; }); }
  function clearRead(s) { s.inbox = box(s).filter(function (m) { return !m.read; }); s.mailOpen = 0; }
  /* First sentence makes the subject. */
  function subjectOf(text) { var t = String(text).split(/(?<=[.!?])\s/)[0]; return t.length > 48 ? t.slice(0, 45) + "..." : t; }

  var QBInbox = { mail: mail, unread: unread, open: open, del: del, readAll: readAll, clearRead: clearRead, list: box, subjectOf: subjectOf, CAP: CAP };
  root.QBInbox = QBInbox;
  if (typeof module !== "undefined" && module.exports) module.exports = QBInbox;
})(typeof window !== "undefined" ? window : globalThis);

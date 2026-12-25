/* QB Career: story mode. An optional thread of scenes through high school, college and the pros.
   State: s.story = { on, done: {id: choiceIndex}, f: {flags} }. Off by default ("Story mode" on the create screen).
   Every scene is fired from the state (level, year, record, depth chart), so it works on any save. All names are made up. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.QBStory = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var FRIENDS = ["Marcus Vale", "Dre Holloway", "Cole Brannigan", "Jamal Pruitt", "Eli Navarro", "Tobias Reed"];
  var COACHES = ["Coach Reyes", "Coach Dunmore", "Coach Whitlock", "Coach Alvarado"];
  var RIVALS = ["Tyler Brandt", "Ryan Kessler", "Brock Halvorsen", "Wes Delacroix"];

  function hash(s) { return Math.abs((s.rs | 0) * 2654435761 % 4294967296); }
  function cast(s) {
    var h = hash(s);
    return { friend: FRIENDS[h % FRIENDS.length], coach: COACHES[(h >> 3) % COACHES.length], rival: RIVALS[(h >> 6) % RIVALS.length] };
  }
  function ensure(s) {
    if (!s.story) s.story = { on: false, done: {}, f: {} };
    if (!s.story.done) s.story.done = {}; if (!s.story.f) s.story.f = {};
    return s.story;
  }
  function isHS(s) { return !!(s.market && s.market.kind === "hs" && s.level === "college" && !s.school); }
  function college(s) { return s.level === "college" && !!s.school; }
  function pro(s) { return s.level === "nfl" && s.teamUid !== undefined && !!s.contract; }
  function games(s) { return s.market && s.market.season ? s.market.season.g || 0 : 0; }

  /* Each scene: id, when(s), title, text(s,c) -> string, options: [{ label, fx, flag, after }]. */
  var SCENES = [
    { id: "hs_open", when: function (s) { return isHS(s); }, title: "Friday Night Lights",
      text: function (s, c) { return "The lights over " + (s.hs ? s.hs.name : "the field") + " flick on for your senior year. Your best friend " + c.friend + ", your top receiver, finds you at the fence after practice. \"Whatever happens this year, we do it together. What are we playing for?\""; },
      options: [
        { label: "\"To prove everyone wrong.\"", fx: { char: 3, acc: 1 }, flag: "chip", after: "You carry a chip on your shoulder into every snap." },
        { label: "\"For this town.\"", fx: { pop: 6, char: 4 }, flag: "town", after: "The whole town turns out for you on Fridays." },
        { label: "\"To get out of here.\"", fx: { stock: 0, pop: 3, iq: 1 }, flag: "out", after: "Hungry. Every scout in the stands feels it." }] },
    { id: "hs_mid", when: function (s) { return isHS(s) && games(s) >= 4; }, title: "Film Room, Friday Morning",
      text: function (s, c) { return c.friend + " texts you at 6 AM: he has a chance to go work out at a college camp this weekend, and wants you to come, but it falls on the night before a big game. Your head coach would rather you rest."; },
      options: [
        { label: "Go to the camp", fx: { pop: 7, energy: -15, acc: 1 }, flag: "camp", after: "You get your reps in front of coaches. You are tired Friday, but they remember your name." },
        { label: "Stay home and rest", fx: { energy: 12, trust: 0, char: 2 }, flag: "stay", after: "Coach nods his approval. " + "Your friend goes without you." },
        { label: "Bring the team along", fx: { char: 5, team: 6, energy: -8 }, flag: "team", after: "A van full of teammates and half your offense. Great for the locker room." }] },
    { id: "hs_end", when: function (s) { return college(s) && s.year === 1 && !!s.school; }, title: "Leaving Home",
      text: function (s, c) { return "Your truck is packed. " + c.friend + " is staying behind to play a different sport, the town painted your name on the water tower, and your parents hover at the door. You are about to be a small fish in a very big pond at " + s.school.name + "."; },
      options: [
        { label: "Promise to come home often", fx: { char: 3, energy: 6 }, flag: "home", after: "You wave until the driveway is out of sight." },
        { label: "Don't look back", fx: { iq: 1, char: -2 }, flag: "back", after: "You are all in from day one." }] },
    { id: "col_gap", when: function (s) { return college(s) && s.year === 1 && s.phase === "week" && s.season && (s.season.w + s.season.l) >= 2 && !s.starter; }, title: "The Meeting",
      text: function (s, c) { return c.coach + " calls you in. \"Everyone in this room was a star. The speed of the game is different, and you are not there yet. I can't hand you a job, so tell me how you want to go about this.\""; },
      options: [
        { label: "\"I'll outwork everyone.\"", fx: { energy: -10, acc: 1, iq: 1, trust: 2 }, flag: "grind", after: "He grins. \"We'll see.\"" },
        { label: "\"Teach me the playbook.\"", fx: { iq: 2, trust: 3 }, flag: "book", after: "He hands you a binder thick enough to stop a door." },
        { label: "\"I belong on the field.\"", fx: { pop: 3, trust: -3 }, flag: "bold", after: "He doesn't love the attitude, but remembers it." }] },
    { id: "col_rival", when: function (s) { return college(s) && s.year >= 2 && s.rival; }, title: "The Other Quarterback",
      text: function (s, c) { return s.rival.name + " is not your enemy, and he is not your friend either. After practice he offers his hand: \"Whoever wins this job, the team wins. I'll tell you what I see in the cover-2 if you tell me what you see in the blitz.\""; },
      options: [
        { label: "Shake and trade notes", fx: { iq: 2, char: 4, team: 5 }, flag: "ally", after: "Two competitors, one shared notebook." },
        { label: "Keep your notes to yourself", fx: { trust: 2, char: -2, acc: 1 }, flag: "lone", after: "You don't owe him anything." }] },
    { id: "col_slump", when: function (s) { return college(s) && s.season && s.season.l >= 3 && s.season.l > s.season.w; }, title: "Rock Bottom",
      text: function (s, c) { return "Another loss. The locker room is quiet, and somebody has started the rumor that the coaching staff is on the hot seat. " + c.friend + " calls: \"The town still believes in you.\""; },
      options: [
        { label: "Call a players-only meeting", fx: { char: 5, team: 6, energy: -8 }, flag: "leader", after: "Not a speech, just the truth. It lands." },
        { label: "Extra film, alone", fx: { iq: 2, energy: -6 }, flag: "film", after: "You find the tell in their coverage on page 4." },
        { label: "Take a day off the grind", fx: { energy: 18, char: 1 }, flag: "rest", after: "Sometimes you need to breathe." }] },
    { id: "col_dad", when: function (s) { return college(s) && s.year >= 3 && (s.phase === "offseason" || s.phase === "combine"); }, title: "A Call From Home",
      text: function (s, c) { return "Your dad calls on a Sunday. He does not usually call on Sundays. \"I don't care if you declare or stay. I just want you to know I was in the stands for all of it, and I'd have been there for none of it. Do what is right for you.\""; },
      options: [
        { label: "\"I'm chasing the league.\"", fx: { stock: 0.2, char: 2, iq: 1 }, flag: "chase", after: "He goes quiet, then: \"Then go get it.\"" },
        { label: "\"I'll take another year.\"", fx: { char: 4, grades: 3, energy: 6 }, flag: "stayc", after: "\"Smart. Take your time.\"" }] },
    { id: "pro_open", when: function (s) { return pro(s) && s.year === 1; }, title: "Rookie Year",
      text: function (s, c) { return "The locker room is a place you have to earn. " + (s.rival ? s.rival.name : "The veteran") + " has been the starter for years, and he's watching you. You have a choice about how to spend your first month."; },
      options: [
        { label: "Be the first in, last out", fx: { energy: -10, iq: 2, trust: 3, char: 2 }, flag: "grind", after: "Within a week the equipment guys are asking you to sleep at the facility." },
        { label: "Study the vet's every move", fx: { iq: 3, trust: 2 }, flag: "study", after: "You learn why he is the starter. It is not his arm." },
        { label: "Show the staff what you can do", fx: { pop: 5, trust: 1, acc: 1, energy: -6 }, flag: "show", after: "A couple of seeds land in the red zone drills. The OC scribbles something." }] },
    { id: "pro_start", when: function (s) { return pro(s) && s.starter && s.year >= 1; }, title: "Your Name On The Board",
      text: function (s, c) { return "You jog out of the tunnel as the starter. Your name is stenciled above a locker, and it is a long way from a Friday night in " + (s.hs ? s.hs.name : "your town") + ". " + c.friend + " texted you a picture of the water tower."; },
      options: [
        { label: "Soak it in", fx: { pop: 6, energy: 6 }, flag: "soak", after: "You will remember this forever." },
        { label: "Get back to work", fx: { iq: 1, acc: 1, char: 2 }, flag: "work", after: "Nothing is promised. You know that better than anyone." }] },
    { id: "pro_vet", when: function (s) { return pro(s) && s.year >= 4 && s.starter; }, title: "Legacy",
      text: function (s, c) { return "A rookie quarterback walks into the film room and asks you how you do it. You remember being him. What do you tell him?"; },
      options: [
        { label: "Show him everything", fx: { char: 6, team: 4, pop: 4 }, flag: "mentor", after: "You make a friend, a rival, and maybe a successor." },
        { label: "Make him earn it", fx: { trust: 3, char: -1 }, flag: "tough", after: "That is how you learned it." }] }
  ];

  function view(s, q, btn) {
    var c = cast(s), sc = byId(q.id);
    return { title: sc.title, blocks: [{ t: "heading", text: "Story" }, { t: "text", text: sc.text(s, c) }, { t: "choices", items: sc.options.map(function (o, i) { return btn("story:" + i, o.label); }) }], actions: [] };
  }
  function byId(id) { for (var i = 0; i < SCENES.length; i++) if (SCENES[i].id === id) return SCENES[i]; return null; }

  /* Queues at most one scene each time it is called, and only when nothing else is waiting on a decision. */
  function tick(s) {
    var st = ensure(s);
    if (!st.on || !s.name || s.pending) return;
    if (s.queue.some(function (q) { return q.k === "story"; })) return;
    for (var i = 0; i < SCENES.length; i++) {
      var sc = SCENES[i];
      if (st.done[sc.id] !== undefined) continue;
      var ok = false;
      try { ok = sc.when(s); } catch (e) { ok = false; }
      if (!ok) continue;
      st.done[sc.id] = -1; // fired, not answered yet
      s.queue.push({ k: "story", id: sc.id });
      return;
    }
    if (s.phase === "retired" && !st.done.epilogue) {
      st.done.epilogue = 0;
      var c = cast(s), f = st.f;
      var bits = [];
      if (f.chip) bits.push("the chip on your shoulder never left"); if (f.town) bits.push("you never stopped playing for the town"); if (f.out) bits.push("you got out, exactly as you said you would");
      if (f.ally) bits.push(s.rival && s.rival.name ? "the notebook you traded stayed in your locker for years" : "you shared the notebook");
      if (s.life && s.life.keeps && s.life.keeps.length) bits.push("you kept " + s.life.keeps[s.life.keeps.length - 1].text.replace(/\.$/, "").replace(/^./, function (x) { return x.toLowerCase(); }));
      if (f.mentor) bits.push("you left the next quarterback better than you found him");
      s.queue.push({ k: "msg", title: "Epilogue", blocks: [{ t: "big", text: (s.name.first + " " + s.name.last).toUpperCase(), tone: "gold" },
        { t: "text", text: "Looking back, " + (bits.length ? bits.join(", and ") : "it was a good run") + ". " + c.friend + " still has the picture of the water tower." }] });
    }
  }

  function choose(s, head, i, applyFx) {
    var sc = byId(head.id), o = sc && sc.options[i], st = ensure(s);
    if (!o) return false;
    s.queue.shift();
    st.done[sc.id] = i; if (o.flag) st.f[o.flag] = 1;
    applyFx(s, o.fx || {});
    if (o.after) s.queue.unshift({ k: "msg", title: sc.title, blocks: [{ t: "text", text: o.after }] });
    return true;
  }

  return { ensure: ensure, tick: tick, view: view, choose: choose, SCENES: SCENES, cast: cast };
});

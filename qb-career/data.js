/* QB Career: static data (colleges, NFL teams, interviews, events). */
(function (root) {
  "use strict";

  // name, tla, prestige 1-5, academic difficulty 1-5, primary, secondary
  var COLLEGES = [
    ["Alabama", "BAMA", 5, 3, "#9e1b32", "#ffffff"],
    ["Georgia", "UGA", 5, 3, "#ba0c2f", "#bcbec0"],
    ["Ohio State", "OSU", 5, 3, "#bb0000", "#bbbbbb"],
    ["Michigan", "MICH", 5, 4, "#00274c", "#ffcb05"],
    ["Texas", "TEX", 5, 3, "#bf5700", "#ffffff"],
    ["Clemson", "CLEM", 5, 3, "#f56600", "#522d80"],
    ["Oregon", "ORE", 5, 3, "#154733", "#fee123"],
    ["Notre Dame", "ND", 5, 5, "#0c2340", "#c99700"],
    ["LSU", "LSU", 4, 2, "#461d7c", "#fdd023"],
    ["Oklahoma", "OU", 4, 2, "#841617", "#fdf9d8"],
    ["USC", "USC", 4, 4, "#990000", "#ffcc00"],
    ["Penn State", "PSU", 4, 3, "#041e42", "#ffffff"],
    ["Florida State", "FSU", 4, 2, "#782f40", "#ceb888"],
    ["Tennessee", "TENN", 4, 2, "#ff8200", "#ffffff"],
    ["Miami", "MIA", 4, 3, "#005030", "#f47321"],
    ["Texas A&M", "TAMU", 4, 3, "#500000", "#ffffff"],
    ["Ole Miss", "MISS", 4, 2, "#14213d", "#ce1126"],
    ["Washington", "WASH", 4, 4, "#4b2e83", "#b7a57a"],
    ["Auburn", "AUB", 3, 2, "#0c2340", "#e87722"],
    ["Wisconsin", "WIS", 3, 4, "#c5050c", "#ffffff"],
    ["Utah", "UTAH", 3, 3, "#cc0000", "#ffffff"],
    ["TCU", "TCU", 3, 3, "#4d1979", "#ffffff"],
    ["UCLA", "UCLA", 3, 4, "#2d68c4", "#f2a900"],
    ["Stanford", "STAN", 3, 5, "#8c1515", "#ffffff"],
    ["Virginia Tech", "VT", 3, 3, "#630031", "#cf4420"],
    ["Louisville", "LOU", 3, 2, "#ad0000", "#000000"],
    ["Iowa", "IOWA", 3, 3, "#111111", "#ffcd00"],
    ["Kansas State", "KSU", 3, 2, "#512888", "#ffffff"],
    ["Baylor", "BAY", 3, 3, "#154734", "#ffb81c"],
    ["Northwestern", "NW", 2, 5, "#4e2a84", "#ffffff"],
    ["Duke", "DUKE", 2, 5, "#003087", "#ffffff"],
    ["Vanderbilt", "VAN", 2, 5, "#111111", "#866d4b"],
    ["Boise State", "BSU", 2, 2, "#0033a0", "#d64309"],
    ["Syracuse", "SYR", 2, 3, "#f76900", "#000e54"],
    ["Houston", "HOU", 2, 2, "#c8102e", "#ffffff"],
    ["Memphis", "MEM", 2, 2, "#003087", "#898d8d"],
    ["San Diego State", "SDSU", 2, 2, "#a6192e", "#111111"],
    ["Purdue", "PUR", 2, 4, "#111111", "#cfb991"],
    ["Fresno State", "FRES", 2, 2, "#db0032", "#002e6d"],
    ["Toledo", "TOL", 1, 2, "#15397f", "#ffda00"],
    ["Wyoming", "WYO", 1, 2, "#492f24", "#ffc425"],
    ["North Dakota State", "NDSU", 1, 2, "#005643", "#ffc72a"],
    ["James Madison", "JMU", 1, 2, "#450084", "#cbb677"],
    ["Western Michigan", "WMU", 1, 2, "#6c4023", "#b5a167"],
    ["Marshall", "MRSH", 1, 1, "#00b140", "#ffffff"],
    ["Eastern Washington", "EWU", 1, 1, "#a10022", "#111111"],
    ["Harvard", "HARV", 1, 5, "#a51c30", "#ffffff"],
    ["Samford", "SAM", 1, 3, "#005485", "#c8102e"],
    ["Idaho", "IDHO", 1, 1, "#b18e5f", "#111111"],
    ["Maine", "ME", 1, 2, "#003263", "#b0d7ff"]
  ].map(function (c) {
    return { name: c[0], tla: c[1], prestige: c[2], academics: c[3], c1: c[4], c2: c[5], tier: "d1" };
  });

  /* Division II and junior colleges. Prestige is within their own level (1-5). */
  var LOWER = [
    ["Grand Valley State", "GVSU", 4, 3, "#0065a4", "#111111", "d2"],
    ["Ferris State", "FERR", 3, 2, "#c8102e", "#ffb81c", "d2"],
    ["Saginaw Valley State", "SVSU", 2, 2, "#c8102e", "#003b71", "d2"],
    ["Northern Michigan", "NMU", 2, 2, "#046a38", "#ffc72c", "d2"],
    ["Ashland", "ASH", 2, 3, "#5c2d91", "#ffc72c", "d2"],
    ["Wayne State", "WSU", 1, 3, "#0c5449", "#ffc72c", "d2"],
    ["Pittsburg State", "PITT", 4, 2, "#a6192e", "#ffc72c", "d2"],
    ["Northwest Missouri State", "NWMS", 4, 2, "#046a38", "#ffffff", "d2"],
    ["Central Missouri", "UCM", 3, 2, "#c8102e", "#111111", "d2"],
    ["Washburn", "WBU", 2, 2, "#0033a0", "#ffffff", "d2"],
    ["Emporia State", "EMP", 2, 2, "#c8102e", "#111111", "d2"],
    ["Nebraska-Kearney", "UNK", 1, 2, "#0b3a73", "#f5a800", "d2"],
    ["Slippery Rock", "SRU", 3, 3, "#046a38", "#ffffff", "d2"],
    ["Indiana (PA)", "IUP", 3, 3, "#990000", "#111111", "d2"],
    ["Shepherd", "SHEP", 3, 3, "#0033a0", "#c8102e", "d2"],
    ["West Chester", "WCU", 2, 3, "#4f2d7f", "#ffffff", "d2"],
    ["California (PA)", "CALU", 1, 3, "#c8102e", "#111111", "d2"],
    ["Kutztown", "KUTZ", 1, 3, "#8a1538", "#111111", "d2"],
    ["Angelo State", "ANGL", 3, 2, "#0033a0", "#ffc72c", "d2"],
    ["West Texas A&M", "WTAM", 3, 2, "#c8102e", "#ffffff", "d2"],
    ["Midwestern State", "MWSU", 2, 2, "#8a1538", "#ffc72c", "d2"],
    ["Western New Mexico", "WNMU", 1, 2, "#4f2d7f", "#ffc72c", "d2"],
    ["Eastern New Mexico", "ENMU", 1, 2, "#046a38", "#ffc72c", "d2"],
    ["UT Permian Basin", "UTPB", 1, 2, "#e87722", "#111111", "d2"],
    ["East Mississippi CC", "EMCC", 4, 1, "#0033a0", "#ffc72c", "juco"],
    ["Northwest Mississippi CC", "NWCC", 3, 1, "#c8102e", "#111111", "juco"],
    ["Itawamba CC", "ICC", 3, 1, "#0033a0", "#c8102e", "juco"],
    ["Mississippi Gulf Coast CC", "MGCC", 2, 1, "#046a38", "#ffc72c", "juco"],
    ["Hinds CC", "HIND", 2, 1, "#0033a0", "#c8102e", "juco"],
    ["Jones College", "JONE", 1, 1, "#046a38", "#ffffff", "juco"],
    ["Garden City CC", "GCCC", 3, 1, "#c8102e", "#ffc72c", "juco"],
    ["Hutchinson CC", "HUTCH", 3, 1, "#c8102e", "#ffffff", "juco"],
    ["Butler CC", "BUTL", 2, 1, "#0033a0", "#ffc72c", "juco"],
    ["Fort Scott CC", "FSCC", 2, 1, "#4f2d7f", "#ffc72c", "juco"],
    ["Independence CC", "INDY", 1, 1, "#046a38", "#ffffff", "juco"],
    ["Coffeyville CC", "COFF", 1, 1, "#c8102e", "#111111", "juco"]
  ].map(function (c) {
    return { name: c[0], tla: c[1], prestige: c[2], academics: c[3], c1: c[4], c2: c[5], tier: c[6] };
  });
  LOWER.forEach(function (c) { COLLEGES.push(c); });

  /* Levels of college football. shift: how much weaker the teams are than Division I.
     need: how much less a school asks of a recruit. stock: draft stock lost for playing there. */
  var TIERS = {
    d1: { id: "d1", name: "Division I", short: "D1", games: 12, field: 12, bye: 4, poll: "Top 25", shift: 0, need: 0, stock: 0, nil: 1, bowl: 6,
      rounds: ["Playoff First Round", "Playoff Quarterfinal", "Playoff Semifinal", "National Championship"] },
    d2: { id: "d2", name: "Division II", short: "D2", games: 11, field: 8, bye: 0, poll: "D2 Poll", shift: 10, need: 6, stock: 11, nil: 0.3, bowl: 6,
      rounds: ["Playoff Quarterfinal", "Playoff Semifinal", "D2 National Championship"] },
    juco: { id: "juco", name: "Junior College", short: "JUCO", games: 10, field: 4, bye: 0, poll: "JUCO Poll", shift: 15, need: 11, stock: 17, nil: 0.1, bowl: 5,
      rounds: ["JUCO Semifinal", "JUCO National Championship"] }
  };

  var CONFERENCES = {
    "SEC": ["Alabama", "Georgia", "LSU", "Tennessee", "Auburn", "Ole Miss", "Texas A&M", "Texas", "Oklahoma", "Vanderbilt"],
    "Big Ten": ["Ohio State", "Michigan", "Penn State", "Wisconsin", "Iowa", "Northwestern", "Purdue", "Oregon", "Washington", "UCLA", "USC"],
    "ACC": ["Clemson", "Florida State", "Miami", "Virginia Tech", "Louisville", "Duke", "Syracuse", "Stanford", "Notre Dame"],
    "Big 12": ["Utah", "TCU", "Kansas State", "Baylor", "Houston", "Memphis"],
    "Mountain": ["Boise State", "San Diego State", "Fresno State", "Wyoming", "Idaho", "Eastern Washington"],
    "Eastern": ["Toledo", "Western Michigan", "Marshall", "James Madison", "North Dakota State", "Harvard", "Samford", "Maine"],
    "GLIAC": ["Grand Valley State", "Ferris State", "Saginaw Valley State", "Northern Michigan", "Ashland", "Wayne State"],
    "MIAA": ["Pittsburg State", "Northwest Missouri State", "Central Missouri", "Washburn", "Emporia State", "Nebraska-Kearney"],
    "PSAC": ["Slippery Rock", "Indiana (PA)", "Shepherd", "West Chester", "California (PA)", "Kutztown"],
    "Lone Star": ["Angelo State", "West Texas A&M", "Midwestern State", "Western New Mexico", "Eastern New Mexico", "UT Permian Basin"],
    "MACJC": ["East Mississippi CC", "Northwest Mississippi CC", "Itawamba CC", "Mississippi Gulf Coast CC", "Hinds CC", "Jones College"],
    "Jayhawk": ["Garden City CC", "Hutchinson CC", "Butler CC", "Fort Scott CC", "Independence CC", "Coffeyville CC"]
  };
  Object.keys(CONFERENCES).forEach(function (conf) {
    COLLEGES.forEach(function (c) { if (CONFERENCES[conf].indexOf(c.name) >= 0) c.conf = conf; });
  });

  var RIVALS = {
    "Alabama": "Auburn", "Auburn": "Alabama", "Michigan": "Ohio State", "Ohio State": "Michigan",
    "Texas": "Oklahoma", "Oklahoma": "Texas", "USC": "Notre Dame", "Notre Dame": "USC",
    "Florida State": "Miami", "Miami": "Florida State", "Clemson": "Louisville", "UCLA": "USC",
    "Washington": "Oregon", "Oregon": "Washington", "Ole Miss": "LSU", "LSU": "Ole Miss",
    "Stanford": "UCLA", "Wisconsin": "Iowa", "Iowa": "Wisconsin", "Harvard": "Maine",
    "North Dakota State": "Idaho", "Idaho": "Eastern Washington", "Eastern Washington": "Idaho",
    "Grand Valley State": "Ferris State", "Ferris State": "Grand Valley State", "Pittsburg State": "Northwest Missouri State",
    "Northwest Missouri State": "Pittsburg State", "Slippery Rock": "Indiana (PA)", "Indiana (PA)": "Slippery Rock",
    "East Mississippi CC": "Northwest Mississippi CC", "Northwest Mississippi CC": "East Mississippi CC",
    "Garden City CC": "Hutchinson CC", "Hutchinson CC": "Garden City CC"
  };

  // uid matches html5game/Teams.txt so NFL games use the real in-game uniforms.
  // uid, name, tla, conference, division, offense, defense
  var NFL = [
    [0, "Buffalo", "BUF", 0, 0, 7, 7], [1, "Miami", "MIA", 0, 0, 4, 7], [2, "New England", "N.E", 0, 0, 8, 8], [3, "New York J", "NYJ", 0, 0, 3, 5],
    [4, "Denver", "DEN", 0, 1, 5, 8], [5, "Kansas City", "K.C", 0, 1, 10, 5], [6, "Los Angeles C", "LAC", 0, 1, 7, 5], [7, "Las Vegas", "L.V", 0, 1, 8, 4],
    [8, "Baltimore", "BAL", 0, 2, 7, 10], [9, "Cincinnati", "CIN", 0, 2, 7, 5], [10, "Cleveland", "CLE", 0, 2, 9, 8], [11, "Pittsburgh", "PIT", 0, 2, 7, 9],
    [12, "Houston", "HOU", 0, 3, 2, 2], [13, "Indianapolis", "IND", 0, 3, 5, 7], [14, "Jacksonville", "JAC", 0, 3, 3, 4], [15, "Tennessee", "TEN", 0, 3, 8, 6],
    [16, "Dallas", "DAL", 1, 0, 9, 5], [17, "New York G", "NYG", 1, 0, 6, 6], [18, "Philadelphia", "PHI", 1, 0, 4, 6], [19, "Washington", "WAS", 1, 0, 5, 9],
    [20, "Arizona", "ARI", 1, 1, 5, 5], [21, "Los Angeles R", "LAR", 1, 1, 9, 7], [22, "San Francisco", "S.F", 1, 1, 9, 6], [23, "Seattle", "SEA", 1, 1, 6, 4],
    [24, "Chicago", "CHI", 1, 2, 4, 7], [25, "Detroit", "DET", 1, 2, 2, 3], [26, "Green Bay", "G.B", 1, 2, 10, 8], [27, "Minnesota", "MIN", 1, 2, 6, 10],
    [28, "Atlanta", "ATL", 1, 3, 4, 3], [29, "Carolina", "CAR", 1, 3, 3, 5], [30, "New Orleans", "N.O", 1, 3, 8, 7], [31, "Tampa Bay", "T.B", 1, 3, 10, 9]
  ].map(function (t) {
    return { uid: t[0], name: t[1], tla: t[2], conf: t[3], div: t[4], off: t[5], def: t[6] };
  });

  var FIRST_NAMES = ["Jace", "Tyler", "Marcus", "Cole", "Bryce", "Dillon", "Trey", "Caleb", "Jalen", "Hunter", "Mason", "Eli", "Drake", "Quinn", "Carson", "Malik", "Austin", "Brody", "Devin", "Garrett", "Isaiah", "Kyler", "Logan", "Micah", "Nolan", "Owen", "Peyton", "Reese", "Sawyer", "Tate", "Wyatt", "Zane"];
  var LAST_NAMES = ["Carter", "Brooks", "Hayes", "Sutton", "Maddox", "Ellison", "Whitaker", "Boone", "Delgado", "Foster", "Granger", "Holloway", "Irving", "Jennings", "Kincaid", "Lowery", "Mercer", "Nash", "Ortega", "Prescott", "Ramsey", "Slater", "Thorne", "Underwood", "Vance", "Whitfield", "Yates", "Barlow", "Cross", "Dunn", "Easton", "Frazier"];
  /* A longer list for names that must not repeat on one team: the first 32 are the original pool. */
  var LAST_POOL = LAST_NAMES.concat(["Abbott","Acosta","Aguilar","Alvarado","Arnold","Atkins","Avery","Bagley","Banks","Barrett","Bauer","Beck","Bender","Benson","Bernard","Blackwell","Boone","Bowen","Bradley","Briggs","Burke","Burton","Byrd","Cabrera","Calhoun","Carlisle","Carver","Chambers","Chapman","Church","Cole","Conley","Cooke","Crawford","Dalton","Daniels","Dawson","Decker","Dillard","Dixon","Doyle","Duffy","Eaton","Ellis","Estes","Farley","Fields","Finley","Fischer","Fleming","Foley","Fowler","Franklin","Gaines","Garner","Gentry","Gibbs","Gilbert","Glover","Goodwin","Grady","Gray","Greer","Gross","Hale","Hamilton","Hardin","Harlan","Hatfield","Haynes","Hendrix","Hobbs","Holland","Hooper","Houston","Hubbard","Hurley","Ingram","Jarvis","Keller","Kendall","Kirby","Lambert","Landry","Lawson","Leach","Lowe","Lyons","Mack","Maddox","Mann","Marsh","Maxwell","Mayfield","McCoy","Merritt","Monroe","Moody","Mullins","Nolan","Norris","Oakley","Osborne","Pace","Parrish","Payne","Pierce","Pruitt","Quinn","Ramsey","Reese","Rhodes","Rowe","Rush","Salinas","Sawyer","Shelton","Spencer","Stafford","Sutton","Tanner","Tate","Tillman","Trevino","Vaughn","Wade","Walsh","Weaver","Whitaker","Wiley","Winters","Yoder","Zimmer"].filter(function (n) { return LAST_NAMES.indexOf(n) < 0; }));

  var ARCHETYPES = [
    { id: "pocket", name: "Pocket Passer", desc: "Accurate and smart. Slow feet.", mod: { skill: 2, iq: 1, spd: -1, pow: -1 } },
    { id: "gun", name: "Gunslinger", desc: "Huge arm. Takes chances.", mod: { str: 2, pow: 1, skill: -1, iq: -2 } },
    { id: "dual", name: "Dual Threat", desc: "Runs like a back. Full run playbook.", mod: { spd: 2, pow: 1, skill: -1, str: -1 } },
    { id: "general", name: "Field General", desc: "Reads everything. Most audibles.", mod: { iq: 2, skill: 1, str: -1, spd: -1 } }
  ];

  var RECRUIT = [
    { stars: 1, name: "1 Star Long Shot", base: 43, pot: [66, 85], desc: "No offers. A big senior year or a junior college." },
    { stars: 2, name: "2 Star Walk-On", base: 49, pot: [72, 90], desc: "Nobody wants you. Yet." },
    { stars: 3, name: "3 Star Prospect", base: 57, pot: [76, 92], desc: "Solid. Must earn it." },
    { stars: 4, name: "4 Star Recruit", base: 65, pot: [83, 95], desc: "Highly rated." },
    { stars: 5, name: "5 Star Phenom", base: 72, pot: [88, 99], desc: "The next big thing." }
  ];

  var CLASSES = ["English 101", "College Math", "Kinesiology", "Intro Business", "Biology", "US History", "Psychology", "Public Speaking", "Economics", "Statistics", "Sports Media", "Sociology", "Marketing", "Nutrition", "Philosophy", "Accounting"];

  // Weekly planner. Each week you book three sessions and pick a game plan focus.
  var ACTIVITIES = {
    study: { name: "Study", desc: "Raises class grades", energy: -5, college: true },
    film: { name: "Film Room", desc: "XP, coach trust, sharper next game", energy: -5 },
    pass: { name: "Passing", desc: "Most XP, coach trust", energy: -9 },
    lift: { name: "Weights", desc: "XP, lower injury risk", energy: -10 },
    run: { name: "Speed", desc: "XP, more rushing yards", energy: -10 },
    rest: { name: "Rest", desc: "Big energy boost", energy: 22 },
    media: { name: "Media", desc: "Popularity", energy: -3 },
    scout: { name: "Scout Report", desc: "Learn how the opponent plays. Counter it for an edge", energy: -4, game: true },
    quick: { name: "Quick Release", desc: "XP. Beats blitz-happy defenses", energy: -8 },
    deep: { name: "Deep Ball", desc: "XP. Burns soft zones", energy: -9 },
    recv: { name: "Receiver Work", desc: "XP, receiver chemistry", energy: -7 },
    oline: { name: "Lunch With The Line", desc: "Line chemistry, a little XP", energy: -3 },
    ice: { name: "Ice And Physio", desc: "Energy back, heals injuries faster", energy: 12 },
    mentor: { name: "Mentor Session", desc: "XP and coach trust from a veteran", energy: -6 },
    mind: { name: "Visualization", desc: "Fewer interceptions next game", energy: 6 },
    scoutteam: { name: "Scout Team Reps", desc: "Practice squad: XP, trust, call-up chance", energy: -8, ps: true }
  };

  /* The game plan you carry into the week. Each beats some defenses and loses to others. */
  var FOCUS = {
    balanced: { name: "Balanced", desc: "No tilt either way" },
    auto: { name: "Follow The Report", desc: "Uses your scouting report. Needs a Scout Report session" },
    air: { name: "Air Raid", desc: "More yards through the air, more picks" },
    ground: { name: "Ground And Pound", desc: "More runs, safer ball" },
    short: { name: "Quick Game", desc: "Higher completion rate, shorter throws" },
    control: { name: "Ball Control", desc: "Protect the ball, fewer big plays" }
  };

  /* How an opponent plays this season. drill is the session that counters it. */
  var TRAITS = [
    { id: "blitz", name: "Blitz Happy", desc: "Sends the house. Get rid of it quickly.", drill: "quick", focus: "short", bad: "air" },
    { id: "zone", name: "Soft Zone", desc: "Sits back and gives up the deep ball.", drill: "deep", focus: "air", bad: "ground" },
    { id: "box", name: "Stacked Box", desc: "Nearly impossible to run on. Throw it.", drill: "pass", focus: "air", bad: "ground" },
    { id: "hawks", name: "Ball Hawks", desc: "Live off turnovers. Protect the ball.", drill: "mind", focus: "control", bad: "air" },
    { id: "soft", name: "Soft Front", desc: "Gets pushed around up front. Run it.", drill: "run", focus: "ground", bad: "short" },
    { id: "plain", name: "Balanced", desc: "No obvious hole. Just execute.", drill: null, focus: "balanced", bad: null }
  ];

  /* Pairings that click. Discovered the first time they happen. */
  var COMBOS = [
    { id: "dialed", name: "Dialed In", need: ["film", "pass"], text: "Film then reps. Sharper next game, coach loves it." },
    { id: "ironarm", name: "Iron Arm", need: ["lift", "pass"], text: "Strong and loose. Bonus XP and a tougher body." },
    { id: "reset", name: "Full Reset", need: ["rest", "ice"], text: "Total recovery. Extra energy." },
    { id: "glue", name: "Locker Room Glue", need: ["recv", "oline"], text: "The whole offense is tight. Chemistry up." },
    { id: "locked", name: "Game Plan Locked", need: ["scout", "*drill"], text: "You scouted it and drilled the answer. Big edge." },
    { id: "spotlight", name: "Spotlight", need: ["media", "recv"], text: "Throwing on camera. Fans love it." },
    { id: "student", name: "Student Of The Game", need: ["film", "*learn"], text: "Books or a mentor. You learn twice as much." },
    { id: "twoadays", name: "Two A Days", need: ["pass", "lift", "run"], text: "A brutal grind. Big XP, big fatigue." },
    { id: "pitch", name: "Pitch And Catch", need: ["pass", "deep", "recv"], text: "Timing is perfect. Accuracy XP and chemistry." }
  ];

  /* One tap plans. */
  var PRESETS = {
    grind: { name: "Grind", plan: ["pass", "lift", "run"], focus: "balanced" },
    balanced: { name: "Balanced", plan: ["film", "pass", "lift"], focus: "balanced" },
    gameweek: { name: "Game Week", plan: ["scout", "film", "pass"], focus: "auto" },
    recovery: { name: "Recovery", plan: ["rest", "ice", "film"], focus: "control" },
    scholar: { name: "Scholar", plan: ["study", "film", "study"], focus: "balanced" },
    spotlight: { name: "Spotlight", plan: ["media", "recv", "pass"], focus: "air" }
  };
  var AUTO_STYLES = ["balanced", "grind", "scholar", "spotlight"];

  /* The practice week, day by day. Each day has its own theme and its own short menu. */
  var DAYS = [
    { id: "mon", name: "MON", theme: "Film and recovery", opts: ["film", "scout", "study", "mentor", "rest"] },
    { id: "tue", name: "TUE", theme: "Install day", opts: ["pass", "quick", "deep", "run", "scout", "scoutteam"] },
    { id: "wed", name: "WED", theme: "Full pads", opts: ["pass", "lift", "run", "recv", "scoutteam"] },
    { id: "thu", name: "THU", theme: "Situational work", opts: ["film", "quick", "deep", "mind", "recv", "oline"] },
    { id: "fri", name: "FRI", theme: "Walkthrough", opts: ["rest", "ice", "mind", "media", "oline", "study"] }
  ];
  /* What makes this week different from the last. Chosen by the calendar, the same every time you look. */
  var TWISTS = [
    { id: "none", name: "A normal week", desc: "" },
    { id: "none2", name: "A normal week", desc: "" },
    { id: "rain", name: "Rain all week", desc: "Outdoor throwing sessions give less. Film, weights and visualization give more." },
    { id: "crowd", name: "Cameras at practice", desc: "Media sessions pay double this week." },
    { id: "fresh", name: "Fresh legs", desc: "Everybody is healthy. Rest and recovery restore extra energy." },
    { id: "chemistry", name: "Chemistry week", desc: "Receiver and lineman sessions build twice the chemistry." }
  ];

  /* Weekly events. fx keys: grades, energy, pop, trust, iq, acc, arm, spd, sta, char, money.
     risk: { p: chance, text, fx } */
  var EVENTS = [
    { id: "quiz", lv: "college", title: "Pop Quiz Warning", text: "A classmate says there is a quiz tomorrow.", options: [
      { label: "Study all night", fx: { grades: 5, energy: -14 } },
      { label: "Skim your notes", fx: { grades: 1, energy: -4 } },
      { label: "Sleep instead", fx: { grades: -5, energy: 8 } }] },
    { id: "party", lv: "college", title: "Party Invite", text: "The whole campus is going out two nights before the game.", options: [
      { label: "Stay in", fx: { trust: 3, energy: 6, pop: -1 } },
      { label: "Quick appearance", fx: { pop: 4, energy: -6 } },
      { label: "Close the place down", fx: { pop: 8, energy: -22 }, risk: { p: 0.3, text: "Video of you went around. Coach saw it.", fx: { trust: -12, char: -6 } } }] },
    { id: "tutor", lv: "college", title: "Tutor Available", text: "The athletic department offers extra tutoring this week.", options: [
      { label: "Take the sessions", fx: { grades: 8, energy: -9 } },
      { label: "No thanks", fx: {} }] },
    { id: "paper", lv: "college", title: "Essay Due", text: "A big paper is due and a booster's kid offers to write it for you.", options: [
      { label: "Write it yourself", fx: { grades: 4, energy: -10, char: 2 } },
      { label: "Ask for an extension", fx: { grades: -1, energy: -2 } },
      { label: "Let him write it", fx: { grades: 8 }, risk: { p: 0.35, text: "Academic misconduct! Your grade is wrecked and scouts will hear.", fx: { grades: -24, char: -15, trust: -10 } } }] },
    { id: "nil", lv: "college", title: "NIL Offer", text: "A local car dealer wants you in a commercial.", options: [
      { label: "Film it", fx: { money: 25, pop: 6, energy: -8 } },
      { label: "Stay focused", fx: { trust: 3 } }] },
    { id: "kids", lv: "any", title: "Hospital Visit", text: "The children's hospital asks players to stop by.", options: [
      { label: "Go", fx: { pop: 5, char: 4, energy: -5 } },
      { label: "Send signed gear", fx: { pop: 1 } },
      { label: "Skip it", fx: {} }] },
    { id: "extra", lv: "any", title: "Extra Throws", text: "Your top receiver wants to work late on timing.", options: [
      { label: "Stay late", fx: { acc: 1, trust: 3, energy: -10 } },
      { label: "Another day", fx: {} }] },
    { id: "sore", lv: "any", title: "Sore Shoulder", text: "Your throwing shoulder is barking.", options: [
      { label: "Tell the trainer", fx: { energy: 10, trust: -2 } },
      { label: "Push through it", fx: { trust: 3, energy: -8 }, risk: { p: 0.25, text: "It got worse. You lose some arm strength.", fx: { arm: -2, energy: -15 } } }] },
    { id: "locker", lv: "any", title: "Locker Room Fight", text: "Two linemen are going at it in the locker room.", options: [
      { label: "Break it up", fx: { trust: 6, pop: 1 }, risk: { p: 0.15, text: "You caught an elbow.", fx: { energy: -15 } } },
      { label: "Let coaches handle it", fx: {} }] },
    { id: "rumor", lv: "any", title: "Reporter's Question", text: "A reporter asks if the play calling is holding you back.", options: [
      { label: "Back the coaches", fx: { trust: 5, char: 2 } },
      { label: "\"No comment\"", fx: {} },
      { label: "Speak your mind", fx: { pop: 7, trust: -10 } }] },
    { id: "walkthrough", lv: "college", title: "Class Conflict", text: "A mandatory lab overlaps with the coach's extra walkthrough.", options: [
      { label: "Go to lab", fx: { grades: 5, trust: -4 } },
      { label: "Go to walkthrough", fx: { grades: -5, trust: 5, iq: 1 } }] },
    { id: "endorse", lv: "nfl", title: "Endorsement", text: "A shoe company wants you for a campaign.", options: [
      { label: "Sign it", fx: { money: 900, pop: 7, energy: -8 } },
      { label: "Pass for now", fx: { trust: 4 } }] },
    { id: "mentor", lv: "nfl", title: "Veteran Advice", text: "A retired Pro Bowl quarterback offers to break down tape with you.", options: [
      { label: "Absolutely", fx: { iq: 2, energy: -7 } },
      { label: "Too busy", fx: {} }] },
    { id: "charity", lv: "nfl", title: "Your Foundation", text: "Your agent suggests starting a charity.", options: [
      { label: "Fund it", fx: { money: -250, pop: 8, char: 5 } },
      { label: "Not yet", fx: {} }] },
    { id: "latenight", lv: "nfl", title: "Late Night Flight", text: "Teammates charter a jet to Vegas on the off day.", options: [
      { label: "Skip it", fx: { energy: 8 } },
      { label: "Go along", fx: { pop: 3, trust: 2, energy: -16 }, risk: { p: 0.2, text: "Tabloids caught you out. The front office is furious.", fx: { trust: -12, pop: -4 } } }] },
    { id: "lineheat", lv: "any", title: "Sacks Piling Up", text: "A veteran lineman says you hold the ball too long.", options: [
      { label: "Own it and thank them", fx: { ol: 8, team: 2 } },
      { label: "Blame the protection", fx: { ol: -8, pop: 1 } },
      { label: "Take them to lunch", fx: { ol: 5, money: -2, energy: -3 } }] },
    { id: "recvextra", lv: "any", title: "Extra Work", text: "Your top receiver asks for a Sunday throwing session.", options: [
      { label: "Say yes", fx: { wr: 9, energy: -8, acc: 1 } },
      { label: "Rest instead", fx: { energy: 8, wr: -3 } }] },
    { id: "lockerfight", lv: "any", title: "Locker Room Blowup", text: "Two teammates are about to fight over a missed assignment.", options: [
      { label: "Step in and calm it", fx: { team: 8, char: 2, energy: -4 } },
      { label: "Let them settle it", fx: { team: -5 } },
      { label: "Walk away", fx: { team: -2 } }] },
    { id: "coachtrust", lv: "any", title: "Coordinator's Question", text: "The offensive coordinator asks what you want in the game plan.", options: [
      { label: "Give detailed notes", fx: { coach: 8, trust: 2, iq: 1 } },
      { label: "Trust whatever he calls", fx: { coach: 2 } },
      { label: "Push for your favorite plays", fx: { coach: -6, pop: 1 }, risk: { p: 0.3, text: "He felt undermined and told the head coach.", fx: { trust: -5 } } }] },
    { id: "rookiecall", lv: "any", title: "Rookie Needs Help", text: "A young receiver struggles with the playbook and asks for help.", options: [
      { label: "Spend the night teaching", fx: { wr: 7, team: 3, energy: -8 } },
      { label: "Send him the film", fx: { wr: 2 } },
      { label: "Not your problem", fx: { wr: -4, team: -2 } }] },
    { id: "sponsortest", lv: "any", title: "Sponsor Photo Shoot", text: "A brand wants you to cut practice to shoot an ad.", options: [
      { label: "Do the shoot", fx: { pop: 5, money: 3, coach: -5, energy: -6 } },
      { label: "Schedule it later", fx: { pop: 1, coach: 2 } },
      { label: "Decline", fx: { coach: 3, char: 1 } }] }
  ];

  /* Dilemmas: two or three tough calls, each with a price. Text tokens: {coach} {rival} {wr} {mate} {team} {opp}.
     need: conditions that must all hold (see DIL_COND in the engine). then: a follow up that comes later. */
  var DILEMMAS = [
    { id: "booster", lv: "college", need: ["yr2"], title: "The Envelope", text: "A booster pulls you aside at a team dinner. \"There's an envelope for you if you stay loyal to {team}.\"", options: [
      { label: "Take it", fx: { money: 30, char: -8 }, then: { id: "booster", weeks: 3 } },
      { label: "Politely refuse", fx: { char: 3, pop: 2, trust: 2 } }] },
    { id: "redshirt", lv: "college", need: ["backup", "early"], title: "Redshirt Talk", text: "{coach} suggests sitting this year out to save a season of eligibility.", options: [
      { label: "Accept the redshirt", fx: { trust: 6, energy: 8, pop: -3, iq: 1 } },
      { label: "Demand to compete", fx: { trust: -6, pop: 3, energy: -6 } }] },
    { id: "portalrumor", lv: "college", need: ["backup", "yr2"], title: "Portal Rumors", text: "A teammate says three schools would take you if you hit the transfer portal. Word is getting around.", options: [
      { label: "Stay and earn it", fx: { trust: 5, char: 2 } },
      { label: "Take a quiet visit", fx: { pop: 2, energy: -4, trust: -6 }, then: { id: "portalvisit", weeks: 2 } }] },
    { id: "homework", lv: "college", title: "Copy My Homework?", text: "Your roommate begs to copy your homework before a deadline.", options: [
      { label: "Help him out", fx: { team: 3, grades: -3, char: -2 } },
      { label: "Tell him no", fx: { grades: 2, char: 2, team: -2 } }] },
    { id: "hazing", lv: "college", need: ["early"], title: "Freshman Rituals", text: "The veterans want the freshmen to go through a ritual before the opener. Everyone looks at you.", options: [
      { label: "Go along with it", fx: { team: 6, char: -4 } },
      { label: "Speak up against it", fx: { char: 5, team: -4, trust: 3 } }] },
    { id: "walkon", lv: "college", title: "Walk-On Wants Reps", text: "A walk-on quarterback asks to throw with you every morning.", options: [
      { label: "Work with him", fx: { char: 3, team: 3, iq: 1, energy: -6 } },
      { label: "Stay focused on yourself", fx: { energy: 3 } }] },
    { id: "familyvisit", lv: "college", title: "Family In Town", text: "Your family drove all night to see you, the night before the game. Curfew is in an hour.", options: [
      { label: "Dinner with them", fx: { energy: 6, char: 2, trust: -5 } },
      { label: "Keep to the schedule", fx: { trust: 4, energy: -2 } }] },
    { id: "freshstar", lv: "college", need: ["starter"], title: "Five-Star Arrives", text: "{team} just signed a five star quarterback. Fans want to know if you're worried.", options: [
      { label: "Welcome him to the room", fx: { team: 5, trust: 2, pop: 3 } },
      { label: "\"This is my team\"", fx: { pop: 5, team: -4, char: -2 } }] },
    { id: "studygroup", lv: "college", need: ["lowgpa"], title: "Eligibility Warning", text: "An advisor says one more failing grade could cost you your eligibility. A study group meets Friday night.", options: [
      { label: "Go to the study group", fx: { grades: 8, energy: -8, team: -2 } },
      { label: "Watch film instead", fx: { iq: 1, grades: -4 } }] },
    { id: "leak", lv: "any", title: "Leaked Playbook", text: "A manager slips you a copy of {opp}'s playbook he \"found\".", options: [
      { label: "Study it", fx: { edge: 2, char: -6 }, risk: { p: 0.25, text: "Someone saw the pages. {coach} is furious.", fx: { trust: -12, pop: -3 } } },
      { label: "Hand it to {coach}", fx: { char: 5, trust: 6 } }] },
    { id: "playcall", lv: "any", need: ["season"], title: "Conservative Call", text: "{coach} wants to bleed the clock in a tight game. You see something in the defense.", options: [
      { label: "Trust {coach}", fx: { trust: 6, coach: 4 } },
      { label: "Audible on your own", fx: { pop: 5, coach: -5, trust: -3 } }] },
    { id: "lend", lv: "any", title: "Can You Spot Me?", text: "{mate} asks to borrow money for a family emergency.", options: [
      { label: "Lend it", fx: { money: -15, team: 6, char: 2 } },
      { label: "Say no", fx: { team: -2 } }] },
    { id: "fans", lv: "any", title: "Fans Outside", text: "Fans have waited in the cold for hours outside the facility.", options: [
      { label: "Stop and sign everything", fx: { pop: 4, energy: -4 } },
      { label: "Wave and keep moving", fx: { pop: -2, energy: 3 } }] },
    { id: "playhurt", lv: "any", need: ["hurt"], title: "Play Through It?", text: "The trainer says two more weeks. {coach} says \"we need you Sunday.\"", options: [
      { label: "Play hurt", fx: { trust: 8, pop: 3, energy: -10 }, risk: { p: 0.4, text: "You aggravated it.", fx: { injury: 2 } } },
      { label: "Listen to the trainer", fx: { trust: -3, energy: 10, injury: -1 } }] },
    { id: "feud", lv: "any", title: "Coaches Feuding", text: "{coach} and the offensive coordinator are barely speaking. You overhear both sides.", options: [
      { label: "Side with {coach}", fx: { trust: 6, coach: -4 } },
      { label: "Stay neutral", fx: { coach: 3, trust: -1 } }] },
    { id: "meeting", lv: "any", need: ["losing"], title: "Players Only Meeting", text: "Another loss. The room is quiet, and the veterans look at you to speak.", options: [
      { label: "Lead the meeting", fx: { team: 8, char: 2, energy: -6, pop: -1 } },
      { label: "Let the vets handle it", fx: { team: -2, energy: 3 } }] },
    { id: "show", lv: "any", need: ["winning", "famous"], title: "Reality Show", text: "A reality show wants you as a guest star for a week.", options: [
      { label: "Take the cameras", fx: { pop: 7, money: 20, energy: -6, coach: -4 } },
      { label: "Keep grinding", fx: { trust: 4, acc: 1 } }] },
    { id: "dui", lv: "nfl", title: "2 A.M. Phone Call", text: "{mate} was pulled over and asks you to say he was with you all night.", options: [
      { label: "Cover for him", fx: { team: 7, char: -7 }, then: { id: "coverup", weeks: 3 } },
      { label: "Tell him to call the team", fx: { char: 4, team: -4 } }] },
    { id: "gala", lv: "nfl", title: "The Owner's Gala", text: "The owner hosts a charity gala the night before practice.", options: [
      { label: "Attend and shake hands", fx: { trust: 5, pop: 3, energy: -8 } },
      { label: "Skip it and rest", fx: { energy: 6, trust: -3 } }] },
    { id: "wrdemand", lv: "nfl", title: "Receiver Wants Out", text: "{wr}, your top receiver, wants a trade over his targets. He asks you to back him.", options: [
      { label: "Back him publicly", fx: { wr: 9, coach: -6, trust: -5 } },
      { label: "Tell him to wait his turn", fx: { wr: -8, trust: 4, coach: 3 } }] },
    { id: "sponsorscandal", lv: "nfl", need: ["famous"], title: "Sponsor In Trouble", text: "Your biggest sponsor is in the headlines for the wrong reasons.", options: [
      { label: "Stick with them", fx: { money: 30, pop: -5, char: -3 } },
      { label: "Drop them", fx: { money: -20, char: 5, pop: 3 } }] },
    { id: "holdout", lv: "nfl", need: ["expiring", "starter"], title: "Agent Says Hold Out", text: "The team is lowballing you. Your agent wants you to skip voluntary workouts.", options: [
      { label: "Hold out", fx: { money: 60, trust: -10, team: -5, energy: 6 }, then: { id: "holdout", weeks: 4 } },
      { label: "Report on time", fx: { trust: 6, team: 3, money: -15 } }] },
    { id: "rookieqb", lv: "nfl", need: ["vet"], title: "First Round Rookie", text: "The team drafted a quarterback in the first round. He asks you to show him the ropes.", options: [
      { label: "Take him under your wing", fx: { team: 5, trust: 3, char: 3 }, then: { id: "rookie", weeks: 5 } },
      { label: "Keep your distance", fx: { trust: -2, char: -1, energy: 3 } }] },
    { id: "union", lv: "nfl", title: "Players' Vote", text: "Players want you to speak for them in a vote on practice limits.", options: [
      { label: "Speak up", fx: { team: 8, pop: 3, trust: -6 } },
      { label: "Stay out of it", fx: { trust: 3 } }] },
    { id: "optout", lv: "college", need: ["draftelig", "late"], title: "Opt Out?", text: "Draft analysts say a bowl game can only hurt your stock. Some stars are skipping theirs, and your agent's phone is ringing.", options: [
      { label: "Skip the bowl, protect your future", fx: { stock: 0.3, trust: -8, team: -7, pop: -3 } },
      { label: "Play for your teammates", fx: { team: 8, char: 3, pop: 2 }, risk: { p: 0.15, text: "You took a bad hit in practice.", fx: { injury: 3, stock: -0.6 } } }] },
    { id: "collective", lv: "college", need: ["yr2"], title: "The Collective Calls", text: "A booster collective will pay you well to stay at {team}, but only if you sign an exclusive appearance deal.", options: [
      { label: "Sign the exclusive deal", fx: { money: 45, pop: 3, coach: -3 } },
      { label: "Keep your options open", fx: { trust: 3, money: 5 } }] },
    { id: "prank", lv: "college", need: ["season"], title: "Rivalry Week Prank", text: "Teammates plan to sneak onto the rival's field and spray paint it the night before the big game.", options: [
      { label: "Ride along", fx: { team: 7, char: -6, pop: 2 }, risk: { p: 0.35, text: "Campus police were waiting. {coach} was called at midnight.", fx: { trust: -10, pop: -4, ban: 1 } } },
      { label: "Talk them out of it", fx: { char: 4, team: -3, trust: 3 } }] },
    { id: "oldposts", lv: "any", need: ["famous"], title: "Old Posts Surface", text: "Embarrassing things you posted years ago are trending.", options: [
      { label: "Apologize publicly", fx: { char: 4, pop: -3, trust: 2 } },
      { label: "Deflect and joke about it", fx: { pop: 4, char: -4 } }] },
    { id: "bulletin", lv: "any", need: ["season"], title: "Bulletin Board Material", text: "{opp}'s quarterback told reporters you're overrated and he'd \"hang 50\" on your defense.", options: [
      { label: "Fire back on social media", fx: { pop: 6, edge: 1, char: -3, trust: -3 } },
      { label: "Let your play do the talking", fx: { char: 3, trust: 3 } }] },
    { id: "tank", lv: "nfl", need: ["losing"], title: "Tank Talk", text: "The season is slipping away. Word is the front office would love to lose out for a better draft pick.", options: [
      { label: "Insist on playing to win", fx: { char: 5, pop: 4, trust: -6, team: 3 } },
      { label: "Quietly go along", fx: { trust: 5, char: -4, pop: -4, team: -4 } }] },
    { id: "concussion", lv: "any", need: ["season"], title: "Rung Your Bell", text: "A late hit leaves you dizzy and seeing spots. {coach} asks, \"You good?\"", options: [
      { label: "Tell the trainer everything", fx: { char: 4, injury: 1, energy: 8, trust: -2 } },
      { label: "Say you're fine", fx: { trust: 6, pop: 2 }, risk: { p: 0.45, text: "The symptoms came back worse. You're shut down.", fx: { injury: 3, char: -3, energy: -12 } } }] },
    { id: "newcoach", lv: "any", need: ["season"], title: "New Offensive Coordinator", text: "{coach} just hired a new offensive coordinator who wants to install a whole new system midseason.", options: [
      { label: "Dive into the new system", fx: { iq: 1, coach: 5, trust: 3, energy: -8 } },
      { label: "Push to keep what works", fx: { coach: -6, trust: -4, pop: 2 } }] },
    { id: "comeback", lv: "nfl", need: ["vet"], title: "The Old Star Returns", text: "A retired legend at quarterback is thinking about a comeback, and your team is on his list.", options: [
      { label: "Welcome him and learn", fx: { iq: 2, team: 4, trust: 2, pop: -2 } },
      { label: "Make it clear who the QB is", fx: { pop: 5, trust: -4, team: -3 } }] },
    { id: "blowup", lv: "any", need: ["season"], title: "Sideline Blowup", text: "{coach} and you argue on the sideline. The cameras caught every second.", options: [
      { label: "Apologize publicly", fx: { trust: 6, pop: -3, char: 2 } },
      { label: "Stand your ground", fx: { pop: 6, trust: -9, char: -2 } }] },
    { id: "trickplay", lv: "any", need: ["season"], title: "Trick Play", text: "{coach} wants to run a trick play on fourth down in the biggest game of the year. The ball will be in your hands, for real.", options: [
      { label: "Sell it", fx: { pop: 5, trust: 5, coach: 3 }, risk: { p: 0.3, text: "It got blown up for a loss. The crowd groaned.", fx: { pop: -6, trust: -4, energy: -6 } } },
      { label: "Ask for a safer call", fx: { trust: -2, coach: -2 } }] },
    { id: "brawl", lv: "any", need: ["season"], title: "Bench Clearing", text: "A defender takes a cheap shot after the whistle and both benches start to spill onto the field.", options: [
      { label: "Run in and defend your guys", fx: { team: 8, char: -3 }, risk: { p: 0.3, text: "The refs flagged you and the league fined you.", fx: { money: -30, trust: -6 } } },
      { label: "Pull your teammates away", fx: { char: 4, trust: 4, team: -2 } }] },
    { id: "pressure", lv: "any", need: ["season"], title: "Ball Pressure", text: "An equipment guy says a slightly softer football is \"easier to grip\" and nobody checks the PSI in cold weather.", options: [
      { label: "Keep it to yourself and use them", fx: { edge: 2, char: -6 }, then: { id: "pressure", weeks: 3 } },
      { label: "Tell him to use the regulation balls", fx: { char: 4, trust: 3 } }] },
    { id: "disaster", lv: "any", need: ["famous"], title: "Hometown Disaster", text: "A storm wrecked your hometown. Neighbors are asking for help and the media is watching.", options: [
      { label: "Hold a fundraiser", fx: { money: -25, char: 6, pop: 6, energy: -8 } },
      { label: "Send a donation quietly", fx: { money: -10, char: 3 } }] },
    { id: "hometown", lv: "nfl", need: ["expiring", "starter"], title: "Hometown Discount?", text: "Fans are begging you to take less money to stay. A rival is circling with a bigger offer.", options: [
      { label: "Take the discount", fx: { money: -35, pop: 6, team: 5, char: 3, trust: 3 } },
      { label: "Test free agency", fx: { money: 25, pop: -4, trust: -4 } }] },
    { id: "flugame", lv: "any", need: ["season", "late"], tag: "health", title: "Flu Game", text: "You wake up on game day burning up, shivering, and barely able to stand. {coach} says it's your call.", options: [
      { label: "Play through it", fx: { pop: 8, trust: 6, char: 3, energy: -20 }, risk: { p: 0.35, text: "You were gassed by the second half and threw some ugly passes.", fx: { pop: -5, trust: -3, injury: 1 } } },
      { label: "Sit this one out", fx: { energy: 15, trust: -3, pop: -2 } }] },
    { id: "statpad", lv: "any", need: ["season"], tag: "char", title: "Scoring Error", text: "The scorekeeper credited you with a touchdown pass that actually went to a lateral by {wr}. The stat sheet is already printed.", options: [
      { label: "Quietly keep the stat", fx: { pop: 3, char: -6 }, then: { id: "statpad", weeks: 5 } },
      { label: "Ask them to fix it", fx: { char: 6, team: 4, pop: -1 } }] },
    { id: "fantasy", lv: "any", need: ["season"], tag: "scandal", title: "Fantasy Insider", text: "A buddy from home keeps texting to ask if you're really playing Sunday. He says it's for his fantasy league and probably his bets too.", options: [
      { label: "Tell him you can't talk about it", fx: { char: 4, trust: 3 } },
      { label: "Give him the inside scoop", fx: { money: 15, char: -6 }, risk: { p: 0.35, text: "His screenshots wound up on a gambling blog with your name on them.", fx: { trust: -10, pop: -6, ban: 1 } } }] },
    { id: "kneeldown", lv: "any", need: ["winning", "season"], tag: "team", title: "Garbage Time", text: "You're up big late. {coach} wants to kneel it out, but {wr} is three yards from a personal record and begs you for one more target.", options: [
      { label: "Get him the ball", fx: { team: 6, pop: 3, trust: -4 }, risk: { p: 0.2, text: "A tipped ball turned into a pick-six in the closing seconds. Ugly.", fx: { pop: -4, trust: -4 } } },
      { label: "Take the knee", fx: { trust: 5, team: -3, char: 2 } }] },
    { id: "jersey", lv: "nfl", need: ["yr2"], tag: "money", title: "Number Swap", text: "A veteran owns the jersey number you've always worn and says it's for sale. His price is a big gift basket, plus dinner for the whole offensive line.", options: [
      { label: "Pay up", fx: { money: -25, pop: 3, ol: 4, team: 3 } },
      { label: "Pick a new number", fx: { char: 3, team: 2 } }] },
    { id: "dinner", lv: "nfl", need: ["yr2"], tag: "money", title: "Rookie Dinner", text: "Veterans take the rookies to a steakhouse and the bill is... eye-watering. The vets all look at you, the highest-drafted guy at the table.", options: [
      { label: "Pick up the whole tab", fx: { money: -40, team: 8, ol: 3 } },
      { label: "Split it evenly", fx: { team: -3, money: -5 } },
      { label: "Say you're skipping", fx: { team: -6, trust: -3 } }] },
    { id: "heismanpush", lv: "college", need: ["famous", "draftelig"], tag: "media", title: "Billboard Campaign", text: "The athletic department put up billboards for your Heisman campaign all over town. Some teammates think it's about you, not them.", options: [
      { label: "Embrace it", fx: { pop: 8, stock: 0.2, team: -5, char: -2 } },
      { label: "Ask them to take it down", fx: { team: 5, char: 4, pop: -3 } }] },
    { id: "handshake", lv: "any", need: ["winning", "season"], tag: "media", title: "Handshake Drama", text: "After a close win, the opposing coach refuses to shake {coach}'s hand and mutters something to the press. Reporters want your reaction.", options: [
      { label: "Defend {coach}", fx: { trust: 6, pop: 3, char: -1 } },
      { label: "Stay out of it", fx: { char: 3 } }] },
    { id: "agentdinner", lv: "college", need: ["draftelig"], tag: "scandal", title: "Agent's Dinner", text: "A guy in a suit takes you to a steakhouse, pays the bill, and slides over an envelope 'for textbooks'. He says he can get you a big first contract.", options: [
      { label: "Take it and keep quiet", fx: { money: 40, stock: 0.2, char: -6 }, risk: { p: 0.4, text: "An NCAA investigator turned up at your door with receipts.", fx: { ban: 2, trust: -8, pop: -8, stock: -0.6 } }, then: { id: "agentdinner", weeks: 4 } },
      { label: "Hand it back", fx: { char: 6, trust: 4 } }] },
    { id: "mentalhealth", lv: "any", need: ["season"], tag: "heart", title: "A Teammate Struggles", text: "{mate} hasn't been himself and finally admits he's been fighting anxiety. He's scared to tell the coaches.", options: [
      { label: "Spend time and listen", fx: { team: 8, char: 5, energy: -8 } },
      { label: "Help him talk to {coach}", fx: { team: 6, trust: 5, char: 4 } },
      { label: "Tell him to tough it out", fx: { team: -8, char: -5 } }] },
    { id: "podcast", lv: "any", need: ["famous"], tag: "media", title: "Podcast Offer", text: "A sports network wants you to co-host a weekly podcast. It pays well but eats your free time.", options: [
      { label: "Sign on", fx: { money: 35, pop: 6, energy: -10, trust: -3 } },
      { label: "Pass", fx: { trust: 2, energy: 5 } }] },
    { id: "firedcoach", lv: "nfl", need: ["losing"], tag: "team", title: "Coach Fired!", text: "The owner just fired {coach} after another loss. An interim coach is already pulling you into his office.", options: [
      { label: "Pledge to the new system", fx: { trust: 6, coach: 4, team: 3 } },
      { label: "Stay loyal to {coach}", fx: { team: 4, trust: -8, pop: 2 } }] },
    { id: "traderumor", lv: "nfl", need: ["season"], tag: "money", title: "Trade Rumors", text: "Your name shows up in trade reports from three different outlets. Your phone won't stop buzzing.", options: [
      { label: "Ask the front office directly", fx: { trust: -3, edge: 1, pop: 2 } },
      { label: "Ignore it and play", fx: { trust: 3, energy: -5 } }] },
    { id: "cleats", lv: "nfl", need: ["season"], tag: "char", title: "Custom Cleats", text: "You wanted to wear custom cleats supporting a local children's hospital. The league says they're not on the approved list and threatens a fine.", options: [
      { label: "Wear them anyway", fx: { money: -20, char: 7, pop: 6 } },
      { label: "Wear the approved pair", fx: { char: -2, pop: -1 } }] },
    { id: "goalposts", lv: "college", need: ["winning", "season"], tag: "heart", title: "Rush the Field", text: "Fans swarm the field after a huge upset and tear down the goalposts. A crowd is dragging you into the middle of it.", options: [
      { label: "Celebrate with them", fx: { pop: 8, team: 5 }, risk: { p: 0.25, text: "Somebody slammed into your throwing arm in the crush.", fx: { injury: 2 } } },
      { label: "Sprint for the tunnel", fx: { trust: 3, pop: -2 } }] },
    { id: "lostplaybook", lv: "any", need: ["season"], tag: "char", title: "Left on the Bus", text: "You forgot your playbook on the team bus, and it ended up in the hands of a stranger who's posting pages online.", options: [
      { label: "Tell {coach} immediately", fx: { trust: 4, char: 4, coach: -2 } },
      { label: "Hope nobody notices", fx: { char: -4 }, risk: { p: 0.5, text: "Opposing coaches spotted the pages. Surprise plays are no longer a surprise.", fx: { edge: -1, trust: -8 } } }] },
    { id: "kickerfeud", lv: "any", need: ["season"], tag: "team", title: "The Kicker's Misses", text: "Your kicker shanked a game-deciding field goal and the locker room is on his case.", options: [
      { label: "Stand up for him", fx: { team: 6, char: 5, trust: -1 }, then: { id: "kickerrepay", weeks: 6 } },
      { label: "Stay quiet", fx: { team: -2 } }] },
    { id: "youngfan", lv: "any", need: ["famous"], tag: "heart", title: "Letter From a Young Fan", text: "A kid's hand-written letter reaches you. He's in the hospital and your jersey hangs by his bed. His mom asks if you'd call.", options: [
      { label: "Call him and visit", fx: { char: 8, pop: 5, energy: -8 } },
      { label: "Send a signed ball", fx: { char: 4, pop: 2 } }] },
    { id: "gatorade", lv: "any", need: ["winning", "season"], tag: "team", title: "Gatorade Bath", text: "The team is plotting a Gatorade bath for {coach}, who hates being wet. They want you to deliver the cooler.", options: [
      { label: "Dump the cooler", fx: { team: 7, trust: -3, pop: 2 } },
      { label: "Warn {coach}", fx: { trust: 5, team: -4 } }] },
    { id: "rivalfriend", lv: "any", need: ["season"], tag: "heart", title: "Friend on the Other Side", text: "An old high school buddy plays for {opp} this week. He wants to trade jerseys after the game and talk trash before it.", options: [
      { label: "Trade jerseys, trash talk and all", fx: { pop: 4, team: -2, char: 2 } },
      { label: "Stay all business", fx: { trust: 4, edge: 1 } }] },
    { id: "retire", lv: "nfl", need: ["old"], tag: "heart", title: "Is It Time?", text: "Your body aches every Monday morning and a broadcaster has just offered you a seat in the booth for next year.", options: [
      { label: "Keep playing", fx: { pop: 3, energy: -8, trust: 3 } },
      { label: "Plan your exit", fx: { money: 20, char: 3, energy: 5 } }] },
    { id: "flipcoin", lv: "any", need: ["season"], tag: "media", title: "Coin Toss Controversy", text: "The ref's coin toss landed funny, and the other team insists the call was wrong. A debate fills the stadium for ten minutes.", options: [
      { label: "Take a ref's side and calm things", fx: { char: 3, trust: 2 } },
      { label: "Fire up your team", fx: { team: 4, pop: 2, char: -2 } }] },
    { id: "stadiumfood", lv: "any", need: ["famous"], tag: "media", title: "Grocery Store Appearance", text: "A grocery chain wants you to pose in their weekend ad and sign autographs in-store.", options: [
      { label: "Do it", fx: { money: 20, pop: 5, energy: -6 } },
      { label: "Say no thanks", fx: { energy: 4 } }] },
    { id: "hecklers", lv: "any", need: ["losing"], tag: "media", title: "Heckled", text: "Fans screamed insults at you as you walked off the field. One of them knew your family's name.", options: [
      { label: "Respond to the crowd", fx: { pop: 3, char: -5, trust: -3 } },
      { label: "Walk away", fx: { char: 4, energy: -4 } }] },
    { id: "mentor", lv: "any", need: ["backup"], tag: "heart", title: "Veteran Wisdom", text: "A retired quarterback working as a color commentator offers to break down your film for free. His only condition is that you keep it quiet.", options: [
      { label: "Take the offer", fx: { iq: 1, trust: 3, edge: 1 }, risk: { p: 0.2, text: "He spilled some of your weaknesses on air later. Awkward.", fx: { pop: -3, trust: -3 } } },
      { label: "Say thanks, but no", fx: { char: 1 } }] },
    { id: "initiation", lv: "college", need: ["early"], tag: "team", title: "Initiation Night", text: "Upperclassmen planned a late-night 'initiation' for freshmen. Some of it sounds dangerous.", options: [
      { label: "Join in", fx: { team: 6, char: -3 }, risk: { p: 0.3, text: "Someone got hurt and the whole team was grilled by compliance.", fx: { trust: -8, ban: 1 } } },
      { label: "Refuse and tell {coach}", fx: { char: 6, trust: 5, team: -6 } }] },
    { id: "studytrip", lv: "college", need: ["lowgpa"], tag: "school", title: "Tutor Offers a Shortcut", text: "A friend offers to take your online exam for you. He's done it for three other athletes and never been caught.", options: [
      { label: "Accept", fx: { grades: 8, char: -8 }, risk: { p: 0.45, text: "The professor flagged identical IP addresses. You're called into the dean's office.", fx: { ban: 3, trust: -10, grades: -6 } } },
      { label: "Study the hard way", fx: { grades: 3, energy: -10, char: 3 } }] },
    { id: "scholarship", lv: "college", need: ["early"], tag: "school", title: "Walk-On Teammate", text: "A walk-on QB who works two jobs asks you to run extra reps with him. His chance of making the team is slim.", options: [
      { label: "Run reps", fx: { char: 5, team: 4, energy: -8 }, then: { id: "walkon", weeks: 8 } },
      { label: "Politely decline", fx: { energy: 3 } }] },
    { id: "overtimeban", lv: "nfl", need: ["season"], tag: "team", title: "Fined for Talking", text: "You tweeted a joke about the league's new overtime rules and got flagged by the league office.", options: [
      { label: "Pay the fine and apologize", fx: { money: -15, char: 2 } },
      { label: "Double down", fx: { pop: 6, money: -30, trust: -4 } }] },
    { id: "training", lv: "any", need: ["famous"], tag: "school", title: "Offseason Camp Request", text: "A famous trainer runs a brutal 5 a.m. camp. He promises to add velocity, but he's known for burning players out.", options: [
      { label: "Commit to it", fx: { arm: 1, spd: 1, energy: -18 }, risk: { p: 0.25, text: "You tweaked something halfway through.", fx: { injury: 2 } } },
      { label: "Train on your own", fx: { energy: -4, acc: 1 } }] },
    { id: "snowgame", lv: "any", need: ["season"], tag: "health", title: "Blizzard Game", text: "A snowstorm drops six inches on the field an hour before kickoff. You can grip the ball or protect your hands.", options: [
      { label: "Wear gloves and a warmer", fx: { edge: 1, energy: -5 } },
      { label: "Play bare-handed", fx: { pop: 4, char: 1 }, risk: { p: 0.3, text: "Fingers numb, ball slippery. You fumbled twice.", fx: { pop: -4, trust: -3 } } }] },
    { id: "hallofshame", lv: "any", need: ["losing"], tag: "media", title: "Worst Throw of the Year", text: "A video of your worst throw is going viral with a funny song on top. Millions have seen it.", options: [
      { label: "Laugh at yourself", fx: { pop: 6, char: 3 } },
      { label: "Demand they take it down", fx: { pop: -4, char: -2 } }] },
    { id: "hometeam", lv: "college", need: ["draftelig", "famous"], tag: "school", title: "Hometown Pro Team", text: "The NFL team from your home state invites you for a 'quiet' meeting. They've heard you might declare, and they're loud about it.", options: [
      { label: "Meet them", fx: { stock: 0.3, trust: -4, pop: 2 } },
      { label: "Decline until after the season", fx: { trust: 4, char: 2 } }] },
    { id: "playoffpool", lv: "any", need: ["season", "late"], tag: "team", title: "Bonus Pool", text: "Teammates are pooling money so everyone gets a playoff bonus. They want you in for a big share.", options: [
      { label: "Chip in a lot", fx: { money: -30, team: 8, char: 3 } },
      { label: "Chip in a little", fx: { money: -8, team: 2 } }] },
    { id: "blimp", lv: "any", need: ["season"], tag: "media", title: "Pregame Interview", text: "A sideline reporter asks live on TV, 'Are you the best quarterback in the league?'", options: [
      { label: "Say yes", fx: { pop: 6, team: -2, char: -2 } },
      { label: "Credit your teammates", fx: { team: 6, char: 3, pop: 1 } }] },
    { id: "anniversary", lv: "any", need: ["famous"], tag: "heart", title: "Alumni Weekend", text: "Your old high school retires your jersey the same week as a big game. The principal begs you to attend.", options: [
      { label: "Go to the ceremony", fx: { pop: 6, char: 4, energy: -10 } },
      { label: "Send a video", fx: { pop: 1 } }] },
    { id: "documentary", lv: "nfl", need: ["famous"], title: "Documentary Crew", text: "A network wants cameras inside your season for a documentary.", options: [
      { label: "Say yes", fx: { pop: 8, money: 25, team: -4, energy: -6 } },
      { label: "Keep the locker room private", fx: { team: 3, trust: 2 } }] }
  ];

  /* What happens later. p is the chance of hit; otherwise miss (if any). */
  var FOLLOWUPS = {
    booster: { p: 0.5, hit: { title: "The NCAA Calls", text: "The NCAA is asking about gifts to players. Your name came up.", fx: { trust: -10, pop: -6, char: -4 } }, miss: { title: "Nothing Came Of It", text: "Weeks went by. Nobody ever asked about the envelope." } },
    portalvisit: { p: 0.75, hit: { title: "Word Got Out", text: "{coach} heard about your visit. The meeting was short.", fx: { trust: -8, team: -4 } }, miss: { title: "Quiet Visit", text: "Nobody found out about your visit. You know where you stand now.", fx: { char: -1 } } },
    coverup: { p: 0.5, hit: { title: "The Truth Comes Out", text: "The police report said otherwise. People know you lied for {mate}.", fx: { char: -6, pop: -4, trust: -6 } }, miss: { title: "He Owes You One", text: "{mate} told the room you had his back. They noticed.", fx: { team: 5 } } },
    holdout: { p: 1, hit: { title: "The Front Office Remembers", text: "The GM hasn't forgotten the holdout. {coach} makes you earn your reps back.", fx: { trust: -4, team: -2 } } },
    pressure: { p: 0.5, hit: { title: "League Investigation", text: "The league is looking into the football pressure. Your name is in the report.", fx: { trust: -8, pop: -6, char: -5, ban: 1 } }, miss: { title: "Nothing Found", text: "Nobody ever checked. You sleep a little easier." } },
    statpad: { p: 0.5, hit: { title: "Stat Audit", text: "The league reviewed the film and removed the phantom touchdown. A blogger called it 'padding'.", fx: { pop: -6, char: -3 } }, miss: { title: "Nobody Noticed", text: "The stat stands. You sleep fine, mostly." } },
    agentdinner: { p: 0.45, hit: { title: "The Truth Comes Out", text: "An agent's phone records leaked. Your name is on the list of players he 'helped'.", fx: { ban: 2, pop: -8, trust: -8, stock: -0.5 } }, miss: { title: "Agent Moves On", text: "He's chasing other prospects now. Nobody ever asked about the dinner." } },
    kickerrepay: { p: 0.6, hit: { title: "Kicker Remembers", text: "Weeks later your kicker drilled a game-winner and pointed straight at you on the way back to the huddle.", fx: { team: 6, pop: 4 } }, miss: { title: "Kicker Slumps Again", text: "He still can't find his range, but he thanked you for sticking up for him.", fx: { char: 2 } } },
    walkon: { p: 0.65, hit: { title: "The Walk-On Makes It", text: "The walk-on you worked with made the roster and won a scholarship. He told the paper it was because of you.", fx: { pop: 5, char: 4, team: 3 } }, miss: { title: "Walk-On Gets Cut", text: "He didn't make it, but he sent you a long thank-you note.", fx: { char: 2 } } },
    rookie: { p: 1, hit: { title: "The Rookie Remembers", text: "The rookie quarterback tells reporters you helped him more than anyone.", fx: { pop: 4, team: 4, trust: 2 } } }
  };

  // Postgame press questions. when: "win" | "loss" | "any"
  var PRESS = [
    { when: "win", q: "Huge win. What made the difference?", a: [
      ["My line and receivers.", { trust: 4, char: 2 }], ["I was dialed in.", { pop: 5, trust: -2 }], ["Preparation all week.", { trust: 2, pop: 1 }]] },
    { when: "loss", q: "Tough one. What happened out there?", a: [
      ["That's on me.", { trust: 5, char: 3 }], ["We all have to be better.", { trust: 1 }], ["The calls didn't go our way.", { pop: 2, trust: -7, char: -3 }]] },
    { when: "any", q: "Fans are talking about you. Do you hear it?", a: [
      ["I love this fan base.", { pop: 5 }], ["I only listen to my coaches.", { trust: 4 }], ["They haven't seen anything yet.", { pop: 7, trust: -3 }]] },
    { when: "any", q: "How do you feel about your own play lately?", a: [
      ["Plenty to clean up.", { trust: 3, char: 2 }], ["Best on the field.", { pop: 6, trust: -5 }], ["Ask me after the season.", { }]] }
  ];

  /* Pre-draft team interviews. Each answer: [text, {trait: points}].
     Traits: lead, conf, humble, smart, tough. `need` limits a question to a history flag. */
  var INTERVIEW = [
    { q: "Why should we draft you?", a: [["I'll outwork everyone in the building.", { tough: 2, lead: 1 }], ["I'm the best quarterback in this class.", { conf: 3 }], ["I'll learn whatever you need me to.", { humble: 3 }]] },
    { q: "Our veteran starter stays. How do you react?", a: [["I'll learn behind him and be ready.", { humble: 3, smart: 1 }], ["I'll take his job.", { conf: 2, tough: 2 }], ["I'll help the room win, whatever my role.", { lead: 3 }]] },
    { q: "Down 4, 1:30 left, no timeouts. First priority?", a: [["Take what the defense gives, near the sideline.", { smart: 3 }], ["Take a deep shot right away.", { conf: 2 }], ["Calm the huddle, then run our plan.", { lead: 3, smart: 1 }]] },
    { q: "A receiver drops a game winner. What do you do?", a: [["Tell the media I should have thrown it better.", { lead: 2, humble: 2 }], ["Throw to him again first play next week.", { lead: 3, conf: 1 }], ["Hold him to a higher standard.", { tough: 3 }]] },
    { q: "You see the safety creeping down late. What is it?", a: [["Possible blitz. Check protection and hot route.", { smart: 4 }], ["A good chance to run left.", { tough: 1 }], ["Doesn't matter. I trust my arm.", { conf: 2 }]] },
    { q: "How do you handle criticism?", a: [["I want it. It makes me better.", { humble: 3, tough: 1 }], ["I use it as fuel.", { tough: 3 }], ["I tune it out.", { conf: 2 }]] },
    { q: "Describe your week before a big game.", a: [["First in, last out of the film room.", { smart: 3, tough: 1 }], ["Get the whole offense together for extra work.", { lead: 3 }], ["Stay loose. I play best relaxed.", { conf: 2 }]] },
    { need: "lowGpa", q: "Your transcript is thin. Can you learn our playbook?", a: [["I fell behind. I fixed my habits.", { humble: 3, smart: 1 }], ["Football is the class I ace.", { conf: 2 }], ["Test me on your whiteboard right now.", { tough: 2, conf: 2 }]] },
    { need: "highGpa", q: "Strong grades. Is football really your priority?", a: [["I bring the same discipline to both.", { smart: 3, lead: 1 }], ["Nothing comes before ball.", { tough: 3 }], ["I like having options. I like winning more.", { conf: 2 }]] },
    { need: "scandal", q: "There was an incident on your record. Explain it.", a: [["My mistake. No excuses. I learned.", { humble: 4 }], ["It was blown out of proportion.", { conf: 1, humble: -3 }], ["My teammates can tell you who I am now.", { lead: 2 }]] },
    { need: "backup", q: "You spent time on the bench. Why?", a: [["The guy ahead was better then. I caught him.", { humble: 2, tough: 2 }], ["The coaches got it wrong.", { conf: 2, humble: -3 }], ["I stayed ready and kept the room together.", { lead: 3 }]] },
    { need: "picks", q: "Too many interceptions. What are you doing about it?", a: [["Studying every one and fixing my reads.", { smart: 3, humble: 1 }], ["Aggressive passers throw picks.", { conf: 2 }], ["Footwork, every single morning.", { tough: 3 }]] },
    { need: "champ", q: "You've won a title. What's left to prove?", a: [["I want a ring at this level.", { conf: 2, tough: 2 }], ["Everything. I start at the bottom.", { humble: 3 }], ["That I can lift a new locker room too.", { lead: 3 }]] }
  ];

  // Football IQ test used at the combine. First answer is correct.
  var IQ_TEST = [
    ["Two deep safeties, corners squatting. Most likely coverage?", "Cover 2", "Cover 0", "Cover 1"],
    ["No deep safety at all. Expect...", "A blitz with man coverage", "Prevent defense", "Cover 4"],
    ["Best throw against Cover 2?", "The hole shot behind the corner", "A bubble into the flat corner", "Straight at a safety"],
    ["Single high safety. Usually...", "Cover 1 or Cover 3", "Cover 2", "Cover 4"],
    ["Cover 4 is weakest...", "Underneath", "Deep middle", "Deep sideline"],
    ["Third and 2, blitz showing. Smart play?", "Quick throw to the hot route", "Seven step drop", "Slow developing double move"],
    ["4th quarter, up 7, 2:00 left. A sack is better than...", "An interception", "A first down", "A completion in bounds"],
    ["'Hot route' means...", "A fast adjustment vs the blitz", "The deepest receiver", "A run to the strong side"],
    ["A linebacker walks up in the A gap. Check...", "The protection", "The kicker", "The play clock only"],
    ["Man coverage is often beaten by...", "Crossing and pick routes", "Standing still", "Throwing it away"]
  ];

  var QBData = {
    COLLEGES: COLLEGES, TIERS: TIERS, RIVALS: RIVALS, NFL: NFL, FIRST_NAMES: FIRST_NAMES, LAST_NAMES: LAST_NAMES, LAST_POOL: LAST_POOL,
    ARCHETYPES: ARCHETYPES, RECRUIT: RECRUIT, CLASSES: CLASSES, ACTIVITIES: ACTIVITIES, FOCUS: FOCUS, TRAITS: TRAITS, COMBOS: COMBOS, PRESETS: PRESETS, AUTO_STYLES: AUTO_STYLES, DAYS: DAYS, TWISTS: TWISTS,
    EVENTS: EVENTS, DILEMMAS: DILEMMAS, FOLLOWUPS: FOLLOWUPS, PRESS: PRESS, INTERVIEW: INTERVIEW, IQ_TEST: IQ_TEST
  };
  root.QBData = QBData;
  if (typeof module !== "undefined" && module.exports) module.exports = QBData;
})(typeof window !== "undefined" ? window : globalThis);
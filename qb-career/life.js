/* QB Career: life off the field.

   Eight people share your career: a roommate, your top receiver, your center, your head coach,
   family, someone special, your agent and the beat reporter. Each week you pick who to spend
   time with. A hangout is a short scene with real choices; your choices grow (or hurt) the
   bond. Close bonds unlock perks that show up on the field. Around that: a phone feed, sponsors,
   businesses, captaincy and milestones. Pure rules, no DOM. The engine hands its helpers over
   through bind(), and everything lives in the lazily created s.life, so older saves load unchanged. */
(function (root) {
  "use strict";

  var H = null; // engine helpers: clamp, ri, chance, pick, applyFx, money, isCollege, randomName, cast, arrow, mail
  function bind(h) { H = h; }

  var SLOTS = 2;
  var CHEM_NAME = { ol: "Offensive line", wr: "Receivers", coach: "Coaches", team: "Locker room" };
  /* For these three people, the bond is the chemistry the offense feels. */
  var CHEM_PEOPLE = { wr: 1, ol: 1, coach: 1 };

  /* Costs are in thousands. NFL money is about eight times college NIL money. */
  function scale(s) { return H.isCollege(s) ? 1 : 8; }

  var TIERS = [[0, "Stranger"], [20, "Acquaintance"], [40, "Friend"], [60, "Close"], [85, "Ride-or-die"]];
  var LOVE_TIERS = [[0, "Just met"], [20, "Talking"], [40, "Seeing each other"], [60, "Dating"], [85, "Serious"]];

  /* A scene option is [label, bond, effects, what happens, risk]; risk is { p, text, fx, bond }. */
  function O(label, bond, fx, text, risk) { return { label: label, bond: bond, fx: fx || {}, text: text, risk: risk || null }; }
  function SC(text, opts) { return { text: text, opts: opts }; }

  var PEOPLE = {
    bestie: { role: "Roommate and best friend", trait: "Loyal, loud, always has a plan", color: "#e8590c", start: 45,
      perks: [[60, "Roommate: +3 energy every week"], [85, "Ride-or-die: +6 energy a week, and nights out rarely blow up"]],
      acts: [
        { id: "game", name: "Game night", desc: "Pizza, controllers, no football talk.", scenes: [
          SC("{n} wants a rematch from last week and has already picked the game.", [
            O("Play to win", 4, { energy: -2, team: 1 }, "Down to the last play. You edge it out and the apartment shakes."),
            O("Let {n} win", 6, { energy: 3 }, "{n} celebrates like a champion. You laugh all night."),
            O("Switch to something silly", 5, { energy: 4 }, "You trade the controllers for a terrible party game. Best night all week.")]),
          SC("It's 1 a.m. and {n} says one more game. You have film in the morning.", [
            O("One more", 5, { energy: -6 }, "It was four more. You're wrecked, and it was worth it."),
            O("Call it a night", 2, { energy: 5 }, "{n} grumbles, then sleeps. You wake up fresh."),
            O("One game, then bed", 4, {}, "One game, one handshake, lights out.")])] },
        { id: "wings", name: "Late-night wings", desc: "The hot ones. Costs a few bucks.", cost: 2, scenes: [
          SC("{n} dares you to finish the hottest wings on the menu.", [
            O("Take the dare", 6, { energy: -5, pop: 1 }, "You finish. Tears, hiccups, and a video that gets 40,000 views.", { p: 0.25, text: "Your stomach files a complaint all night.", fx: { energy: -8 } }),
            O("Split them", 4, { energy: 2 }, "You split the plate and talk about home.")]),
          SC("A fan asks for a picture while you're mid-bite. {n} films it.", [
            O("Smile and pose", 3, { pop: 3 }, "You're a good sport. The clip is wholesome."),
            O("Hide behind {n}", 5, { energy: 2 }, "{n} narrates the whole thing like a nature documentary.")])] },
        { id: "out", name: "Night out", desc: "Fans and locker room love it. Coaches hear things.", scenes: [
          SC("{n} knows a spot with a line out the door. Word is it's a quiet one.", [
            O("Go out", 5, { pop: 3, team: 3, energy: -6 }, "Great night. Half the room knows your name.", { p: 0.2, text: "Someone posted video. Your coaches saw it.", fx: { char: -7, pop: -3, coach: -6 }, party: true }),
            O("Throw a party at the apartment", 6, { team: 5, energy: -5 }, "Teammates pile in. Nobody breaks anything. Mostly."),
            O("Stay in", 2, { energy: 6 }, "{n} pretends to be offended, then orders pizza.")]),
          SC("Your teammates are out and {n} thinks you should show up.", [
            O("One hour, then leave", 4, { team: 4, energy: -4 }, "You make the rounds and slip out early."),
            O("Stay late", 5, { pop: 4, team: 5, energy: -9 }, "Big night. You're legendary until practice.", { p: 0.3, text: "You're a step slow at practice and the staff notices.", fx: { trust: -3 }, party: true }),
            O("Skip it", 1, { energy: 7 }, "Rest wins. {n} sends you photos of the chaos you missed.")])] }
      ] },
    wr: { role: "Your top receiver", trait: "Fiery perfectionist", color: "#1c7ed6", start: 0,
      perks: [[60, "Same page: +1 game grade"], [85, "Telepathy: +2 game grade"]],
      acts: [
        { id: "reps", name: "Extra reps", desc: "Tire out the arm, tighten the timing.", scenes: [
          SC("{n} wants to run the choice route until you two stop missing.", [
            O("Run it until it's perfect", 6, { wr: 5, acc: 1, energy: -8 }, "You finally hit the back-shoulder throw in rhythm. {n} hollers."),
            O("Mix in other routes", 5, { wr: 4, iq: 1, energy: -5 }, "Three routes, three reads. Everything gets cleaner."),
            O("Keep it light", 3, { wr: 2, energy: -2 }, "A relaxed session. A little sloppy, but it counts.")]),
          SC("{n} says you're late on the out route. They might be right.", [
            O("Listen and adjust", 6, { wr: 5, acc: 1, energy: -6 }, "You speed up your release and the out clicks."),
            O("Tell {n} to run it faster", 1, { wr: -3, energy: -4 }, "{n} bristles. It gets tense before it gets good."),
            O("Film it and review", 5, { wr: 4, iq: 1, energy: -5 }, "The film says you're both a little wrong. Nobody argues.")])] },
        { id: "film", name: "Film with {n}", desc: "Study the defense together.", scenes: [
          SC("{n} points at a cornerback who always bites on a double move.", [
            O("Plan a double move", 6, { wr: 5, iq: 1, edge: 1, energy: -4 }, "It goes into the game plan. A big play is waiting."),
            O("Note it for later", 4, { wr: 3, iq: 1, energy: -3 }, "A good read. You file it away.")]),
          SC("{n} wants more targets this week and says so.", [
            O("Promise to look for them", 4, { wr: 3, energy: -2 }, "'Just get me open,' says {n}. 'I'll do the rest.'", { p: 0.25, text: "You force a throw in the game and it costs you.", fx: { trust: -3 } }),
            O("Say the read decides", 5, { wr: 3, iq: 1, energy: -2 }, "{n} nods, a little grumpy, then respects it."),
            O("Tell {n} to earn it", 1, { wr: -4, energy: -2 }, "{n} stares. 'I'll earn it.'")])] },
        { id: "food", name: "Grab food", desc: "Talk about anything. Or nothing.", scenes: [
          SC("{n} wants to talk only about football.", [
            O("Go along", 3, { wr: 3, iq: 1, energy: -2 }, "Two hours of football talk. You learn a lot."),
            O("Steer it elsewhere", 5, { wr: 2, energy: 3 }, "Turns out {n} loves cooking shows. You never knew.")]),
          SC("{n} confides they feel pressure to prove themselves.", [
            O("Share your own nerves", 7, { wr: 5, char: 1 }, "A real talk. You leave closer than you came."),
            O("Pump them up", 5, { wr: 3, energy: -1 }, "A pep talk. {n} stands a little taller."),
            O("Change the subject", 1, { wr: -2 }, "Awkward. Not your best moment.")])] }
      ] },
    ol: { role: "Your center", trait: "Gentle giant who hates being ignored", color: "#2f9e44", start: 0,
      perks: [[60, "Protection: injuries 10% less likely"], [85, "The wall: injuries 20% less likely"]],
      acts: [
        { id: "bbq", name: "Linemen BBQ", desc: "Cook for the big guys. Costs a few bucks.", cost: 2, scenes: [
          SC("The line wants ribs, and they want the quarterback cooking.", [
            O("Grab the tongs", 6, { ol: 6, team: 2, energy: -4 }, "You burn half of it. They eat all of it. Respect earned."),
            O("Bring the groceries", 5, { ol: 5, energy: -3 }, "You pay, they cook. A fair trade."),
            O("Show up late", 1, { ol: -3, energy: 2 }, "The ribs are gone. So is some of the goodwill.")]),
          SC("{n} says nobody ever thanks the line.", [
            O("Give a toast", 6, { ol: 6, team: 2, energy: -3 }, "A toast to the guys up front. The yard gets loud."),
            O("Joke about it", 3, { ol: 3, energy: -1 }, "They laugh. They also remember."),
            O("Promise to protect them back", 5, { ol: 5, energy: -2 }, "'Wait, how?' says {n}. 'By not holding the ball.' Fair.")])] },
        { id: "pro", name: "Pass pro talk", desc: "Blitz pickup, hot reads, protections.", scenes: [
          SC("{n} wants to go over blitz pickup.", [
            O("Learn the calls", 6, { ol: 5, iq: 1, energy: -4 }, "You learn who slides where. Pockets get easier."),
            O("Teach {n} your hot reads", 5, { ol: 4, iq: 1, energy: -3 }, "{n} learns your hot routes. You're in sync.")]),
          SC("{n} says you hold the ball too long.", [
            O("Take the note", 6, { ol: 5, iq: 1, energy: -3 }, "You promise 2.5 seconds. {n} grins."),
            O("Say it's the line", 1, { ol: -5, energy: -2 }, "The room goes quiet. Not your finest move."),
            O("Laugh it off", 4, { ol: 3, energy: -1 }, "You both laugh. Fair enough.")])] },
        { id: "lift", name: "Lift with the line", desc: "6 a.m. in the weight room.", scenes: [
          SC("{n} invites you to lift with the big guys at 6 a.m.", [
            O("Lift with them", 6, { ol: 5, sta: 1, energy: -8 }, "The weight room is loud. They respect you for showing up."),
            O("Bring coffee for everyone", 5, { ol: 4, energy: -3 }, "Coffee wins friends."),
            O("Pass on 6 a.m.", 1, { ol: -1, energy: 3 }, "{n} says that's fine. {n} also noticed.")]),
          SC("{n} challenges you to a squat contest.", [
            O("Accept", 5, { ol: 5, sta: 1, energy: -8 }, "{n} wins. You still get a bear hug.", { p: 0.2, text: "You tweak something on the last rep.", fx: { injury: 1, energy: -3 } }),
            O("Judge it", 4, { ol: 3, energy: -2 }, "You referee. The line trusts the judge.")])] }
      ] },
    coach: { role: "Your head coach", trait: "Old school, hard to impress", color: "#7048e8", start: 0,
      perks: [[60, "Trusted: XP +6% and +1 coach trust a week"], [85, "Favorite: XP +12% and +2 coach trust a week"]],
      acts: [
        { id: "office", name: "Office hours", desc: "Sit down with the boss.", scenes: [
          SC("{n} has your last game on film and a long list of notes.", [
            O("Take notes", 6, { coach: 6, trust: 2, iq: 1, energy: -4 }, "A long session. {n} nods more than once."),
            O("Push back on one", 3, { coach: 2, trust: -1, iq: 1, energy: -3 }, "{n} respects it. Mostly."),
            O("Ask about the playbook", 5, { coach: 5, iq: 1, energy: -3 }, "{n} lights up and pulls out a binder.")]),
          SC("{n} asks what you'd call on 3rd and long.", [
            O("A safe sticks route", 5, { coach: 4, iq: 1, energy: -2 }, "'Predictable,' says {n}. 'But good.'"),
            O("The deep shot", 3, { coach: 2, trust: 1, energy: -2 }, "Bold. 'Don't tell the defense,' says {n}.", { p: 0.3, text: "{n} thinks you're reckless.", fx: { trust: -2 } }),
            O("Ask what {n} would call", 6, { coach: 5, iq: 1, energy: -2 }, "'Smart question,' says {n}.")])] },
        { id: "plan", name: "Game plan session", desc: "Help shape the week.", scenes: [
          SC("{n} wants your take on this week's defense.", [
            O("Hunt the weak spot", 6, { coach: 5, iq: 1, edge: 1, energy: -4 }, "You find one. It goes into the plan."),
            O("Run it by the receivers", 5, { coach: 4, wr: 2, energy: -3 }, "{n} likes that you think like a team."),
            O("Defer to the coaches", 3, { coach: 3, energy: -1 }, "You stay quiet. Safe, if forgettable.")]),
          SC("{n} says the offense changes this week and wants your buy-in.", [
            O("Back the new plan", 6, { coach: 5, trust: 2, energy: -3 }, "You sell it to the locker room. Coaches notice."),
            O("Ask why", 4, { coach: 3, iq: 1, energy: -2 }, "'Good question,' says {n}. The answer takes a while."),
            O("Quietly dislike it", 1, { coach: -3, energy: -1 }, "{n} can tell.")])] },
        { id: "walk", name: "Walk and talk", desc: "The human side of the job.", scenes: [
          SC("{n} asks about your plans after football.", [
            O("Be honest", 6, { coach: 5, char: 2, energy: -1 }, "{n} shares a story from their own first career."),
            O("Keep it professional", 3, { coach: 2 }, "Fine. A little stiff.")]),
          SC("{n} brings up leadership.", [
            O("Say you want to lead", 5, { coach: 4, team: 2, energy: -1 }, "'Then lead,' says {n}."),
            O("Say you'd rather learn", 4, { coach: 3, iq: 1, energy: -1 }, "{n} smiles for the first time all week.")])] }
      ] },
    fam: { role: "Family", trait: "Proud, worried, texts too much", color: "#c2255c", start: 50,
      perks: [[60, "Home cooking: +3 energy and +0.3 character a week"], [85, "Your rock: +5 energy and +0.6 character a week"]],
      acts: [
        { id: "call", name: "Call home", desc: "A phone call and a good cry, maybe.", scenes: [
          SC("{n} wants to know if you're eating enough.", [
            O("Tell the truth", 6, { energy: 4, char: 1 }, "{n} makes a plan and promises a care package."),
            O("Say you're fine", 3, { energy: 2 }, "{n} doesn't buy it."),
            O("Send a photo of your dinner", 5, { energy: 3 }, "It's a sad salad. {n} sends back three hearts.")]),
          SC("{n} says the whole street watches your games.", [
            O("Say hi to them", 6, { energy: 3, char: 1 }, "Half the street sends texts."),
            O("Say it's just a game", 2, { energy: 2 }, "{n} laughs. 'It's never just a game.'")])] },
        { id: "home", name: "Weekend at home", desc: "Costs a little to travel. Recharges you.", cost: 3, scenes: [
          SC("Your room at home is exactly how you left it.", [
            O("Sleep in", 5, { energy: 14 }, "Twelve hours of sleep. Nothing beats it."),
            O("Help around the house", 6, { energy: 6, char: 2 }, "You fix the screen door. {n} cries a little."),
            O("See old friends", 4, { energy: 6, pop: 2 }, "A night of old stories.")]),
          SC("{n} has your old jersey framed on the wall.", [
            O("Sign it", 5, { energy: 5, pop: 1 }, "They treat it like a museum piece."),
            O("Tease them about it", 4, { energy: 5 }, "{n} threatens to frame a baby photo next.")])] },
        { id: "advice", name: "Ask for advice", desc: "Sometimes you just need someone.", scenes: [
          SC("You've been stressed all week. {n} can tell.", [
            O("Talk it out", 7, { energy: 6, char: 2 }, "You feel lighter. 'Eat something,' says {n} anyway."),
            O("Say it's nothing", 2, { energy: 2 }, "{n} lets it go. For now.")]),
          SC("{n} tells you about a hard stretch they once lived through.", [
            O("Listen", 6, { energy: 5, char: 2 }, "A story you needed."),
            O("Share your own", 6, { energy: 5, char: 1 }, "Both of you tear up. Then laugh.")])] }
      ] },
    partner: { role: "Someone special", trait: "Funny, patient, a little competitive", color: "#d6336c", start: 10, love: true,
      perks: [[60, "Steady: +4 energy a week and fewer scandals"], [85, "In your corner: +1 game grade, and nights out almost never go wrong"]],
      acts: [
        { id: "coffee", name: "Coffee date", desc: "Small and sweet.", scenes: [
          SC("{n} picked a tiny cafe with terrible parking.", [
            O("Say you love it", 5, { energy: 4 }, "Good coffee, better conversation."),
            O("Joke about the parking", 4, { energy: 3 }, "{n} throws a napkin at you."),
            O("Talk about football", 2, { energy: 1 }, "{n} listens. For a while.")]),
          SC("{n} asks about the thing you never talk about: your fears.", [
            O("Be honest", 7, { energy: 5, char: 1 }, "You open up. It helps."),
            O("Make a joke", 3, { energy: 3 }, "{n} smiles and lets it go.")])] },
        { id: "date", name: "Date night", desc: "Dinner and something fun. Costs a few bucks.", cost: 3, scenes: [
          SC("{n} got tickets to something you know nothing about.", [
            O("Go all in", 6, { energy: 3, pop: 1 }, "You dance. Badly. It's wonderful."),
            O("Admit you're lost", 5, { energy: 4 }, "'Perfect,' says {n}. 'Learn with me.'"),
            O("Watch film on your phone", -3, { iq: 1, energy: -1 }, "{n} notices. Neither of you says anything.")]),
          SC("A fan interrupts your date three times.", [
            O("Pose for pictures", 3, { pop: 3, energy: -2 }, "You're gracious. {n} sighs quietly.", { p: 0.3, text: "{n} is cooler about it afterward.", bond: -3 }),
            O("Politely decline", 5, { energy: 3 }, "You keep it just the two of you.")])] },
        { id: "walk", name: "Evening walk", desc: "Quiet time, no phones.", scenes: [
          SC("It's quiet, and {n} asks where you see yourself in five years.", [
            O("Honest answer", 6, { energy: 4, char: 1 }, "A real conversation."),
            O("Joke about it", 3, { energy: 3 }, "{n} laughs, but wanted more.")]),
          SC("{n} offers to show up at your next game.", [
            O("Absolutely", 6, { energy: 3 }, "{n} will be in the stands."),
            O("Maybe later", 2, { energy: 1 }, "{n} nods. A beat too long.")])] }
      ] },
    agent: { role: "Your agent", trait: "Smooth talker, always on the phone", color: "#f08c00", start: 25,
      perks: [[60, "Deal maker: sponsor offers come more often and pay 20% more"], [85, "Closer: sponsors pay 40% more and sign longer deals"]],
      acts: [
        { id: "lunch", name: "Lunch with {n}", desc: "A business lunch on your dime.", cost: 2, scenes: [
          SC("{n} has two brand offers and one catch.", [
            O("Take the safe one", 5, { money: 3, pop: 1, energy: -2 }, "A steady paycheck. {n} nods."),
            O("Push for more", 4, { money: 5, energy: -3 }, "You negotiate hard and they blink first.", { p: 0.3, text: "They walk. {n} sighs.", fx: { money: -2 } }),
            O("Ask for advice", 6, { char: 1, energy: -1 }, "{n} gives a long, useful answer.")]),
          SC("{n} brings a contract and a pen.", [
            O("Read every line", 6, { money: 2, energy: -3 }, "You find a bad clause. {n} fixes it."),
            O("Sign quickly", 2, { money: 3, energy: -1 }, "Fast. {n} smiles. You hope it's fine.", { p: 0.3, text: "Turns out the clause cost you.", fx: { money: -4 } })])] },
        { id: "brand", name: "Brand workshop", desc: "Decide who you are in public.", scenes: [
          SC("{n} wants to build your personal brand.", [
            O("Do the shoot", 5, { pop: 4, energy: -5 }, "Great photos. Fans love them."),
            O("Keep it low-key", 4, { pop: 1, char: 2, energy: -2 }, "A quiet campaign. Authentic.")]),
          SC("{n} says you should pick a signature thing.", [
            O("Charity", 6, { pop: 2, char: 4, energy: -3 }, "A good fit."),
            O("Style", 4, { pop: 4, energy: -3 }, "People notice."),
            O("Football only", 5, { coach: 2, iq: 1, energy: -2 }, "{n} sighs, then admits it's smart.")])] },
        { id: "money", name: "Money planning", desc: "Make your money work.", scenes: [
          SC("{n} wants to talk about what you do with your money.", [
            O("Save most of it", 6, { money: 2, char: 1, energy: -2 }, "Boring and wise."),
            O("Invest in yourself", 5, { money: -1, iq: 1, energy: -1 }, "Training, travel, tools."),
            O("Splurge a little", 3, { pop: 2, money: -3 }, "A watch. A good one. Fans notice.")]),
          SC("{n} hands you a spreadsheet you don't understand.", [
            O("Ask questions", 6, { energy: -2, iq: 1 }, "By the end you're fluent."),
            O("Say you'll read it later", 1, {}, "You won't.")])] }
      ] },
    press: { role: "The beat reporter", trait: "Honest but sharp", color: "#0c8599", start: 25,
      perks: [[60, "Friendly coverage: +1 fans a week"], [85, "Hype man: +2 fans a week, and posts rarely backfire"]],
      acts: [
        { id: "interview", name: "Sit-down interview", desc: "Say something quotable.", scenes: [
          SC("{n} asks about the fight for the starting job.", [
            O("Praise your rival", 5, { pop: 2, char: 2, energy: -3 }, "Gracious. Fans like it."),
            O("Say you're the guy", 4, { pop: 3, energy: -3 }, "Confident. Some love it, some roll their eyes.", { p: 0.25, text: "Rival fans pile on.", fx: { pop: -2 } }),
            O("Dodge", 2, { energy: -2 }, "{n} prints 'no comment' as 'careful'.")]),
          SC("{n} asks about your worst game.", [
            O("Own it", 6, { pop: 1, char: 3, energy: -3 }, "Honest. Respect."),
            O("Blame the receivers", -4, { pop: -2, wr: -4, energy: -2 }, "{n} writes it down, word for word."),
            O("Say you'll fix it", 5, { char: 1, energy: -2 }, "A solid answer.")])] },
        { id: "record", name: "Off the record", desc: "Talk freely. Maybe.", scenes: [
          SC("{n} promises it's off the record.", [
            O("Speak freely", 5, { pop: 1, energy: -1 }, "You vent. {n} keeps it quiet.", { p: 0.25, text: "It leaks anyway. Awkward.", fx: { pop: -3, coach: -4 } }),
            O("Stay on message", 4, { char: 1, energy: -1 }, "{n} smiles. 'Fine.'")]),
          SC("{n} shares a tip about next week's opponent.", [
            O("Ask for more", 6, { iq: 1, edge: 1, energy: -1 }, "Some of it checks out."),
            O("Ignore it", 3, {}, "Probably the right call.")])] },
        { id: "pod", name: "Podcast guest spot", desc: "Go on air.", scenes: [
          SC("{n} invites you on a popular local podcast.", [
            O("Say yes", 5, { pop: 4, energy: -4 }, "You're a natural. The clip spreads."),
            O("Prep with film first", 5, { pop: 3, iq: 1, energy: -5 }, "You're sharp and prepared.")]),
          SC("{n} asks a spicy question live.", [
            O("Answer honestly", 5, { pop: 3, char: 1, energy: -3 }, "People respect it."),
            O("Redirect", 4, { pop: 1, energy: -2 }, "You make a joke. It works."),
            O("Fire back", 2, { pop: 4, char: -2, energy: -3 }, "A viral moment. Not all good.", { p: 0.3, text: "The clip gets ugly.", fx: { char: -5, pop: -2 } })])] }
      ] }
  };
  var P_ORDER = ["bestie", "wr", "ol", "coach", "fam", "partner", "agent", "press"];

  /* Things you can buy once. */
  var VENTURES = {
    guru: { name: "Private QB guru", desc: "A personal trainer. Skill XP +10%.", cost: 20 },
    nutri: { name: "Nutritionist and recovery", desc: "Fewer injuries (-12%) and +3 energy a week.", cost: 15 },
    software: { name: "Film software", desc: "Your reads get faster. Grades +1 a game, XP +5%.", cost: 10 },
    business: { name: "Local business", desc: "A restaurant with your name on it. Pays every week.", cost: 30 },
    foundation: { name: "Your foundation", desc: "Slowly builds character and legacy.", cost: 25 }
  };
  var V_ORDER = ["guru", "nutri", "software", "business", "foundation"];

  var BRANDS = [
    ["Gridiron Gear", 1, 0], ["Blitz Energy", 2, 0], ["Turf Sneakers", 3, 35], ["Pocket Pizza", 2, 0],
    ["Zeta Motors", 5, 55], ["Summit Watches", 6, 65], ["BigScreen TV", 4, 45], ["Rally Mobile", 3, 25],
    ["Arc Headphones", 4, 40], ["Prime Bank", 7, 70]
  ];

  /* The feed: what you post and how the fans take it. Weights are viral / solid / flop / backlash. */
  var POSTS = {
    hype: { name: "Hype post", desc: "Film clip of your best throw.", w: [0.12, 0.5, 0.3, 0.08] },
    thanks: { name: "Thank the fans", desc: "A sincere message. Safe and warm.", w: [0.06, 0.6, 0.32, 0.02] },
    trash: { name: "Talk trash", desc: "Call out this week's opponent. Big swing.", w: [0.25, 0.2, 0.15, 0.4] },
    throwback: { name: "Throwback photo", desc: "You at fourteen, in a helmet too big for you.", w: [0.1, 0.55, 0.33, 0.02] }
  };
  var POST_ORDER = ["hype", "thanks", "trash", "throwback"];

  /* Milestones: do the thing, get a one-time reward. */
  var GOALS = [
    { id: "circle", name: "Inner circle", desc: "Get three people to Close.", fx: { pop: 3, char: 2 }, done: function (s) { return PERSON_IDS().filter(function (p) { return bond(s, p) >= 60; }).length >= 3; }, prog: function (s) { return PERSON_IDS().filter(function (p) { return bond(s, p) >= 60; }).length + "/3"; } },
    { id: "ride", name: "Ride-or-die", desc: "Take someone all the way to 85.", fx: { iq: 1, char: 2 }, done: function (s) { return PERSON_IDS().some(function (p) { return bond(s, p) >= 85; }); }, prog: function (s) { return Math.round(Math.max.apply(null, PERSON_IDS().map(function (p) { return bond(s, p); }))) + "/85"; } },
    { id: "all", name: "Friends everywhere", desc: "Everyone at Friend or better.", fx: { pop: 4 }, done: function (s) { return PERSON_IDS().every(function (p) { return bond(s, p) >= 40; }); }, prog: function (s) { return PERSON_IDS().filter(function (p) { return bond(s, p) >= 40; }).length + "/8"; } },
    { id: "social", name: "Social butterfly", desc: "Hang out 20 times.", fx: { energy: 20 }, done: function (s) { return ensure(s).total >= 20; }, prog: function (s) { return Math.min(20, ensure(s).total) + "/20"; } },
    { id: "viral", name: "Gone viral", desc: "Have a post blow up.", fx: { pop: 6, money: 3 }, done: function (s) { return ensure(s).viral >= 1; }, prog: function (s) { return Math.min(1, ensure(s).viral) + "/1"; } },
    { id: "brand", name: "Brand name", desc: "Sign two sponsors.", fx: { pop: 3, money: 4 }, done: function (s) { return ensure(s).signed >= 2; }, prog: function (s) { return Math.min(2, ensure(s).signed) + "/2"; } },
    { id: "owner", name: "Business owner", desc: "Own three ventures.", fx: { char: 3, money: 5 }, done: function (s) { return Object.keys(ensure(s).owned).length >= 3; }, prog: function (s) { return Math.min(3, Object.keys(ensure(s).owned).length) + "/3"; } },
    { id: "captain", name: "Captain", desc: "Be voted team captain.", fx: { trust: 4, pop: 3 }, done: function (s) { return ensure(s).captain >= 1; }, prog: function (s) { return Math.min(1, ensure(s).captain) + "/1"; } }
  ];
  function PERSON_IDS() { return P_ORDER; }

  /* ---------- state ---------- */
  function first(name) { return String(name).replace(/^Coach /, "").split(" ")[0]; }
  function ensure(s) {
    if (!s.life) {
      s.life = { used: 0, chem: { ol: 50, wr: 50, coach: 50, team: 50 }, deals: [], offers: [], owned: {}, captain: 0, brand: 0, log: [], earned: 0, lastRun: -1 };
    }
    var l = s.life;
    if (!l.people) { // a new career, or one saved before the rework
      var cast = H.cast(s), who = H.pick(s, ["Mom", "Dad", "Grandma", "Your sister", "Your brother"]);
      l.people = {
        bestie: { name: H.randomName(s) }, wr: { name: cast.wr }, ol: { name: H.randomName(s) }, coach: { name: cast.coach },
        fam: { name: who }, partner: { name: H.randomName(s) }, agent: { name: H.randomName(s) }, press: { name: H.randomName(s) }
      };
      P_ORDER.forEach(function (id) {
        var p = l.people[id];
        p.short = id === "coach" ? p.name : id === "fam" ? p.name.replace(/^Your /, "your ") : first(p.name);
        p.bond = PEOPLE[id].start; p.idle = 2; p.seen = [];
      });
      l.chem.wr = Math.max(l.chem.wr, 30); // the old chemistry carries over
      l.total = 0; l.viral = 0; l.signed = 0; l.goals = {}; l.page = "home"; l.posts = 0; l.form = 0;
    }
    if (!l.goals) l.goals = {};
    return l;
  }
  function person(s, id) { return ensure(s).people[id]; }
  function bond(s, id) { var l = ensure(s); return CHEM_PEOPLE[id] ? l.chem[id] : l.people[id].bond; }
  function addBond(s, id, d) {
    var l = ensure(s);
    if (CHEM_PEOPLE[id]) l.chem[id] = H.clamp(l.chem[id] + d, 0, 100);
    else l.people[id].bond = H.clamp(l.people[id].bond + d, 0, 100);
  }
  function tierIdx(v) { var t = 0; TIERS.forEach(function (x, i) { if (v >= x[0]) t = i; }); return t; }
  function tierName(id, v) { return (PEOPLE[id].love ? LOVE_TIERS : TIERS)[tierIdx(v)][1]; }
  function perkLevel(s, id) { var v = bond(s, id); return v >= 85 ? 2 : v >= 60 ? 1 : 0; }
  function note(s, text) { var l = ensure(s); l.log.unshift(text); if (l.log.length > 6) l.log.pop(); }
  function chem(s, k, d) { var l = ensure(s); l.chem[k] = H.clamp(l.chem[k] + d, 0, 100); }
  function chemFx(s, k, d) { chem(s, k, d); }
  function fill(text, p) { return String(text).replace(/\{n\}/g, p.short); }

  /* ---------- how it feeds the game ---------- */
  function mods(s) {
    var l = ensure(s), c = l.chem;
    var off = (c.ol - 50) / 16 + (c.wr - 50) / 16 + (c.team - 50) / 30 + (l.captain ? 1 : 0);
    var low = Math.max(0, 50 - c.ol) / 250;
    var wr = perkLevel(s, "wr"), ol = perkLevel(s, "ol"), co = perkLevel(s, "coach"), pa = perkLevel(s, "partner");
    return {
      off: Math.round(H.clamp(off, -4, 5)),
      xp: 1 + (l.owned.guru ? 0.1 : 0) + (l.owned.software ? 0.05 : 0) + Math.max(0, c.coach - 50) / 400 + co * 0.06,
      inj: H.clamp(1 - (l.owned.nutri ? 0.12 : 0) + low - ol * 0.1, 0.65, 1.2),
      grade: Math.round(H.clamp((c.wr - 50) / 30 + (l.owned.software ? 1 : 0) + wr + (pa >= 2 ? 1 : 0), -2, 4)),
      trust: (c.coach - 50) / 100
    };
  }
  function legacy(s) {
    var l = ensure(s), v = 0;
    if (l.owned.foundation) v += 8;
    if (l.owned.business) v += 3;
    v += l.captain * 4;
    v += Object.keys(l.goals).length;
    return v;
  }

  /* ---------- weekly tick ---------- */
  function weekly(s) {
    var l = ensure(s), k = scale(s);
    l.used = 0;
    var team = l.chem.team; // the locker room fades toward neutral without attention
    l.chem.team = team > 50 ? Math.max(50, team - 1) : team < 50 ? Math.min(50, team + 1) : team;
    P_ORDER.forEach(function (id) { // people drift when you don't see them
      var p = l.people[id];
      if (p.idle >= 3) addBond(s, id, id === "partner" ? -2 : -1);
      p.idle++;
    });
    var pay = 0;
    l.deals = l.deals.filter(function (d) {
      if (s.flags.scandal && d.minChar > s.char) { note(s, d.brand + " dropped you after the headlines."); return false; }
      pay += d.pay; d.weeks--;
      if (d.weeks <= 0) { note(s, d.brand + " deal ended."); return false; }
      return true;
    });
    if (l.owned.business) pay += 2 * k + Math.round(s.pop / 25) * k * 0.4;
    pay = Math.round(pay);
    if (pay > 0) { s.money += pay; l.earned += pay; }
    var be = perkLevel(s, "bestie"), fa = perkLevel(s, "fam"), pa = perkLevel(s, "partner"), co = perkLevel(s, "coach"), pr = perkLevel(s, "press");
    s.energy = H.clamp(s.energy + (l.owned.nutri ? 3 : 0) + [0, 3, 6][be] + [0, 3, 5][fa] + (pa ? 4 : 0), 0, 100);
    s.char = H.clamp(s.char + (l.owned.foundation ? 0.5 : 0) + [0, 0.3, 0.6][fa], 0, 100);
    if (co) s.trust = H.clamp(s.trust + co, 0, 100);
    if (pr) s.pop = H.clamp(s.pop + pr, 0, 100);
    l.offers = l.offers.filter(function (o) { o.weeks--; return o.weeks > 0; });
    var agent = perkLevel(s, "agent");
    if (l.offers.length < 2 && l.deals.length < dealLimit(s) && s.pop >= 20 && H.chance(s, 0.12 + s.pop / 400 + l.brand * 0.04 + agent * 0.06)) offerDeal(s);
    l.brand = Math.max(0, l.brand - 0.25);
    checkGoals(s);
  }
  function dealLimit(s) { return 2 + (s.pop >= 70 ? 1 : 0); }
  function offerDeal(s) {
    var l = ensure(s), k = scale(s), ag = perkLevel(s, "agent");
    var pool = BRANDS.filter(function (b) {
      return b[1] * 6 <= s.pop + 20 && s.char >= b[2] &&
        !l.deals.some(function (d) { return d.brand === b[0]; }) && !l.offers.some(function (o) { return o.brand === b[0]; });
    });
    if (!pool.length) return;
    var b = H.pick(s, pool);
    var pay = Math.round(b[1] * k * (0.7 + s.pop / 100) * (H.isCollege(s) ? 0.7 : 1.4) * (1 + ag * 0.2));
    l.offers.push({ brand: b[0], pay: Math.max(1, pay), weeks: H.ri(s, 6, 12), term: H.ri(s, 8, 16) + ag * 3, minChar: b[2] });
    note(s, b[0] + " wants to sign you.");
    H.mail(s, b[0], "Sponsorship offer", b[0] + " wants to sign you for " + H.money(Math.max(1, pay)) + " a week. See the Money page in Life.", "life");
  }

  /* ---------- milestones ---------- */
  function checkGoals(s, quiet) {
    var l = ensure(s);
    GOALS.forEach(function (g) {
      if (l.goals[g.id] || !g.done(s)) return;
      l.goals[g.id] = true;
      var fx = {}; Object.keys(g.fx).forEach(function (key) { fx[key] = key === "money" ? g.fx[key] * scale(s) : g.fx[key]; });
      H.applyFx(s, fx);
      note(s, "Milestone: " + g.name + ".");
      H.mail(s, "Milestones", "Milestone: " + g.name, g.desc + " Reward: " + H.arrow(s, fx) + ".", "life");
      if (!quiet) s.queue.push({ k: "msg", title: "Milestone", blocks: [{ t: "big", text: g.name, tone: "gold" }, { t: "text", text: g.desc + " Done." }, { t: "text", text: H.arrow(s, fx), tone: "dim" }] });
    });
  }

  /* ---------- hangouts ---------- */
  function canAct(s) { return ["week", "gameday", "camp", "offseason", "nflOffseason"].indexOf(s.phase) >= 0 && !s.queue.length; }
  function activity(id, aid) { return PEOPLE[id].acts.filter(function (a) { return a.id === aid; })[0]; }

  /* Start a hangout: pay for it and put the scene on screen. */
  function start(s, pid, aid, auto) {
    var l = ensure(s), a = PEOPLE[pid] && activity(pid, aid), p = l.people[pid];
    if (!a || !canAct(s) || l.used >= SLOTS) return false;
    var cost = (a.cost || 0) * scale(s);
    if (cost > s.money) return false;
    l.used++; l.total++; p.idle = 0;
    if (cost) s.money -= cost;
    /* a scene you haven't seen yet, else the one you saw longest ago */
    var order = a.scenes.map(function (x, i) { return i; });
    var unseen = order.filter(function (i) { return p.seen.indexOf(pid + aid + i) < 0; });
    var pickIdx = unseen.length ? H.pick(s, unseen) : H.pick(s, order);
    p.seen = p.seen.filter(function (k) { return k !== pid + aid + pickIdx; });
    p.seen.push(pid + aid + pickIdx);
    if (p.seen.length > 40) p.seen.shift();
    if (auto) { resolve(s, pid, aid, pickIdx, 0, true); return true; }
    s.queue.push({ k: "scene", pid: pid, aid: aid, sc: pickIdx });
    return true;
  }

  /* Play out the choice. Returns nothing; pushes the result unless quiet. */
  function resolve(s, pid, aid, sc, oi, quiet) {
    var l = ensure(s), p = l.people[pid], a = activity(pid, aid), scene = a.scenes[sc], o = scene.opts[oi];
    if (!o) return;
    var k = scale(s), fx = {}, text = fill(o.text, p), bd = o.bond, before = bond(s, pid), tier0 = tierIdx(before);
    Object.keys(o.fx).forEach(function (key) { fx[key] = key === "money" ? o.fx[key] * k : o.fx[key]; });
    if (CHEM_PEOPLE[pid] && fx[pid] !== undefined) { bd = fx[pid]; delete fx[pid]; }
    var extra = "";
    if (o.risk) {
      var guard = (pid === "bestie" && perkLevel(s, "bestie") >= 2 ? 0.3 : 1) * (perkLevel(s, "partner") >= 2 ? 0.4 : perkLevel(s, "partner") ? 0.7 : 1) * (s.char < 40 && o.risk.party ? 1.5 : 1);
      if (H.chance(s, o.risk.p * guard)) {
        extra = fill(o.risk.text, p);
        Object.keys(o.risk.fx || {}).forEach(function (key) { fx[key] = (fx[key] || 0) + (key === "money" ? o.risk.fx[key] * k : o.risk.fx[key]); });
        if (o.risk.bond) bd += o.risk.bond;
      }
    }
    addBond(s, pid, bd);
    H.applyFx(s, fx);
    var after = bond(s, pid), tier1 = tierIdx(after), blocks = [{ t: "text", text: text }];
    if (extra) blocks.push({ t: "text", text: extra });
    var arrows = H.arrow(s, fx), line = p.short.replace(/^./, function (c) { return c.toUpperCase(); }) + " " + (bd > 0 ? (bd >= 6 ? "++" : "+") : bd < 0 ? (bd <= -4 ? "--" : "-") : "=");
    blocks.push({ t: "text", text: line + (arrows && arrows !== "Nothing changes" ? " | " + arrows : ""), tone: "dim" });
    if (tier1 > tier0) {
      var perks = PEOPLE[pid].perks.filter(function (x) { return before < x[0] && after >= x[0]; });
      blocks.push({ t: "big", text: tierName(pid, after), tone: "gold" });
      if (perks.length) blocks.push({ t: "text", text: "Perk unlocked: " + perks[0][1] });
      note(s, p.short + " is now " + tierName(pid, after) + ".");
      H.mail(s, p.name, "We're " + tierName(pid, after).toLowerCase() + " now", PEOPLE[pid].perks.filter(function (x) { return after >= x[0]; }).length ? "Perk unlocked: " + PEOPLE[pid].perks.filter(function (x) { return after >= x[0]; }).pop()[1] : p.short + " and you are getting closer.", "life");
    } else if (tier1 < tier0) note(s, "Things cooled with " + p.short + ".");
    else note(s, fill(a.name, p) + " with " + p.short + ".");
    if (!quiet) s.queue.unshift({ k: "msg", title: fill(a.name, p), blocks: blocks });
    checkGoals(s, quiet);
  }

  /* ---------- the feed ---------- */
  function post(s, kind) {
    var l = ensure(s), def = POSTS[kind];
    if (!def || !canAct(s) || l.used >= SLOTS) return;
    l.used++; l.posts++;
    var w = def.w.slice(), pr = perkLevel(s, "press");
    var hot = Math.min(1, s.pop / 100) * 0.12, bad = s.char < 40 ? 0.08 : 0;
    w[0] += hot + (l.form > 1 ? 0.05 : 0); w[3] += bad - pr * 0.05 - (kind === "trash" && l.form < 0 ? -0.1 : 0);
    w[2] -= hot * 0.5;
    var tot = w.reduce(function (a, b) { return a + Math.max(0, b); }, 0), r = H.rnd(s) * tot, i = 0;
    while (i < 3 && r >= Math.max(0, w[i])) { r -= Math.max(0, w[i]); i++; }
    var out = [
      { title: "It blows up", text: "A million views overnight. People you've never met are quoting you.", fx: { pop: 9, money: 2 }, viral: 1 },
      { title: "Solid post", text: "Fans pile into the replies with hearts and flames.", fx: { pop: 3 } },
      { title: "Crickets", text: "Eleven likes. Two are your mom.", fx: { pop: 0 } },
      { title: "Backlash", text: "It lands badly. Screenshots start flying and your coach sends a one-word text: 'Stop.'", fx: { pop: -4, char: -3, coach: -3 } }
    ][i];
    var fx = {}; Object.keys(out.fx).forEach(function (key) { fx[key] = key === "money" ? out.fx[key] * scale(s) : out.fx[key]; });
    if (out.viral) { l.viral++; l.brand += 1.5; }
    H.applyFx(s, fx);
    note(s, def.name + ": " + out.title.toLowerCase() + ".");
    s.queue.push({ k: "msg", title: def.name, blocks: [{ t: "big", text: out.title, tone: i === 0 ? "gold" : i === 3 ? "red" : undefined }, { t: "text", text: out.text }, { t: "text", text: H.arrow(s, fx), tone: "dim" }] });
    checkGoals(s);
  }

  /* ---------- actions ---------- */
  function act(s, id, rest) {
    var l = ensure(s);
    if (id === "page") { l.page = String(rest[0] || "home"); return; }
    if (id === "choose") return; // handled through the scene popup
    if (!canAct(s)) return;
    if (id === "hang") { start(s, rest[0], rest[1], false); }
    else if (id === "rest") {
      if (l.used >= SLOTS) return;
      l.used++; H.applyFx(s, { energy: 16 }); note(s, "A night off.");
    } else if (id === "post") { post(s, rest[0]); }
    else if (id === "deal") {
      var o = l.offers[Number(rest[0])];
      if (!o || l.deals.length >= dealLimit(s)) return;
      l.offers.splice(Number(rest[0]), 1);
      l.deals.push({ brand: o.brand, pay: o.pay, weeks: o.term, minChar: o.minChar });
      l.signed++;
      note(s, "Signed with " + o.brand + ".");
      H.mail(s, o.brand, "Welcome aboard", "Your deal is signed: " + H.money(o.pay) + " a week for " + o.term + " weeks.", "life");
      checkGoals(s);
    } else if (id === "pass") {
      l.offers.splice(Number(rest[0]), 1);
    } else if (id === "buy") {
      var v = VENTURES[rest[0]], c = v && v.cost * scale(s);
      if (!v || l.owned[rest[0]] || c > s.money) return;
      s.money -= c; l.owned[rest[0]] = true;
      note(s, "Started: " + v.name + ".");
      checkGoals(s);
    } else if (id === "captain") {
      if (!canRunCaptain(s)) return;
      l.lastRun = s.calYear || 0; l.used++;
      var score = l.chem.team + l.chem.coach * 0.4 + (s.starter ? 12 : -10) + (s.char - 50) * 0.3 + H.ri(s, -12, 12);
      if (score >= 88) {
        l.captain++; chem(s, "team", 6);
        note(s, "Voted team captain.");
        s.queue.push({ k: "msg", title: "Captain", blocks: [{ t: "text", text: "Your teammates voted you captain. The locker room follows you now." }] });
        checkGoals(s);
      } else { chem(s, "team", -2); note(s, "Lost the captain vote."); }
    }
  }
  function canRunCaptain(s) {
    var l = ensure(s);
    var yearOk = H.isCollege(s) ? s.year >= 2 : s.age >= 23;
    return !!(canAct(s) && s.starter && yearOk && l.used < SLOTS && l.lastRun !== (s.calYear || 0) && l.chem.team >= 60 && l.chem.coach >= 50 && !s.flags.scandal);
  }

  /* A scene is on screen: take the choice. */
  function choose(s, head, oi) {
    var o = activity(head.pid, head.aid).scenes[head.sc].opts[oi];
    if (!o) return false;
    s.queue.shift();
    resolve(s, head.pid, head.aid, head.sc, oi, false);
    return true;
  }
  function sceneView(s, q, btn) {
    var p = person(s, q.pid), a = activity(q.pid, q.aid), sc = a.scenes[q.sc];
    return { title: fill(a.name, p), blocks: [{ t: "heading", text: p.name + " | " + PEOPLE[q.pid].role }, { t: "text", text: fill(sc.text, p) },
      { t: "choices", items: sc.opts.map(function (o, i) { return btn("scene:" + i, fill(o.label, p), { desc: sceneHint(s, q.pid, o) }); }) }], actions: [] };
  }
  function sceneHint(s, pid, o) {
    var fx = {}; Object.keys(o.fx).forEach(function (k) { if (!(CHEM_PEOPLE[pid] && k === pid)) fx[k] = o.fx[k]; });
    var bd = CHEM_PEOPLE[pid] && o.fx[pid] !== undefined ? o.fx[pid] : o.bond;
    var mood = bd >= 6 ? "Bond ++" : bd > 0 ? "Bond +" : bd < -3 ? "Bond --" : bd < 0 ? "Bond -" : "Bond =";
    var arrows = H.arrow(s, fx, !!o.risk);
    return mood + (arrows === "Nothing changes" ? "" : ", " + arrows.replace(/ \(risky\)$/, "")) + (o.risk ? " (risky)" : "");
  }

  /* Fast forward: a hangout with whoever you've neglected longest. */
  function auto(s) {
    var l = ensure(s);
    if (!canAct(s)) return;
    while (l.used < SLOTS) {
      if (s.energy < 40) { act(s, "rest", []); continue; }
      var pid = P_ORDER.filter(function (id) { return id !== "partner" && id !== "agent" && id !== "press"; }).sort(function (a, b) { return bond(s, a) - bond(s, b); })[0];
      var a = PEOPLE[pid].acts.filter(function (x) { return !x.cost || x.cost * scale(s) <= s.money * 0.2; })[0] || PEOPLE[pid].acts[0];
      if (!start(s, pid, a.id, true)) act(s, "rest", []);
    }
  }

  /* After each game: winning together builds the room. */
  function gameResult(s, won, started) {
    var l = ensure(s);
    chem(s, "team", won ? 1.5 : -1);
    if (started) { chem(s, "ol", won ? 0.8 : -0.5); chem(s, "wr", won ? 0.8 : -0.5); }
    l.form = H.clamp((l.form || 0) + (won ? 1 : -1), -3, 3);
  }

  /* ---------- screens ---------- */
  function personCard(s, id, btn) {
    var p = person(s, id), v = Math.round(bond(s, id)), lv = perkLevel(s, id), perks = PEOPLE[id].perks;
    return { id: "life:page:p-" + id, name: p.name, role: PEOPLE[id].role, trait: PEOPLE[id].trait, color: PEOPLE[id].color,
      bond: v, tier: tierName(id, v), tierIdx: tierIdx(v), perk: lv ? perks[lv - 1][1] : "Next perk at " + perks[0][0] + ": " + perks[0][1].split(": ")[0],
      perkOn: !!lv, here: p.idle === 0, drifting: p.idle >= 3 && v > 0 };
  }

  function nav(s, btn, here) {
    var items = [["home", "People"], ["phone", "Phone"], ["money", "Money"], ["goals", "Milestones"]].map(function (x) {
      return { id: "life:page:" + x[0], label: x[1], on: here === x[0] };
    });
    return { t: "options", items: items };
  }
  function header(s, here, btn) {
    var l = ensure(s), left = Math.max(0, SLOTS - l.used);
    return [nav(s, btn, here),
      { t: "pips", label: "Hangouts left", n: left, of: SLOTS },
      { t: "chips", items: [["Energy", Math.round(s.energy) + "%", s.energy < 35 ? "bad" : ""], ["Fans", String(Math.round(s.pop)), ""], ["Cash", H.money(s.money), ""]] }];
  }

  function view(s, btn) {
    var l = ensure(s), page = l.page || "home", open = canAct(s), b = [], m = mods(s);
    var left = l.used < SLOTS;
    if (page.indexOf("p-") === 0 && PEOPLE[page.slice(2)]) {
      var id = page.slice(2), p = person(s, id), meta = PEOPLE[id], v = Math.round(bond(s, id));
      b.push({ t: "options", items: [{ id: "life:page:home", label: "< Everyone" }] });
      b.push({ t: "people", items: [personCard(s, id, btn)], solo: true });
      b.push({ t: "heading", text: "What it unlocks" });
      b.push({ t: "list", items: meta.perks.map(function (x) { return (v >= x[0] ? "[x] " : "[ ] ") + x[1] + (v >= x[0] ? "" : " (needs " + x[0] + ")"); }) });
      b.push({ t: "heading", text: "Spend time" });
      b.push({ t: "text", text: open ? (left ? "Pick something to do with " + p.short + ". It costs one of your " + SLOTS + " weekly hangouts." : "No hangouts left this week. Next week.") : "Finish what's on screen first." });
      b.push({ t: "choices", items: meta.acts.map(function (a) {
        var cost = (a.cost || 0) * scale(s);
        return btn("life:hang:" + id + ":" + a.id, fill(a.name, p), { desc: a.desc + (cost ? " (" + H.money(cost) + ")" : ""), disabled: !open || !left || cost > s.money });
      }) });
      return { title: p.name, blocks: b, actions: [] };
    }
    if (page === "phone") {
      b = header(s, "phone", btn);
      b.push({ t: "text", text: "Fans see what you post. Big names get bigger swings. " + (l.form > 1 ? "You're riding a hot streak." : l.form < -1 ? "A losing streak makes every post riskier." : "") });
      b.push({ t: "kv", rows: [["Posts so far", String(l.posts)], ["Times gone viral", String(l.viral)], ["Fans", String(Math.round(s.pop))]] });
      b.push({ t: "heading", text: "Post something" });
      b.push({ t: "choices", items: POST_ORDER.map(function (k) { return btn("life:post:" + k, POSTS[k].name, { desc: POSTS[k].desc, disabled: !open || !left, danger: k === "trash" }); }) });
      b.push({ t: "heading", text: "Or take the night" });
      b.push({ t: "choices", items: [btn("life:rest", "Night off", { desc: "Switch your phone off. Energy +16.", disabled: !open || !left })] });
    } else if (page === "money") {
      b = header(s, "money", btn);
      var k = scale(s);
      b.push({ t: "kv", rows: [["Brand deals", l.deals.length + " of " + dealLimit(s)], ["Brand money earned", H.money(l.earned)]] });
      if (l.offers.length) {
        b.push({ t: "heading", text: "Sponsor offers" });
        var items = [];
        l.offers.forEach(function (o, i) {
          items.push(btn("life:deal:" + i, "Sign with " + o.brand, { desc: H.money(o.pay) + " a week for " + o.term + " weeks", disabled: l.deals.length >= dealLimit(s) }));
          items.push(btn("life:pass:" + i, "Pass on " + o.brand, {}));
        });
        b.push({ t: "choices", items: items });
      } else b.push({ t: "text", text: "No offers right now. Fans, character and your agent bring them in." });
      if (l.deals.length) b.push({ t: "table", head: ["Sponsor", "Pays", "Weeks left"], rows: l.deals.map(function (d) { return [d.brand, H.money(d.pay) + "/wk", String(d.weeks)]; }) });
      b.push({ t: "heading", text: "Invest your money" });
      b.push({ t: "choices", items: V_ORDER.map(function (id2) {
        var vv = VENTURES[id2], c = vv.cost * k;
        if (l.owned[id2]) return btn("life:none:" + id2, vv.name + " (owned)", { desc: vv.desc, disabled: true });
        return btn("life:buy:" + id2, vv.name, { desc: vv.desc + " (" + H.money(c) + ")", disabled: !open || c > s.money });
      }) });
    } else if (page === "goals") {
      b = header(s, "goals", btn);
      b.push({ t: "text", text: "Each milestone pays out once. " + Object.keys(l.goals).length + " of " + GOALS.length + " done." });
      b.push({ t: "list", items: GOALS.map(function (g) { return (l.goals[g.id] ? "[x] " : "[ ] ") + g.name + ": " + g.desc + (l.goals[g.id] ? "" : " (" + g.prog(s) + ")"); }) });
      if (canRunCaptain(s)) b.push({ t: "choices", items: [btn("life:captain", "Run for team captain", { desc: "Uses a hangout. Needs a tight locker room." })] });
    } else {
      b = header(s, "home", btn);
      var fx = [];
      if (m.off) fx.push("offense " + (m.off > 0 ? "+" : "") + m.off);
      if (m.grade) fx.push("game grade " + (m.grade > 0 ? "+" : "") + m.grade);
      if (l.captain) fx.push("team captain");
      b.push({ t: "text", text: left ? "Who do you want to see this week? Every choice in a hangout moves the bond up or down. Close bonds unlock perks." : "That's your hangouts for the week. People notice who you skip." });
      b.push({ t: "people", items: P_ORDER.map(function (id2) { return personCard(s, id2, btn); }) });
      b.push({ t: "heading", text: "Locker room" });
      b.push({ t: "bars", rows: [["Chemistry", Math.round(l.chem.team), 100, CHEM_NAME.team.toLowerCase(), ""]] });
      b.push({ t: "text", text: "Effect on the field: " + (fx.join(", ") || "none yet") + "." });
      if (l.log && l.log.length) { b.push({ t: "heading", text: "Recent" }); b.push({ t: "list", items: l.log.slice(0, 4) }); }
      if (canRunCaptain(s)) b.push({ t: "choices", items: [btn("life:captain", "Run for team captain", { desc: "Uses a hangout. Needs a tight locker room." })] });
    }
    return { title: "Life", blocks: b, actions: [] };
  }

  var QBLife = { bind: bind, ensure: ensure, mods: mods, legacy: legacy, chemFx: chemFx, weekly: weekly, act: act, auto: auto, view: view,
    gameResult: gameResult, choose: choose, sceneView: sceneView, PEOPLE: PEOPLE, P_ORDER: P_ORDER, VENTURES: VENTURES, GOALS: GOALS, SLOTS: SLOTS,
    CHEM_NAME: CHEM_NAME, bond: bond, perkLevel: perkLevel, start: start, resolve: resolve };
  root.QBLife = QBLife;
  if (typeof module !== "undefined" && module.exports) module.exports = QBLife;
})(typeof window !== "undefined" ? window : globalThis);

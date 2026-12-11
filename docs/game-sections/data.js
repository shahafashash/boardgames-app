// PROTOTYPE data: a Game's content for the layout prototype. Rule text is quoted from
// the Law of Root (Oct 2025) PDF in the repo; Members, Threads and answers are illustrative.
window.DATA = (() => {
  const game = {
    name: "Root",
    mono: "Ro",
    hue: "var(--g-moss)",
    facts: [
      ["Players", "2–4", "2–6 with Riverfolk"],
      ["Best with", "4", null],
      ["Play time", "60–90 min", null],
      ["Complexity", "3.7 / 5", null],
      ["Modes", "Competitive", null],
      ["Rulebook", "Law of Root", "32 pages · accepted"],
    ],
    expansions: [
      { id: 1, name: "The Riverfolk Expansion", short: "Riverfolk", status: "ready", note: "Adds 2 factions, up to 6 players" },
      { id: 2, name: "The Underworld Expansion", short: "Underworld", status: "review", note: "Rulebook outline in review" },
      { id: 3, name: "The Marauder Expansion", short: "Marauder", status: "none", note: "No Rulebook yet" },
    ],
    documents: [
      { name: "Law of Root (Oct 2025)", pages: 32, kind: "Rules" },
      { name: "Root FAQ", pages: 4, kind: "FAQ" },
    ],
  };

  // Rules: id → { no, title, path, page, text[], kind }
  const rules = {
    "2.1.1": { no: "2.1.1", title: "Birds Are Wild", path: ["2 Key Concepts", "2.1 Cards"], page: 3, text: ["You can treat any bird card as a card of another suit, even if you must spend, take, or give multiple cards of the same suit."] },
    "2.1.2": { no: "2.1.2", title: "Ambush Cards", path: ["2 Key Concepts", "2.1 Cards"], page: 3, text: ["There are five ambush cards in the shared deck: one mouse, one rabbit, one fox, and two birds. They cannot be crafted. You may play one in battle to deal immediate hits (4.3.1)."] },
    "2.1.3": { no: "2.1.3", title: "Dominance Cards", path: ["2 Key Concepts", "2.1 Cards"], page: 3, text: ["There are four dominance cards matching the four suits. They cannot be crafted. You may play one to permanently change your victory condition (3.3)."] },
    "2.2.3": { no: "2.2.3", title: "Slots", path: ["2 Key Concepts", "2.2 Clearings and Paths"], page: 3, text: ["Each clearing has a number of building slots (white boxes). Whenever you place a building, it fills an open slot. You cannot place a building in a clearing with no open slots."] },
    "2.4.1": { no: "2.4.1", title: "Adjacency", path: ["2 Key Concepts", "2.4 Forests"], page: 3, text: ["A forest is adjacent to all clearings that touch it without crossing a printed path, and it is adjacent to all forests that are separated by only one printed path."] },
    "2.5": { no: "2.5", title: "Rule", path: ["2 Key Concepts"], page: 3, text: ["A player rules a clearing if they have more total warriors and buildings in it than each other player. (Tokens and pawns do not contribute to rule.) If there is a tie between players in a clearing, no one rules it."], citedBy: ["6.5.4", "3.3.1"] },
    "3.1": { no: "3.1", title: "How to Win", path: ["3 Victory"], page: 3, text: ["The first player to reach 30 victory points immediately wins the game."] },
    "3.1.1": { no: "3.1.1", title: "Ties", path: ["3 Victory", "3.1 How to Win"], page: 3, text: ["If multiple players reach 30 victory points simultaneously, the tied player closest in clockwise order to the current player wins. (This includes the current player.)"] },
    "3.3.1": { no: "3.3.1", title: "Activating", path: ["3 Victory", "3.3 Dominance Cards"], page: 3, text: ["During your Daylight, if you have at least 10 victory points, you may activate a dominance card in your hand by placing it in your play area. Remove your score marker from the score track. You can no longer score victory points."], references: ["2.5"] },
    "4.1.1": { no: "4.1.1", title: "Cost", path: ["4 Key Actions", "4.1 Craft"], page: 4, text: ["To craft a card, you must activate crafting pieces of the suits listed in the card’s bottom-left corner. A crafting piece’s suit matches its clearing. Each crafting piece may be activated only once per turn."] },
    "4.3.1": { no: "4.3.1", title: "Step 1: Defender May Ambush", path: ["4 Key Actions", "4.3 Battle"], page: 4, text: ["The defender may play one ambush card matching the clearing of battle. If so, resolve 4.3.1.I–II in order.", "I Foil Ambush. The attacker may also play an ambush card matching the clearing of the battle. If they do, the defender discards their ambush card and skips 4.3.1.II.", "II Resolve Ambush. The defender deals two hits immediately (4.3.6). Then, the defender discards the ambush card."] },
    "4.3.5": { no: "4.3.5", title: "Step 5: Count Hits", path: ["4 Key Actions", "4.3 Battle"], page: 4, text: ["The attacker and defender count up the hits they each deal from their rolled hits (4.3.3) and battle effects (4.3.2, 4.3.4).", "II Defenseless. If the defender has no warriors in the clearing of battle, the attacker deals an extra hit."] },
    "6.2.2": { no: "6.2.2", title: "The Keep", path: ["6 Marquise de Cat", "6.2 Faction Rules and Abilities"], page: 5, text: ["The Marquise can place pieces in the clearing with the keep token, and other players cannot. (Pieces may be moved into it. If the keep is removed, there is no way to place it on the map again.)"] },
    "6.5.4": { no: "6.5.4", title: "Build", path: ["6 Marquise de Cat", "6.5 Daylight"], page: 6, text: ["Place a building.", "I Choose Clearing and Building. Choose a clearing you rule. Choose whether you want to place a sawmill, workshop, or recruiter. You will place the leftmost building of its type from your faction board."], references: ["2.5"] },
  };

  const outline = [
    { no: "1", title: "Golden Rules", page: 2, kids: [] },
    { no: "2", title: "Key Concepts", page: 3, kids: [
      { no: "2.1", title: "Cards", page: 3, kids: ["2.1.1", "2.1.2", "2.1.3"] },
      { no: "2.2", title: "Clearings and Paths", page: 3, kids: ["2.2.3"] },
      { no: "2.4", title: "Forests", page: 3, kids: ["2.4.1"] },
      { no: "2.5", title: "Rule", page: 3, rule: "2.5", kids: [] },
    ] },
    { no: "3", title: "Victory", page: 3, kids: [
      { no: "3.1", title: "How to Win", page: 3, rule: "3.1", kids: ["3.1.1"] },
      { no: "3.3", title: "Dominance Cards", page: 3, kids: ["3.3.1"] },
    ] },
    { no: "4", title: "Key Actions", page: 4, kids: [
      { no: "4.1", title: "Craft", page: 4, kids: ["4.1.1"] },
      { no: "4.3", title: "Battle", page: 4, kids: ["4.3.1", "4.3.5"] },
    ] },
    { no: "5", title: "Setup", page: 4, kids: [] },
    { no: "6", title: "Marquise de Cat", page: 5, kids: [
      { no: "6.2", title: "Faction Rules and Abilities", page: 5, kids: ["6.2.2"] },
      { no: "6.5", title: "Daylight", page: 6, kids: ["6.5.4"] },
    ] },
  ];

  const q = (o) => ({ expansions: [], askBack: "", suggestion: "", answerable: true, flag: null, outOfDate: null, sketch: false, ...o });

  const threads = [
    { id: 1, when: "8 min ago", questions: [
      q({ id: 11, member: "Dana", av: "DA", question: "Omer’s Marquise and my Eyrie both have three pieces in the fox clearing. Who rules it?", expansions: ["Riverfolk"], verdict: "No one.",
        quote: "If there is a tie between players in a clearing, no one rules it.",
        answer: "It’s a tie, so neither of you rules the fox clearing. Only warriors and buildings count toward rule; Marquise wood tokens don’t.", cited: ["2.5"], sketch: true }),
      q({ id: 12, member: "Omer", av: "OM", question: "So can I still build a sawmill there?", expansions: ["Riverfolk"], verdict: "No.",
        quote: "Choose a clearing you rule.",
        answer: "Building needs a clearing you rule, and a tie means you don’t. Break the tie first, for example by moving one more warrior in.", cited: ["6.5.4", "2.5"] }),
    ] },
    { id: 2, when: "40 min ago", questions: [
      q({ id: 21, member: "Omer", av: "OM", question: "Can I play an ambush card when I’m the attacker?", verdict: "Only to foil", long: true,
        quote: "The attacker may also play an ambush card matching the clearing of the battle. If they do, the defender discards their ambush card and skips 4.3.1.II.",
        answer: "Only in answer to the defender’s ambush. If the defender plays a matching ambush card, you may play one too; theirs is discarded and deals no hits.", cited: ["4.3.1", "2.1.2"] }),
    ] },
    { id: 3, when: "1 h ago", questions: [
      q({ id: 31, member: "Maya", av: "MA", question: "If I attack a clearing with only their buildings in it, do I get a bonus hit?", verdict: "Yes.",
        quote: "If the defender has no warriors in the clearing of battle, the attacker deals an extra hit.",
        answer: "Yes. With no defending warriors there, you deal one extra hit on top of what you roll.", cited: ["4.3.5"] }),
    ] },
    { id: 4, when: "last week", questions: [
      q({ id: 41, member: "Lior", av: "LI", question: "When can I play a dominance card?", verdict: "At 10 points", long: true,
        quote: "During your Daylight, if you have at least 10 victory points, you may activate a dominance card in your hand by placing it in your play area.",
        answer: "In your Daylight, once you have at least 10 victory points. After that you stop scoring points and win only by the card’s condition.", cited: ["3.3.1"],
        outOfDate: { rule: "3.3.1 Activating", change: "changed", when: "when the FAQ was added" } }),
    ] },
    { id: 5, when: "last week", questions: [
      q({ id: 51, member: "Dana", av: "DA", question: "Can the Eyrie place a roost in the Marquise’s keep clearing?", verdict: "No.",
        quote: "The Marquise can place pieces in the clearing with the keep token, and other players cannot.",
        answer: "No player but the Marquise can place pieces there. The Eyrie can still move warriors in.", cited: ["6.2.2"] }),
    ] },
    { id: 6, when: "2 weeks ago", questions: [
      q({ id: 61, member: "Maya", av: "MA", question: "Can I spend a bird card as if it were a fox card?", verdict: "Yes.",
        quote: "You can treat any bird card as a card of another suit, even if you must spend, take, or give multiple cards of the same suit.",
        answer: "Yes. Birds are wild for spending, taking and giving, even several at once.", cited: ["2.1.1"] }),
    ] },
    { id: 7, when: "2 weeks ago", questions: [
      q({ id: 71, member: "Omer", av: "OM", question: "How long does a four-player game usually take?", verdict: "Not covered", long: true, answerable: false,
        quote: "", answer: "The Rulebook doesn’t cover this. The closest it gets is how the game ends.", cited: ["3.1"],
        suggestion: "Usually 60–90 minutes once everyone knows their faction; a first game often runs past two hours. This is general knowledge and may be off." }),
    ] },
    { id: 8, when: "3 weeks ago", questions: [
      q({ id: 81, member: "Lior", av: "LI", question: "Two of us hit 30 points on the same turn. Who wins?", verdict: "Closest clockwise", long: true,
        quote: "the tied player closest in clockwise order to the current player wins. (This includes the current player.)",
        answer: "The tied player closest clockwise to the current player, and that includes the current player.", cited: ["3.1.1"],
        flag: { member: "Dana", note: "We read it as “the current player always wins”. Check the page." } }),
    ] },
  ];

  return { game, rules, outline, threads, olderCount: 6 };
})();

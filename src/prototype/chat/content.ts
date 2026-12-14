// PROTOTYPE — sample content for "How does a Chat look and feel?" (#78). Throwaway.
// Every Question and answer is paraphrased from the Host-verified Question test set
// (evals/question-test-set.md on task/question-test-set); row ids are noted per exchange.
// Rulebook text is never quoted: the "quote" fields are paraphrases standing in for the
// word-for-word quote the real answer opens with (#9).

export type Cite = { label: string; book: string; heading?: string; page?: number; gist: string };
export type Kind = "ruling" | "shown" | "gap" | "outside" | "ask" | "failed";
export type Shape = "flowchart" | "scene" | "anatomy" | "comparison" | "term";

export type Exchange = {
  id: string;
  row: string; // test-set row
  by: string;
  at: string;
  question: string;
  kind: Kind;
  verdict?: string;
  verdictNote?: string;
  quote?: { cite: string; text: string };
  answer: string;
  offBook?: string; // the "Not from the Rulebook" block (outside Questions only)
  cites: Cite[];
  followsUp?: string; // id of the exchange it continues
  sketch?: "clearing" | "round" | "card";
  /* Caption: the headline for answers with nothing to rule on (kind "shown"). */
  title?: string;
  shape?: Shape;
  /* Short line under any headline (overrides the default note for non-rulings). */
  headNote?: string;
  /* Body forms, beyond plain text. */
  steps?: string[];
  sum?: { line: string; value: string }[];
  branches?: { when: string; then: string }[];
  table?: { cols: string[]; rows: string[][] };
  sides?: { base: { cite: string; text: string }; exp: { cite: string; text: string } };
  placeholder?: string; // no test-set row behind it: says so on screen
  flagged?: { by: string; note: string };
  stale?: string;
};

export type Divider = { divider: string; at: string };
export type Item = Exchange | Divider;
export const isDivider = (i: Item): i is Divider => "divider" in i;

const law = "Law of Root";
const ltp = "Learning to Play";

/* ── Tonight's Root Chat ───────────────────────────────────────── */
export const rootChat: Item[] = [
  {
    id: "e1", row: "R02", by: "Noa", at: "20:12", kind: "ruling",
    question: "Who rules a clearing when two players are tied?",
    verdict: "No one", verdictNote: "except the Eyrie",
    quote: { cite: "2.5", text: "Whoever has the most warriors and buildings in a clearing rules it; when that's tied, nobody does." },
    answer: "A tie for the most warriors plus buildings leaves the clearing without a ruler. The Eyrie are the exception: Lords of the Forest lets them rule a tied clearing as long as they have at least one piece there.",
    cites: [
      { label: "2.5", book: law, gist: "Rule: most warriors and buildings; a tie means no ruler." },
      { label: "7.2.2", book: law, gist: "Lords of the Forest: the Eyrie rule tied clearings they're in." },
    ],
  },
  {
    id: "e2", row: "R03", by: "Dan", at: "20:14", kind: "ruling", followsUp: "e1",
    question: "does the vagabond count toward that",
    verdict: "No",
    quote: { cite: "9.2.2", text: "The Vagabond's pawn is not a warrior." },
    answer: "The Vagabond pawn isn't a warrior, so it can't rule a clearing or stop anyone else ruling it. Tokens don't count either.",
    cites: [
      { label: "9.2.2", book: law, gist: "The Vagabond pawn is not a warrior." },
      { label: "2.5", book: law, gist: "Only warriors and buildings count toward rule." },
    ],
  },
  {
    id: "e3", row: "K2", by: "Maya", at: "20:31", kind: "ruling", sketch: "clearing",
    question: "Show me who rules this clearing: 2 cat warriors and a sawmill against 3 Eyrie warriors.",
    verdict: "The Eyrie", verdictNote: "a tie, broken by Lords of the Forest",
    quote: { cite: "7.2.2", text: "The Eyrie rule any clearing where they are tied for the most pieces, if they have a piece there." },
    answer: "Two warriors and a sawmill make 3 for the Marquise, against 3 Eyrie warriors: a tie, which would leave the clearing without a ruler. Lords of the Forest breaks it for the Eyrie.",
    cites: [
      { label: "2.5", book: law, gist: "Rule: most warriors and buildings." },
      { label: "7.2.2", book: law, gist: "Lords of the Forest." },
    ],
  },
  { divider: "The Riverfolk Expansion joined the table", at: "20:40" },
  {
    id: "e4", row: "RU6", by: "Shahaf", at: "20:52", kind: "gap",
    question: "a die rolled off the table, do we reroll?",
    answer: "Neither Rulebook says what to do when a die leaves the table. Agree on a ruling as a table before the next roll.",
    cites: [{ label: "4.3.3", book: law, gist: "Closest: rolling the dice in battle. Says nothing about dice that fall." }],
  },
  {
    id: "e5", row: "RU3", by: "Dan", at: "21:05", kind: "outside",
    question: "how long does a 4 player game take",
    answer: "The Rulebooks give no time for four players. The only figure is for two: 30–45 minutes a game.",
    offBook: "Four-player games often run 60–90 minutes, and longer while people are learning their factions. This is general knowledge, not your Rulebook, and may be wrong.",
    cites: [{ label: "p22", book: ltp, heading: "Scenarios", page: 22, gist: "The two-player note: 30–45 minutes." }],
  },
  {
    id: "e6", row: "R04", by: "Noa", at: "21:20", kind: "ruling",
    question: "I'm attacking with 2 warriors and roll a 3 and a 1. How many hits do I deal?",
    verdict: "2 hits", verdictNote: "capped by your warriors",
    quote: { cite: "4.3.3", text: "Rolled hits can't be more than your warriors in the battle's clearing." },
    answer: "As attacker you'd deal the higher roll, 3, but rolled hits are capped at your warriors in the clearing, so 2. The defender deals the lower roll, 1, if they have a warrior there.",
    cites: [{ label: "4.3.3", book: law, gist: "Roll dice; attacker takes the higher; hits capped by warriors." }],
  },
  {
    id: "e7", row: "R05", by: "Noa", at: "21:22", kind: "ruling", followsUp: "e6",
    question: "and if they have no warriors there at all?",
    verdict: "Defenseless", verdictNote: "+1 hit for you, none for them",
    quote: { cite: "4.3.5", text: "A defender with no warriors in the clearing takes an extra hit." },
    answer: "They're defenseless: you deal an extra hit, and they deal no rolled hits, because their cap is 0 warriors.",
    cites: [
      { label: "4.3.5", book: law, gist: "Defenseless: an extra hit." },
      { label: "4.3.3", book: law, gist: "Rolled hits capped by warriors." },
    ],
  },
];

/* The Question being answered in the wait state (R01) and the one queued behind it (R06). */
export const asking: Exchange = {
  id: "e8", row: "R01", by: "Maya", at: "21:31", kind: "ruling",
  question: "can I move into a clearing I don't rule?",
  verdict: "Yes", verdictNote: "if you rule where you start",
  quote: { cite: "4.2.1", text: "To move, you must rule the clearing you leave, the one you enter, or both." },
  answer: "You must rule the clearing you move from, the one you move into, or both. The Vagabond is the exception: Nimble lets him move regardless of rule, but entering a clearing with warriors Hostile to him costs an extra boot.",
  cites: [
    { label: "4.2.1", book: law, gist: "Moving: rule the origin, the destination, or both." },
    { label: "9.2.3", book: law, gist: "Nimble: the Vagabond ignores rule when moving." },
    { label: "9.2.9", book: law, gist: "Hostile warriors cost the Vagabond an extra boot." },
  ],
};
export const queued = { by: "Dan", question: "they ambushed me, can I do anything", row: "R06" };

/* Rules the search finds at ~7 s, before the model writes (some won't be cited). */
export const found: Cite[] = [
  { label: "4.2.1", book: law, gist: "Moving: rule the origin, the destination, or both." },
  { label: "9.2.3", book: law, gist: "Nimble: the Vagabond moves regardless of rule." },
  { label: "p5", book: ltp, heading: "Moving Around the Map", page: 5, gist: "Moving, explained for a first game." },
  { label: "9.2.9", book: law, gist: "Allies and Hostile factions." },
  { label: "2.5", book: law, gist: "Who rules a clearing." },
];
/* Earlier answers close to the Question being asked, shown during the wait. */
export const earlier = [
  { by: "Noa", when: "Tonight", question: "Who rules a clearing when two players are tied?", verdict: "No one", id: "e1" },
  { by: "Dan", when: "Tonight", question: "does the vagabond count toward that", verdict: "No", id: "e2" },
];

/* Typing states. */
export const typingRepeat = {
  by: "Shahaf",
  text: "cats: can I recruit twice if I spend birds",
  exact: { by: "Shahaf", when: "3 weeks ago", question: "cats: can I recruit twice if I spend birds for extra actions", verdict: "No", row: "R14", answer: "Recruit can be taken only once per turn, even with extra actions.", cite: "6.5.3" },
  similar: [{ by: "Noa", when: "Tonight", question: "Who rules a clearing when two players are tied?", verdict: "No one" }],
};
export const typingOtherGame = {
  by: "Dan",
  text: "in wingspan is there a hand limit",
  game: "Wingspan",
  earlier: { by: "Maya", when: "2 weeks ago", question: "is there a hand limit", verdict: "No hand limit", row: "W01" },
};

/* ── Last Thursday's Wingspan Chat (reopened) ─────────────────── */
const ws = "Wingspan Rulebook";
export const wingspanChat: Item[] = [
  {
    id: "w1", row: "W02", by: "Maya", at: "20:05", kind: "ruling",
    question: "How many eggs does it cost to play a bird into the fourth column?",
    verdict: "2 eggs", verdictNote: "from any of your birds",
    quote: { cite: "p6", text: "Playing further right costs eggs: none in column 1, one in columns 2–3, two in column 4." },
    answer: "Two eggs, discarded from any of your birds. Columns 2 and 3 cost one egg, and column 1 costs none.",
    cites: [{ label: "p6", book: ws, heading: "Option 1 › Play a bird", page: 6, gist: "Egg cost by column." }],
  },
  {
    id: "w2", row: "W03", by: "Maya", at: "20:06", kind: "ruling", followsUp: "w1",
    question: "what if I dont have any eggs",
    verdict: "You can't play it there",
    quote: { cite: "p6", text: "A bird whose full cost you can't pay can't be played." },
    answer: "If you can't pay the full cost, you can't play the bird in that column.",
    cites: [{ label: "p6", book: ws, heading: "Option 1 › Play a bird", page: 6, gist: "Pay the full cost or don't play." }],
  },
  {
    id: "w3", row: "WU4", by: "Dan", at: "20:30", kind: "ask",
    question: "can I remove a bird from my mat to make space",
    answer: "Is it to make room for a better bird, or to fix a bird you placed by mistake? The answer depends on which.",
    cites: [{ label: "p6", book: ws, heading: "Option 1", page: 6, gist: "Closest: at most 5 birds per habitat." }],
  },
  {
    id: "w4", row: "WU4b", by: "Dan", at: "20:31", kind: "gap", followsUp: "w3",
    question: "I put it in the wrong habitat by mistake",
    answer: "The Rulebook doesn't cover removing or moving a bird once it's played. Agree as a table whether Dan may fix the misplay.",
    cites: [{ label: "p6", book: ws, heading: "Option 1", page: 6, gist: "Closest: playing a bird. Nothing on undoing one." }],
  },
  {
    id: "w5", row: "W05", by: "Noa", at: "20:48", kind: "ruling",
    question: "All the dice left in the birdfeeder show the same food. Can I reroll them?",
    verdict: "Yes", verdictNote: "throw all 5 back in",
    quote: { cite: "p7", text: "When every die in the tray shows one face and you're about to gain food, you may reroll all five." },
    answer: "If every die in the tray shows the same face, even a single die, you may throw all 5 back in before gaining food. If the tray is empty, throw all 5 back in.",
    cites: [{ label: "p7", book: ws, heading: "Option 2 › Managing the Birdfeeder", page: 7, gist: "Rerolling the birdfeeder." }],
    stale: "The Host re-filed p7 under Managing the Birdfeeder on 12 Dec, after this answer.",
  },
  {
    id: "w6", row: "W04", by: "Shahaf", at: "21:10", kind: "ruling",
    question: "I need a fish but don't have one, can I pay with other food?",
    verdict: "Yes, 2 for 1", verdictNote: "only when playing a bird",
    quote: { cite: "p6", text: "When playing a bird, any 2 food may stand in for any 1." },
    answer: "Only when playing a bird: any 2 food tokens can stand in for any 1 food. The swap can't be used anywhere else.",
    cites: [{ label: "p6", book: ws, heading: "Option 1 › Play a bird", page: 6, gist: "2-for-1 food when playing a bird." }],
    flagged: { by: "Noa", note: "Waiting for the Host to check" },
  },
];

export const expansionsInPlay = [
  { name: "The Riverfolk Expansion", on: true },
  { name: "The Underworld Expansion", on: false },
];

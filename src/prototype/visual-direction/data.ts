// PROTOTYPE — throwaway sample data for "Which visual direction does the app take?" (#77).
// Player counts and times are box values used as sample content only; the Chat answers are
// paraphrased from the Host-verified Question test set (evals/question-test-set.md, rows R02, R03, R01).

export type Game = {
  id: string;
  name: string;
  players: string;
  time: string;
  weight: number; // complexity 1–5
  modes: string[];
  rulebook: boolean;
  expansions?: string[];
  fits: boolean; // fits tonight's "how many of us" (5)
};

export const games: Game[] = [
  { id: "blood-rage", name: "Blood Rage", players: "2–4", time: "60–90 min", weight: 2.9, modes: ["Competitive"], rulebook: false, fits: false },
  { id: "codenames", name: "Codenames", players: "2–8", time: "15 min", weight: 1.3, modes: ["Competitive"], rulebook: false, fits: true },
  { id: "here-to-slay", name: "Here to Slay", players: "2–6", time: "30–60 min", weight: 1.7, modes: ["Competitive"], rulebook: false, fits: true },
  { id: "root", name: "Root", players: "2–4", time: "60–90 min", weight: 3.8, modes: ["Competitive"], rulebook: true, expansions: ["The Riverfolk Expansion", "The Underworld Expansion"], fits: false },
  { id: "slay-the-spire", name: "Slay the Spire", players: "1–4", time: "45–90 min", weight: 2.8, modes: ["Co-op", "Solo"], rulebook: true, fits: false },
  { id: "talisman", name: "Talisman", players: "2–6", time: "90+ min", weight: 2.2, modes: ["Competitive"], rulebook: false, fits: true },
  { id: "wingspan", name: "Wingspan", players: "1–5", time: "40–70 min", weight: 2.4, modes: ["Competitive", "Solo"], rulebook: true, fits: true },
];

export const root = games.find((g) => g.id === "root")!;

export const rootDocs = [
  { name: "Learning to Play", kind: "Rules", rules: 60 },
  { name: "The Law of Root", kind: "Reference · numbered", rules: 541 },
];

export const rootChats = [
  { title: "Who rules a clearing when two players are tied?", verdict: "No one", by: "Noa", when: "Tonight", count: 2 },
  { title: "they ambushed me, can I do anything", verdict: "Yes, foil it", by: "Dan", when: "Last week", count: 1 },
  { title: "Two of us reach 30 points on the same turn. Who wins?", verdict: "Closest clockwise", by: "Maya", when: "Last week", count: 1 },
  { title: "cats: can I recruit twice if I spend birds", verdict: "No", by: "Shahaf", when: "3 weeks ago", count: 3 },
];

export type Cite = { label: string; book: string; gist: string };

export type Turn = {
  by: string;
  question: string;
  verdict?: string;
  answer: string;
  cites: Cite[];
  streaming?: boolean;
};

export const chat: Turn[] = [
  {
    by: "Noa",
    question: "Who rules a clearing when two players are tied?",
    verdict: "No one",
    answer:
      "When two players are tied for the most warriors plus buildings, nobody rules that clearing. The one exception is the Eyrie: their Lords of the Forest lets them rule a tied clearing as long as they have at least one piece there.",
    cites: [
      { label: "2.5", book: "Law of Root", gist: "Who rules a clearing: the most warriors and buildings; a tie means no ruler." },
      { label: "7.2.2", book: "Law of Root", gist: "Lords of the Forest: the Eyrie rule tied clearings where they have a piece." },
    ],
  },
  {
    by: "Dan",
    question: "does the vagabond count toward that",
    verdict: "No",
    answer:
      "The Vagabond pawn isn't a warrior, so it can't rule a clearing or stop anyone else from ruling it. Tokens don't count either.",
    cites: [
      { label: "9.2.2", book: "Law of Root", gist: "The Vagabond pawn is not a warrior." },
      { label: "2.5", book: "Law of Root", gist: "Only warriors and buildings count toward rule." },
    ],
  },
  {
    by: "Maya",
    question: "can I move into a clearing I don't rule?",
    answer: "Yes — as long as you rule the clearing you're moving from. You must rule the origin, the destination, or both",
    cites: [],
    streaming: true,
  },
];

export const tonight = { playing: 5, member: "Shahaf" };

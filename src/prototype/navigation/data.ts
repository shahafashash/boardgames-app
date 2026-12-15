// PROTOTYPE — sample content for "How is the app navigated, and how do sign-in and the Library look?" (#80). Throwaway.
// Game details are BGG data, never typed from memory:
//   Root, Slay the Spire: the Kaggle 2025 BGG dump, as read in research/library-sources.md (branch research/library-sources).
//   Wingspan, Codenames, Blood Rage, Talisman: boardgamefyi.com's BGG-derived API, read 2026-12-15.
//   Here to Slay and Twisted Cryptids had no record there, so they are left out rather than guessed.
// Modes are what a Member would enter (the list has no Mode field). Rule counts come from #14 / #15.
// Chats are paraphrased from the Host-verified Question test set (evals/question-test-set.md).

export type LibGame = {
  id: string;
  name: string;
  sub?: string;
  players: [number, number];
  best?: number;
  time: [number, number];
  weight: number;
  modes: string[];
  docs?: { name: string; rules: number }[];
  expansions?: string[];
  chats?: number;
};

export const library: LibGame[] = [
  { id: "blood-rage", name: "Blood Rage", players: [2, 4], best: 4, time: [60, 90], weight: 2.88, modes: ["Competitive"] },
  { id: "codenames", name: "Codenames", players: [2, 8], best: 6, time: [15, 15], weight: 1.26, modes: ["Competitive"] },
  {
    id: "root", name: "Root", sub: "A Game of Woodland Might and Right", players: [2, 4], best: 4, time: [60, 90], weight: 3.81, modes: ["Competitive"],
    docs: [{ name: "Learning to Play", rules: 60 }, { name: "The Law of Root", rules: 541 }],
    expansions: ["The Riverfolk Expansion", "The Underworld Expansion"], chats: 4,
  },
  { id: "slay-the-spire", name: "Slay the Spire", sub: "The Board Game", players: [1, 4], best: 2, time: [30, 150], weight: 2.94, modes: ["Co-op", "Solo"], docs: [{ name: "Rulebook", rules: 95 }] },
  { id: "talisman", name: "Talisman", sub: "Revised 4th Edition", players: [2, 6], best: 4, time: [90, 90], weight: 2.17, modes: ["Competitive"] },
  { id: "wingspan", name: "Wingspan", players: [1, 5], time: [40, 70], weight: 2.48, modes: ["Competitive", "Solo"], docs: [{ name: "Rulebook", rules: 31 }], chats: 1 },
];

export const byId = (id: string) => library.find((g) => g.id === id)!;
export const rootG = byId("root");

export const playersText = (g: LibGame) => (g.players[0] === g.players[1] ? `${g.players[0]}` : `${g.players[0]}–${g.players[1]}`);
export const timeText = (g: LibGame) => (g.time[0] === g.time[1] ? `${g.time[0]} min` : `${g.time[0]}–${g.time[1]} min`);
export const fits = (g: LibGame, n: number) => g.players[0] <= n && n <= g.players[1];

export const members = [
  { name: "Shahaf", host: true },
  { name: "Noa" },
  { name: "Dan" },
  { name: "Maya" },
];

/* Now Playing tonight (same for every Member). */
export const nowPlaying = { game: rootG, expansions: ["The Riverfolk Expansion"], setBy: "the Pick", at: "19:48" };

/* A Game's Chats, newest first: Verdict tag above the Question (#77). Rows R02, R06, R08, R14. */
export const rootChats = [
  { title: "Who rules a clearing when two players are tied?", verdict: "No one", by: "Noa", when: "Tonight", count: 7, live: true },
  { title: "they ambushed me, can I do anything", verdict: "Yes, foil it", by: "Dan", when: "Last week", count: 1 },
  { title: "Two of us reach 30 points on the same turn. Who wins?", verdict: "Closest clockwise", by: "Maya", when: "Last week", count: 1 },
  { title: "cats: can I recruit twice if I spend birds", verdict: "No", by: "Shahaf", when: "3 weeks ago", count: 3 },
];

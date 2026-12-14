// PROTOTYPE — every kind of answer, one example each, for "How does a Chat look and feel?" (#78).
// Paraphrased from the Host-verified Question test set (evals/question-test-set.md); the row id
// is on each case. Rulebook text is never quoted: "quote" fields are paraphrases. Cases with no
// test-set row carry `placeholder` and say so on screen.
import { rootChat, wingspanChat, asking, isDivider, type Exchange } from "./content";

const law = "Law of Root";
const ws = "Wingspan Rulebook";
const sts = "Slay the Spire Rulebook";
const pick = (id: string) => [...rootChat, ...wingspanChat].find((i) => !isDivider(i) && i.id === id) as Exchange;

export type Case = { n: string; name: string; e: Exchange };
export type Group = { title: string; blurb: string; cases: Case[] };

export const catalogue: Group[] = [
  {
    title: "The Rulebook settles it",
    blurb: "Headline: a Verdict, the answer in a few words.",
    cases: [
      { n: "1", name: "Yes or no", e: asking },
      { n: "2", name: "How many", e: pick("w1") },
      {
        n: "3", name: "Who, which or when",
        e: {
          id: "c3", row: "W08", by: "Noa", at: "21:40", kind: "ruling",
          question: "we tied on points, who wins",
          verdict: "Most leftover food", verdictNote: "still tied: you share the win",
          quote: { cite: "p5", text: "On a tie, the player with the most unused food tokens wins; if that's tied too, the victory is shared." },
          answer: "The tied player with the most unused food tokens wins. If that's tied as well, you share the victory.",
          cites: [{ label: "p5", book: ws, heading: "Game End and Scoring", page: 5, gist: "Breaking a tie on points." }],
        },
      },
      {
        n: "4", name: "A calculation",
        e: {
          id: "c4", row: "S06", by: "Dan", at: "20:22", kind: "ruling",
          question: "and if I have 2 strength? (it's 1 dmg per hit)",
          verdict: "6 per hit, 12 total", verdictNote: "Strength first, then double",
          quote: { cite: "p24", text: "Add Strength to each hit before Vulnerable doubles it." },
          answer: "Strength is added to each hit before Vulnerable doubles it, and every hit of a multi-hit is affected the same way.",
          sum: [
            { line: "1 damage + 2 Strength", value: "3" },
            { line: "× 2 for Vulnerable", value: "6 per hit" },
            { line: "× 2 hits", value: "12 total" },
            { line: "Then remove one Vulnerable token", value: "" },
          ],
          cites: [
            { label: "p24", book: sts, heading: "Abilities & Keywords › Vulnerable", page: 24, gist: "Vulnerable doubles damage from attacks." },
            { label: "p16", book: sts, heading: "The Ironclad › Strength", page: 16, gist: "Strength adds to each hit." },
          ],
        },
      },
      {
        n: "5", name: "What happens, what do I do",
        e: {
          id: "c5", row: "R10", by: "Shahaf", at: "21:44", kind: "ruling",
          question: "eyrie here, I can't build a roost anywhere for my decree, now what",
          verdict: "You fall into turmoil", verdictNote: "then your turn moves to Evening",
          quote: { cite: "7.7", text: "If you can't fully resolve the Decree, you fall into turmoil." },
          answer: "Turmoil happens in four steps, in this order:",
          steps: [
            "Lose 1 point for each bird card on the Decree, Viziers included.",
            "Discard the Decree, except the Viziers.",
            "Replace your leader with a new one, and tuck the Viziers back under it.",
            "End Daylight and go to Evening.",
          ],
          cites: [
            { label: "7.7", book: law, gist: "Turmoil: when the Decree can't be resolved." },
            { label: "7.7.1", book: law, gist: "Turmoil, step by step (7.7.1–7.7.4)." },
          ],
        },
      },
      {
        n: "6", name: "It depends",
        e: {
          id: "c6", row: "S11", by: "Maya", at: "20:50", kind: "ruling",
          question: "If one of us dies during the boss fight, is the game over?",
          verdict: "Depends", verdictNote: "on whether you play The Last Stand",
          quote: { cite: "p13", text: "When a player dies, the game ends at once in defeat." },
          answer: "It turns on one optional rule:",
          branches: [
            { when: "Without The Last Stand", then: "Yes. The game ends at once in defeat." },
            { when: "With The Last Stand", then: "The others may keep fighting the Boss. If anyone survives, the Act counts as beaten, but you can't go on to the next Act." },
          ],
          cites: [
            { label: "p13", book: sts, heading: "The Dead", page: 13, gist: "A death ends the game." },
            { label: "p23", book: sts, heading: "Optional Rules › The Last Stand", page: 23, gist: "Fight on after a death." },
          ],
        },
      },
      {
        n: "10", name: "Advice the Rulebook gives",
        e: {
          id: "c10", row: "S14", by: "Noa", at: "19:58", kind: "ruling",
          question: "Which character is easiest for a first game?",
          verdict: "Ironclad or Silent",
          quote: { cite: "p2", text: "For a first game, the Ironclad and the Silent are the easiest to learn." },
          answer: "The Rulebook ranks the four characters for a first game:",
          table: { cols: ["Character", "For a first game"], rows: [["The Ironclad", "Easiest"], ["The Silent", "Easiest"], ["The Defect", "Harder"], ["The Watcher", "Hardest"]] },
          cites: [{ label: "p2", book: sts, heading: "Your First Game", page: 2, gist: "Which characters to start with." }],
        },
      },
      {
        n: "15", name: "Base game and Expansion disagree",
        e: {
          id: "c15", row: "—", by: "Shahaf", at: "21:50", kind: "ruling",
          question: "A Question where an Expansion changes the base game's rule",
          verdict: "What the Expansion says", verdictNote: "the Expansion changes this",
          answer: "With the Expansion in play, its Rule replaces the base game's. Both are shown so the table sees what changed.",
          sides: {
            base: { cite: "Base Rule", text: "What the base game's Rulebook says." },
            exp: { cite: "Expansion Rule", text: "What the Expansion's Rulebook says instead." },
          },
          cites: [
            { label: "Base", book: "Base game Rulebook", gist: "The Rule the Expansion changes." },
            { label: "Exp.", book: "Expansion Rulebook", gist: "The Rule that applies now." },
          ],
          placeholder: "No test-set row covers this yet, so the words are stand-ins. Only the layout is real.",
        },
      },
    ],
  },
  {
    title: "Nothing to rule on: you asked to be shown",
    blurb: "Headline: a Caption naming what's shown, never a Verdict.",
    cases: [
      {
        n: "7", name: "Show me: a flowchart",
        e: {
          id: "c7", row: "K1", by: "Maya", at: "19:40", kind: "shown", shape: "flowchart", sketch: "round",
          question: "Can you draw the order of a combat round?",
          title: "A combat round, step by step",
          answer: "Your turn, then the enemies' turn, then repeat until the combat ends.",
          cites: [
            { label: "p12", book: sts, heading: "Combat Round › Player Turn", page: 12, gist: "Start of turn, play, end of turn." },
            { label: "p13", book: sts, heading: "Combat Round › Enemy Turn", page: 13, gist: "Enemies act, top row first." },
          ],
        },
      },
      {
        n: "7", name: "Show me: the parts of a component",
        e: {
          id: "c7b", row: "K3", by: "Dan", at: "19:44", kind: "shown", shape: "anatomy", sketch: "card",
          question: "What are the parts of a player card?",
          title: "The parts of a player card",
          answer: "The banner's colour shows rarity: grey common, blue uncommon, yellow rare. Starter cards have grey banners and grey borders, and upgrades show green text.",
          cites: [
            { label: "p7", book: sts, heading: "Your Deck › Banner & Rarity", page: 7, gist: "Rarity by banner colour." },
            { label: "p7b", book: sts, heading: "Card Types", page: 7, gist: "Attack, Skill, Power." },
          ],
        },
      },
      { n: "8", name: "A ruling that also needs a drawing (Verdict wins)", e: pick("e3") },
      {
        n: "9", name: "What does a term mean",
        e: {
          id: "c9", row: "—", by: "Noa", at: "20:18", kind: "shown", shape: "term",
          question: "what does vulnerable do",
          title: "Vulnerable",
          answer: "Attacks on a Vulnerable target deal double damage, every hit of a multi-hit included. One Vulnerable token comes off once the attack is done; tokens don't wear off at the end of the round.",
          cites: [
            { label: "p24", book: sts, heading: "Abilities & Keywords › Vulnerable", page: 24, gist: "Vulnerable doubles damage." },
            { label: "p18", book: sts, heading: "FAQs & Random Rules", page: 18, gist: "Tokens stay at the end of the round." },
          ],
          placeholder: "No test-set row asks this. The meaning is put together from rows S05 and S08.",
        },
      },
    ],
  },
  {
    title: "The Rulebook doesn't answer it",
    blurb: "Headline: Not in the Rulebook. Never a Verdict, since that would be a guessed rule.",
    cases: [
      { n: "11", name: "The rules are silent", e: pick("e4") },
      {
        n: "12", name: "Outside the rules",
        e: {
          id: "c12", row: "SU5", by: "Dan", at: "21:02", kind: "outside",
          question: "whats the best strategy vs the act 1 boss",
          headNote: "a suggestion follows",
          answer: "The Rulebook explains how a Boss fight is set up and played, not how to win it.",
          offBook: "Build up Block and damage for the Boss before you reach it, and rest or Smith at Campfires on the way. This is general knowledge, not your Rulebook, and may be wrong.",
          cites: [{ label: "p9", book: sts, heading: "Boss", page: 9, gist: "Closest: what a Boss is. No strategy." }],
        },
      },
      { n: "13", name: "Partly covered", e: { ...pick("e5"), headNote: "for 4 players · the 2-player time is cited" } },
      { n: "14", name: "Unclear what you mean", e: pick("w3") },
    ],
  },
  {
    title: "Something went wrong",
    blurb: "Headline: says the answer stopped, so nobody relies on half an answer.",
    cases: [
      {
        n: "17", name: "The answer stopped partway",
        e: {
          id: "c17", row: "R06", by: "Dan", at: "21:34", kind: "failed",
          question: "they ambushed me, can I do anything",
          headNote: "at 18 s · don't rely on what's below",
          answer: "If you hold an ambush card matching the clearing, you can play it to…",
          cites: [{ label: "4.3.1", book: law, gist: "Ambush cards in battle." }],
        },
      },
    ],
  },
];

export const allCases = catalogue.flatMap((g) => g.cases);

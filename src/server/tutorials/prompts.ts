// What the model is asked to write a Tutorial: the shapes it must fill and the words around them.
// The prompts are the measured ones of prototypes/tutorial-gen (#83).
import { LESSON_KINDS } from "../../shared/tutorials.ts";
import { LESSON_RULES, LESSONS, STEPS, type Planned, type Teachable } from "../guards/tutorial.ts";

/** A Rule with all its words, errata included. */
export type Taught = Teachable & { words: string };

/** The most characters of headings the plan is given, so that it fits the model's context. */
const HEADINGS_MAX = 14_000;
/** The same for the words of the Rules of one lesson or of the round. */
const WORDS_MAX = 17_000;

const string = { type: "string" };
const integer = { type: "integer" };
const array = (items: object, more: object = {}) => ({ type: "array", items, ...more });
const object = (properties: Record<string, object>) => ({ type: "object", properties, required: Object.keys(properties) });

const heading = ({ path, title }: Teachable) => [...path, title].join(" › ");

/**
 * The Rules whose headings the plan is shown, numbered by their place here. A long book is cut back
 * to its outer headings; `keep` are shown whatever their depth.
 */
export function outline<T extends Teachable>(rules: T[], keep: Set<number>): T[] {
  let shown = rules;
  const size = () => shown.reduce((sum, rule) => sum + heading(rule).length + 7, 0);
  for (let depth = 4; depth >= 0 && size() > HEADINGS_MAX; depth--) shown = rules.filter((rule) => rule.path.length <= depth || keep.has(rule.id));
  return shown;
}

/** The most of the Rule about winning that the plan is given. */
const AIM_MAX = 700;
const AIM = /\b(winning|victory|how to win|goal|object(ive)? of the game|aim of the game)\b/i;

export function planAsk(game: string, shown: Taught[], must: Taught[]) {
  // Headings alone don't say what the players are after.
  const aim = shown.find((rule) => AIM.test(heading(rule)));
  const heads = shown.map((rule, i) => `[${i + 1}] ${heading(rule)}`).join("\n");
  const list = must.map((rule) => `[${shown.indexOf(rule) + 1}]`).join(", ");
  return {
    format: object({
      goal: string,
      lessons: array(object({ title: string, teaches: string, kind: { type: "string", enum: LESSON_KINDS }, rules: array(integer, { maxItems: LESSON_RULES }) }), { minItems: LESSONS.min, maxItems: LESSONS.max }),
    }),
    maxTokens: 1500,
    prompt: `You are planning a Tutorial that teaches a group of friends to play ${game} for the first time, together at the table.
Below are the headings of the Rules in its Rulebook, numbered. Plan 5 to 7 short lessons in teaching order: what the game is about and how you win, setting up, how a turn or round goes, then the few concepts needed to finish a first game. Together the lessons must cover: every setup step needed for a first game; how each fight, round or encounter is set up and what follows it (such as rewards), if the game has them; how a turn goes for every side (players and the game itself); and how the game or each part of it ends. Leave out rare cases, FAQs, variants and card-specific interactions; they can be looked up later.
For each lesson give a title, one sentence on what the players will be able to do after it, its kind (lessons about playing a turn or round are "turn"), and the numbers of the Rules it teaches (only numbers from the list, at most ${LESSON_RULES}).${list ? `\nThese Rules must be taught: ${list}.` : ""}
In "goal", write one sentence of your own (not a heading) saying what the players are trying to do, using only what ${aim ? "the headings and the words on winning below" : "the headings"} show.
${aim ? `\nOn winning:\n${aim.words.slice(0, AIM_MAX)}\n` : ""}
Rule headings:
${heads}`,
  };
}

/** The Rules numbered from 1, long ones cut so that all fit. */
function words(rules: Taught[]) {
  // The longest a single Rule may be, so that the whole fits: short ones leave room for long ones.
  let room = WORDS_MAX;
  const sorted = rules.map((rule) => rule.words.length).sort((a, b) => a - b);
  let most = WORDS_MAX;
  for (const [i, length] of sorted.entries()) {
    const share = Math.floor(room / (sorted.length - i));
    if (length > share) {
      most = share;
      break;
    }
    room -= length;
  }
  return rules.map((rule, i) => `[${i + 1}] ${heading(rule)}\n${rule.words.slice(0, most)}`).join("\n\n");
}

export function lessonAsk(game: string, { title, teaches, kind }: Planned, rules: Taught[]) {
  return {
    format: object({
      steps: array(object({ say: string, cites: array(integer, { minItems: 1, maxItems: 4 }) }), { minItems: STEPS.min, maxItems: STEPS.max }),
      try_it: string,
      check: object({ question: string, choices: array(string, { minItems: 3, maxItems: 3 }), answer: string, why: string, cites: array(integer, { maxItems: 3 }) }),
      not_covered: string,
    }),
    maxTokens: 1500,
    prompt: `You are writing one lesson of a Tutorial that teaches ${game} to a group of friends playing it for the first time, at the table.
Lesson: ${title}. After it, the players can: ${teaches}
Use ONLY the numbered Rules below. Do not add anything they don't say; if something the lesson needs is missing, say so in "not_covered" (else "").
- "steps": 2 to 8 steps in the order the group would do or learn them. Each "say" is one or two plain sentences a teacher would read aloud, in your own words (no long quotes). Cite the numbers of the Rules that actually say it (not a title or heading Rule).${kind === "setup" ? "\n- This is setting up: the steps must get the table ready to play, covering every setup action in the Rules in their order (join short ones into one step). Leave out what isn't something to set up." : ""}
- Rule numbers go in "cites" only, never in the words.
- "try_it": one short thing the group does with the real components right now to practise this lesson (or "" if nothing fits).
- "check": one multiple-choice question with 3 choices that tests the most important point, the right choice copied exactly as "answer", a one-sentence "why", and its Rule numbers.

Rules:
${words(rules)}`,
  };
}

/** `parts` are the turn lessons: a list of boxes is asked for each, so that no side is left out. */
export function roundAsk(game: string, parts: Planned[], rules: Taught[]) {
  const lists = parts.map((_, i) => `part_${i + 1}`);
  const boxes = array(object({ label: string, rule: integer }), { minItems: 1, maxItems: 6 });
  const named = parts.map((part, i) => {
    const numbers = rules.flatMap((rule, at) => (part.rules.includes(rule.id) ? [`[${at + 1}]`] : []));
    return `- "${lists[i]}": ${part.title}, from Rules ${numbers.join(", ")}`;
  });
  return {
    format: object({ title: string, ...Object.fromEntries(lists.map((list) => [list, boxes])), ends_when: string }),
    maxTokens: 900,
    prompt: `Draw one round of ${game} as boxes in the order they happen, using ONLY the Rules below. Each box is a short phase or step (max 5 words) with the number of the Rule it comes from. The round has these parts, in order; give each its own list of boxes:
${named.join("\n")}
Don't add a box for going back to the start: the app draws that. "title": a few words. "ends_when": what ends it, if the Rules say (else ""). Labels are plain words, no numbers or page references.

Rules:
${words(rules)}`,
  };
}

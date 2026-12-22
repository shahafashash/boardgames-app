// Answering one Question: find the Rules, ask the model for JSON of a fixed shape, and let the guards
// check what it wrote. No tools and no second guess: a fixed pipeline.
import { BODIES, COVERAGES, SKETCH_KINDS, headline, type Answer, type Unfinished } from "../../shared/chats.ts";
import { checkAnswer, clean, findQuote } from "../guards/index.ts";
import type { openOllama } from "../model/index.ts";
import type { ModelRule, openModelSearch } from "../search/model-search.ts";
import { pointsBack, shows } from "../sketches/kinds.ts";
import { field } from "./partial.ts";

/** The most the model may write for one answer. */
const ANSWER_TOKENS = 900;

const string = (description?: string) => ({ type: "string", ...(description ? { description } : {}) });

/**
 * The shape the model must write, in the order it writes it: the quote comes before the answer, and
 * the Verdict before or after the explanation.
 */
const shape = (rules: number, verdictLast: boolean) => {
  const verdict = { verdict: string("a few words, only when the Rules settle it") };
  return {
  type: "object",
  properties: {
    quote: string('the sentence(s) from the Rules that settle it, word for word, or ""'),
    ...(verdictLast ? {} : verdict),
    caption: string("what is shown, only when nothing is ruled on"),
    answer: string(),
    ...(verdictLast ? verdict : {}),
    coverage: { type: "string", enum: COVERAGES },
    body: { type: "string", enum: BODIES },
    steps: { type: "array", items: string(), description: "the steps in order, when body is steps" },
    sum: { type: "array", items: { type: "object", properties: { line: string(), value: string() }, required: ["line", "value"] }, description: "the working, when body is sum" },
    table: { type: "object", properties: { cols: { type: "array", items: string() }, rows: { type: "array", items: { type: "array", items: string() } } }, required: ["cols", "rows"], description: "when body is table" },
    sides: {
      type: "object",
      properties: {
        base: { type: "object", properties: { text: string(), cited: { type: "integer", minimum: 1, maximum: rules } }, required: ["text"] },
        expansion: { type: "object", properties: { text: string(), cited: { type: "integer", minimum: 1, maximum: rules } }, required: ["text"] },
      },
      required: ["base", "expansion"],
      description: "when body is base_vs_expansion",
    },
    cases: { type: "array", items: { type: "object", properties: { when: string(), then: string() }, required: ["when", "then"] }, description: 'one per case, when the verdict is "Depends"' },
    cited: { type: "array", items: { type: "integer", minimum: 1, maximum: rules } },
    answerable: { type: "boolean" },
    ask_back: string('one short question back, or ""'),
    suggestion: string('the "Not from the Rulebook" block, or ""'),
    visual: { type: "object", properties: { kind: { type: "string", enum: SKETCH_KINDS }, brief: string() }, required: ["kind", "brief"] },
  },
  required: ["quote", ...(verdictLast ? ["answer", "verdict"] : ["verdict", "answer"]), "coverage", "body", "cited", "answerable", "ask_back", "suggestion", "visual"],
  };
};

/** Said first and the same every time, so the model can reuse its work on them. */
export const INSTRUCTIONS = `You help a group of friends with the rules of the board game on their table.
Answer ONLY from the numbered Rules you are given. Never use what you know about this or any other game as a rule, and never suggest house rules. Put the numbers of every Rule you used in "cited".

First fill "quote": copy, word for word, the sentence(s) from the Rules that directly settle the Question. If no sentence settles it, "quote" is "" and the Question is not answerable.
Silence is not a rule: never answer "no, you can't" (or "yes, you can") because the Rules don't mention something. Only a Rule that says so settles it.
Examples of silence (from another game): "Can I give my cards to another player?" when no Rule mentions giving cards: quote "", answerable=false. Wrong: "No, the rules don't allow giving cards." A Rule about something nearby (looking at the top cards) does not settle a different Question (looking through the whole pile).
A Rule that lets you do something in one case says nothing about other cases: never turn it into "only then".

"verdict": the ruling in a few words (a word, a number, an outcome or "Depends"), only when answerable. Otherwise "". It is the outcome for the person asking and their side. Check who did it: when their own side does what loses, they lose; when another side does it, the asker's side gains by it, so say what that means for the asker. Example (from another game): the Rule says whoever draws the joker is out. "They drew the joker, what now": the verdict is "They are out", never "You are out".
"answer": 1 to 4 sentences in plain language, about the same player or side as the Question. A follow-up keeps everything the Question before it set up: work the whole result out again with all of it. Keep every condition of the quoted Rule: who it applies to, limits, "only when", "even if", exceptions. Never mention a Rule by the number you were given it under, in brackets or as "Rule 3": the app shows which ones you cited.
When a Rule for one faction or character changes a general Rule, the specific Rule wins: say so and cite both. An errata note wins over the Rule it corrects.
"body": "text", unless the answer is best read as steps, a sum, a table or base game beside Expansion. Then fill the one field of that name ("steps", "sum", "table" or "sides") and leave the others out. A "sum" is the working line by line, each line with its result. "sides" sets what the base game says beside what the Expansion says instead, each with the number of the Rule it is from; use it only when an Expansion is in play and its Rule changes the base game's.
When the answer is "Depends", give one entry in "cases" for each case, and say in "verdict" just "Depends".
"caption": only when the Member asked to be shown something, or what a word means, and nothing is ruled on: name what is shown in a few words. Otherwise "".
Such a request is answered when the Rules describe the thing, though no sentence "settles" it: answerable=true, verdict "", coverage "full". It is not answered when they don't describe it.

"coverage": "full" when the Rules answer all of it, even when the answer is a condition, an exception or "it depends on". "part" when they answer some of it: say what they cover, citing it, and what they don't. "gap" when they say nothing on it. "outside" when it isn't about the rules at all.
If the Rules do not answer the Question (all but "full"): set answerable=false, begin "answer" with "The Rulebook doesn't cover this." and cite the closest Rules. Never invent or guess a rule. Then:
- If the Question is outside the rules (strategy, how long a game takes, packing it away) or only partly covered, put a short helpful suggestion from general knowledge in "suggestion". It is shown under "Not from the Rulebook", so say it may be wrong when unsure.
- If it is a gap in the rules themselves, do NOT state a ruling, not even as a suggestion: "suggestion" is "": the app itself tells the table to agree on one.
"suggestion" is "" when the Rules answer the Question.
"ask_back": almost always "". Only if the reason behind the Question would change the answer and you can't tell it, put one short question here and keep "answer" brief, with verdict "". Never ask back about what the Member holds or has done: put it in "answer" as a condition. Never ask the Member what the game or its Rules say. Never ask back when the Rules don't cover the Question. If the Member is replying to your question back, never ask back again: answer.

"visual": whether a picture would help. "flowchart": steps or an order of play. "scene": pieces laid out on the table. "anatomy": the parts of one component. "grid": a comparison. "none": a yes or no, a single fact, or a picture would add nothing. "brief": one sentence on what it must show. When the Member asks for a picture, a drawing, a chart or a Sketch, "visual" is never "none".`;

/** An exchange an earlier Question had: what was asked, what it was told, and the Rules it was written from. */
export type Earlier = { question: string; answer: Answer; found: number[] };

/** `history` is what the Question follows up on, the oldest first; nothing for a Question of its own. */
export type About = { gameId: number; game: string; expansions: { id: number; name: string }[]; text: string; history?: Earlier[] };

/** How much of an earlier answer the model is shown. */
const EARLIER_CHARS = 400;

const said = ({ answer }: Earlier) =>
  answer.kind === "ask-back" ? `Your question back: ${answer.askBack}` : `Earlier answer: ${headline(answer)}. ${answer.text.slice(0, EARLIER_CHARS)}`;

/** Whether the Member is answering a question the model asked back. */
const replying = (history: Earlier[]) => history.at(-1)?.answer.kind === "ask-back";

function prompt({ game, expansions, text }: About, history: Earlier[], rules: ModelRule[]) {
  const number = (id: number) => rules.findIndex((rule) => rule.id === id) + 1;
  const errata = (rule: ModelRule) => rule.correctedBy.map((note) => `\nCorrected by errata [${number(note.id)}], which wins over the words above.`).join("");
  const general = (rule: ModelRule) =>
    rule.changes.filter((one) => number(one.id)).map((one) => `\nChanges the general Rule [${number(one.id)}] for this faction or character.`).join("");
  const numbered = rules.map((rule, i) => `[${i + 1}] ${rule.book.name}: ${rule.text}${general(rule)}${errata(rule)}`).join("\n\n");
  const inPlay = expansions.length ? ` with ${expansions.map((one) => one.name).join(", ")}` : "";
  const before = history.map((one) => `Earlier Question: ${one.question}\n${said(one)}`).join("\n\n");
  const now = replying(history) ? `The Member's reply: ${text}` : history.length ? `Follow-up Question: ${text}` : `Question: ${text}`;
  return `Game: ${game}${inPlay}\n\nRules:\n${numbered}\n\n${before ? `${before}\n\n` : ""}${now}`;
}

export type Watch = {
  /** The Rules found, before the model is asked; `followed` when it is told what the Question follows. */
  found: (rules: ModelRule[], followed: boolean) => void;
  /** What can be shown of the answer so far. */
  writing: (partial: Unfinished) => void;
};

export type Outcome = { answer: Answer } | { stopped: true } | { failed: true };

type Parts = {
  search: ReturnType<typeof openModelSearch>;
  ollama: ReturnType<typeof openOllama>;
  /** The model writes its Verdict after the explanation: the quality check compares the two (#110). */
  verdictLast?: boolean;
};

export function openAnswers({ search, ollama, verdictLast = false }: Parts) {
  return {
    /** Never rejects: a Question that gets no answer says so. */
    async answer(about: About, signal: AbortSignal, watch: Watch): Promise<Outcome> {
      let shown = false;
      try {
        let history = about.history ?? [];
        const last = history.at(-1);
        let rules: ModelRule[] | undefined;
        const find = (text: string) => search.find(about.gameId, about.expansions.map((one) => one.id), text, signal);
        // A follow-up is searched for along with the Question before it, but only if it is about the same
        // Rules as that answer: a Question on its own is tried first, and a reply to a question back has no Rules of its own.
        // "Draw that" says nothing by itself, so it is never read alone.
        if (last && !replying(history) && !pointsBack(about.text)) {
          rules = await find(about.text);
          if (!rules.some((rule) => last.found.includes(rule.id))) history = [];
        }
        if (history.length) rules = await find(`${last!.question} ${about.text}`);
        rules ??= await find(about.text);
        if (!rules.length) return { failed: true };
        watch.found(rules, history.length > 0);

        let quote: Answer["quote"] | undefined;
        const written = await ollama.chat(
          { messages: [{ role: "system", content: INSTRUCTIONS }, { role: "user", content: prompt(about, history, rules) }], format: shape(rules.length, verdictLast), maxTokens: ANSWER_TOKENS },
          signal,
          (soFar) => {
            const quoted = field(soFar, "quote");
            // Only a quote that is finished can be looked for, and only one found is shown.
            if (quote === undefined && quoted?.closed) quote = findQuote(quoted.text, rules);
            const text = clean(field(soFar, "answer")?.text);
            // Never the Verdict: whether it has earned one comes after the answer.
            if (!quote && !text) return;
            shown = true;
            watch.writing({ quote: quote ?? null, text });
          },
        );
        const answer = checkAnswer(written, rules, { replying: replying(history), expansions: about.expansions.length > 0, shows: shows(about.text) });
        if (answer) return { answer };
      } catch (error) {
        if (!signal.aborted) console.error(error);
      }
      return shown ? { stopped: true } : { failed: true };
    },
  };
}

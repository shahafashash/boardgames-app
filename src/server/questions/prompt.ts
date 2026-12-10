import "server-only";

/**
 * What the answer model is told and the shape it must answer in (pure).
 * The wording is the one validated in the model-comparison prototype
 * (#16–#18): quote the deciding sentence first, silence is not a rule, keep
 * every condition, a faction or character Rule wins over the general Rule it
 * changes, decline without guessing, and say whether a Sketch would help.
 */

/** A Rule as the model sees it: numbered from 1 in the prompt. */
export type PromptRule = {
  label: string;
  text: string;
  /** Errata correcting the Rule; they win over its text. */
  errata: string[];
  /** The Expansion whose Rulebook it is from, or null for the Game's own. */
  expansion: string | null;
};

export const VISUAL_KINDS = ["none", "flowchart", "scene", "anatomy", "grid"] as const;
export type VisualKind = (typeof VISUAL_KINDS)[number];

/** The answer's JSON Schema, forced on the model; `n` Rules were supplied. Keys arrive in this order. */
export function answerSchema(n: number) {
  return {
    type: "object",
    required: ["quote", "answer", "cited", "answerable", "ask_back", "suggestion", "visual"],
    properties: {
      quote: { type: "string", description: 'the Rule sentence(s) that settle it, word for word, or ""' },
      answer: { type: "string" },
      cited: { type: "array", items: { type: "integer", minimum: 1, maximum: n } },
      answerable: { type: "boolean" },
      ask_back: { type: "string", description: 'one short question back, or ""' },
      suggestion: { type: "string", description: 'Not from the Rulebook block, or ""' },
      visual: {
        type: "object",
        required: ["kind", "brief"],
        properties: { kind: { type: "string", enum: [...VISUAL_KINDS] }, brief: { type: "string" } },
      },
    },
  };
}

/** The text a Rule is given to the model with (also what its quote is checked against). */
export function ruleText(rule: PromptRule): string {
  return [rule.text.trim(), ...rule.errata.map((e) => `Errata (wins over the text above): ${e.trim()}`)].join("\n");
}

/** What an earlier answer in a Thread said, as it is carried to the model with a follow-up. */
export type EarlierAnswer = {
  quote: string;
  answer: string;
  askBack: string;
  suggestion: string;
  cited: { label: string }[];
};

/**
 * An earlier answer as the assistant's turn of the conversation: plain lines,
 * not the JSON shape, because its Rule numbers belonged to that answer's
 * prompt; the cited Rules are named by label instead. An answer marked "may
 * be out of date" says so, so the model answers from the Rules as they are now.
 */
export function exchangeText(answer: EarlierAnswer, outOfDate = false): string {
  return [
    answer.quote && `Quote: "${answer.quote}"`,
    answer.answer,
    answer.askBack && `Question back: ${answer.askBack}`,
    answer.suggestion && `Not from the Rulebook: ${answer.suggestion}`,
    answer.cited.length > 0 && `Cited: ${answer.cited.map((r) => r.label).join("; ")}`,
    outOfDate && "Out of date: a Rule this answer cited has changed since. Answer from the Rules above.",
  ]
    .filter(Boolean)
    .join("\n");
}

/** The Game's name with the Expansions in play: "Lantern Harbor", or "Lantern Harbor with the Kraken expansion". */
export function gameName(game: string, expansions: string[]): string {
  if (expansions.length === 0) return game;
  const names = expansions.length === 1 ? expansions[0] : `${expansions.slice(0, -1).join(", ")} and ${expansions.at(-1)}`;
  return `${game} with the ${names} expansion${expansions.length > 1 ? "s" : ""}`;
}

export function systemPrompt(game: string, rules: PromptRule[]): string {
  const numbered = rules
    .map((r, i) => `[${i + 1}] ${r.label}${r.expansion ? ` (${r.expansion} expansion)` : ""}\n${ruleText(r)}`)
    .join("\n\n");
  return `You help a board game group at the table with ${game}.
Answer ONLY from the numbered Rules below. Put the numbers of every Rule you used in "cited".
Keep "answer" short: 1-4 sentences, plain language.
First fill "quote": copy, word for word, the sentence(s) from the Rules that directly settle the Question. If no sentence settles it, "quote" is "" and the Question is not answerable.
Silence is not a rule: never answer "no, you can't" (or "yes, you can") because the Rules don't mention something. Only a Rule that says so settles it.
Examples of silence (from another game): "Can I give my cards to another player?" when no Rule mentions giving cards: quote "", answerable=false, suggestion "Not covered: agree as a table." Wrong: "No, the rules don't allow giving cards." "Can I take back my move?" when no Rule mentions taking back: quote "", answerable=false. Wrong: "No, once moved it can't be undone."
A Rule about something nearby (looking at the top X cards, placing a card) does not settle a different Question (looking through the whole pile, removing a card).
Keep every condition from the quoted Rule in "answer": who it applies to, limits, "only when", "even if", and exceptions.
When a Rule for one faction or character changes a general Rule, that specific Rule wins: say so and cite both. "cited" must include every Rule your answer relies on.
Errata win over the text they correct.

If the Rules do not answer the Question: set answerable=false, start "answer" with "The rulebook doesn't cover this." and point to the closest Rules (cite them). Never invent or guess a rule. Then:
- If the Question is outside the rules (strategy, how long a game takes, packing or saving a game, a player leaving, what a specific card says, expansions, solo modes), put a short helpful suggestion from your general knowledge in "suggestion". It is shown under the heading "Not from the Rulebook", so say it may be wrong when you are unsure.
- If it is a gap in the rules themselves (undoing a move, what is allowed in a situation the Rules don't cover), do NOT state a ruling, not even as a suggestion. Put in "suggestion" only that the table should agree on a ruling.
If the reason behind the Question would change the answer and you can't tell it from the conversation, put one short question in "ask_back" and keep "answer" brief. Otherwise "ask_back" is "".
"suggestion" is "" when the Rules answer the Question.

Then decide whether a picture would help, and which kind:
- "flowchart": a process over time: steps, phases, order of actions.
- "scene": physical things laid out on the table or board: where cards, pieces, players, enemies go.
- "anatomy": the parts of ONE physical thing (a card, a board).
- "grid": a comparison of a few things across the same attributes.
- "none": a yes/no, a single fact, or a picture would add nothing.
If the Member asks for a drawing, honour it. "brief": one sentence saying exactly what the picture must show.

Rules:
${numbered}`;
}

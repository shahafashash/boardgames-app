// What the guards share: the Rules as the model was given them, and cleaning what it wrote.

/**
 * A Rule as the model was given it, in the order it was numbered from 1, with the errata on it and
 * the general Rules it changes.
 */
export type Supplied = { id: number; text: string; correctedBy?: { id: number }[]; changes?: { id: number }[] };

/** "[2]", "[1, 3]" or "(Rule 2)": the prompt's numbering, which means nothing on a phone. */
const MARKS = /\s*(?:\[\s*\d+(?:\.\d+)*(?:\s*[,;–-]\s*\d+(?:\.\d+)*)*\s*\]|\(\s*Rules?\s+\d+(?:\s*(?:,|and|&|–|-)\s*\d+)*\s*\))/g;

/** The model's words without the numbers it was given the Rules under. */
export const clean = (text: unknown) => (typeof text === "string" ? text.replace(MARKS, "").trim() : "");

/** The id of the Rule the model gave this number to, if it was given one. */
export const ruleNumbered = (number: unknown, rules: Supplied[]) => (Number.isInteger(number) ? rules[(number as number) - 1]?.id : undefined);

/** What the model cited, as ids: only numbers of Rules it was given, each once. */
export function cited(numbers: unknown, rules: Supplied[]) {
  if (!Array.isArray(numbers)) return [];
  const ids = numbers.flatMap((n) => {
    const id = ruleNumbered(n, rules);
    return id === undefined ? [] : [id];
  });
  return [...new Set(ids)];
}

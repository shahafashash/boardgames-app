// The flagged answers, laid out like the Question test set, for the Host to add to it. No Rulebook
// text goes in: Rules are named by their citation only.
import { headline, type Question } from "../../shared/chats.ts";

export type Flagged = Question & { game: string };

const cell = (text: string) => text.replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();

/** A Rule as the test set cites it: its clause number, or its page and heading. */
const cite = ({ answer, found }: Flagged) =>
  found
    .filter((rule) => answer!.cites.includes(rule.id))
    .map((rule) => rule.number ?? `p${rule.page} › ${rule.title}`)
    .join(" + ");

/** `questions` are the flagged ones and those they followed, the oldest first. */
export function asTestSet(questions: Flagged[]) {
  const names = new Map(questions.map((one, i) => [one.id, `F${String(i + 1).padStart(2, "0")}`]));
  const games = [...new Set(questions.map((one) => one.game))];
  // What the Host should judge the row by goes in the note: what was said, and by whom it was flagged.
  const row = (one: Flagged) => {
    const inPlay = one.expansions.map((e) => e.name);
    const note = [
      one.flagged ? `Flagged by ${one.flagged.by}.` : "Not flagged: a flagged Question followed it.",
      `Answered "${headline(one.answer!)}: ${one.answer!.text}"`,
      `citing ${cite(one) || "nothing"}${inPlay.length ? ` with ${inPlay.join(", ")}` : ""}.`,
    ].join(" ");
    const thread = one.followed ? `↳ ${names.get(one.follows!)}` : "";
    return `| ${names.get(one.id)} | table | ${thread} | ${cell(one.text)} |  |  |  | ${cell(note)} |`;
  };
  const tables = games.map((game) =>
    [`## ${game}`, "", "| ID | Style | Thread | Question | Expected answer | Cite | Valid | Host Note |", "|---|---|---|---|---|---|---|---|", ...questions.filter((one) => one.game === game).map(row)].join("\n"),
  );
  const intro = questions.length ? "Fill in Expected answer and Cite, then copy the rows into the Question test set." : "No answer is flagged.";
  return ["# Flagged answers", "", intro, "", tables.join("\n\n")].join("\n").trim() + "\n";
}

// The flagged answers, laid out like the Question test set, for the Host to add to it. No Rulebook
// text goes in: Rules are named by their citation only.
import { headline, type Question } from "../../shared/chats.ts";

export type Flagged = Question & { game: string };

const cell = (text: string) => text.replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();

/** A Rule as the test set cites it: its clause number, or its page and heading. */
const cite = ({ answer, found }: Flagged) =>
  cell(
    found
      .filter((rule) => answer!.cites.includes(rule.id))
      .map((rule) => rule.number ?? `p${rule.page} › ${rule.title}`)
      .join(" + "),
  );

/** `questions` are the flagged ones and those they followed, the oldest first. */
export function asTestSet(questions: Flagged[]) {
  const names = new Map(questions.map((one, i) => [one.id, `F${String(i + 1).padStart(2, "0")}`]));
  const games = [...new Set(questions.map((one) => one.game))];
  const row = (one: Flagged) => {
    const answered = `${headline(one.answer!)}: ${one.answer!.text}`;
    const by = one.flagged ? one.flagged.by : "(not flagged: the Question followed)";
    const thread = one.followed ? `↳ ${names.get(one.follows!)}` : "";
    const inPlay = one.expansions.map((e) => e.name).join(", ");
    return `| ${names.get(one.id)} | table | ${thread} | ${cell(one.text)} |  |  | ${cite(one)} | ${cell(answered)} | ${cell(inPlay)} | ${cell(by)} |`;
  };
  const tables = games.map((game) =>
    [`## ${game}`, "", "| ID | Style | Thread | Question | Expected | Cite | Answer cited | Answer given | Expansions | Flagged by |", "|---|---|---|---|---|---|---|---|---|---|", ...questions.filter((one) => one.game === game).map(row)].join("\n"),
  );
  const intro = questions.length ? "Fill in Expected and Cite, then copy the rows into the Question test set." : "No answer is flagged.";
  return ["# Flagged answers", "", intro, "", tables.join("\n\n")].join("\n").trim() + "\n";
}

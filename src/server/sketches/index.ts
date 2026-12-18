// Sketches: a second call to the model, after the answer is saved, that fills the shape of the
// picture its answer asked for. It waits behind Questions, and gives way to one that arrives.
import type { DatabaseSync } from "node:sqlite";
import type { Answer, FoundRule } from "../../shared/chats.ts";
import type { Drawing, Sketch } from "../../shared/sketches.ts";
import type { Migration } from "../db.ts";
import type { openOllama } from "../model/index.ts";
import type { openModelQueue } from "../queue/index.ts";
import type { openRulebooks } from "../rulebooks/index.ts";
import { checkDrawing, SHAPES, wanted, type Drawn } from "./kinds.ts";

export const sketchesMigrations: Migration[] = [
  {
    id: "sketches-1",
    // A Sketch goes with its Question.
    sql: `
      CREATE TABLE sketches (
        question_id INTEGER PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,
        state TEXT NOT NULL, drawing TEXT, seconds REAL
      );
    `,
  },
];

/** The most the model may write for one Sketch. */
const SKETCH_TOKENS = 900;

export const sketchInstructions = (game: string, kind: Drawn, rules: string) =>
  `You draw a Sketch for a board game group's chat: a picture that goes under an answer about ${game}.
${SHAPES[kind].guide}
Be faithful to the Rules below; never add things they don't say.

Rules:
${rules}`;

type Parts = {
  queue: ReturnType<typeof openModelQueue>;
  ollama: Pick<ReturnType<typeof openOllama>, "chat">;
  rulebooks: Pick<ReturnType<typeof openRulebooks>, "rule">;
  /** Something a phone may be showing is different. */
  changed: () => void;
};

export type Answered = { questionId: number; game: string; text: string; answer: Answer; found: FoundRule[] };

export function openSketches(db: DatabaseSync, now: () => Date, { queue, ollama, rulebooks, changed }: Parts) {
  // A Sketch the last run didn't finish will not be drawn now.
  db.prepare("UPDATE sketches SET state = 'failed' WHERE state IN ('queued', 'drawing')").run();

  const set = (id: number, state: Sketch["state"], drawing: Drawing | null = null, seconds: number | null = null) => {
    db.prepare("UPDATE sketches SET state = ?, drawing = ?, seconds = ? WHERE question_id = ?").run(state, drawing && JSON.stringify(drawing), seconds, id);
    changed();
  };

  /** The words of the Rules the answer cites, and no others: a Sketch shows only what they say. */
  const citedRules = ({ answer, found }: Answered) =>
    answer.cites
      .flatMap((id) => {
        const one = rulebooks.rule(id);
        if (!one) return [];
        const { number, title, text, subs } = one.rule;
        const errata = found.find((rule) => rule.id === id)?.correctedBy.map((note) => `Corrected by errata, which wins over the words above: ${note.text}`) ?? [];
        return [[`${one.book.name}: ${number ?? ""} ${title}`.replace(/\s+/g, " "), text, ...subs.map((sub) => `${sub.mark} ${sub.text}`), ...errata].filter(Boolean).join("\n")];
      })
      .join("\n\n");

  function draw(about: Answered, kind: Drawn, mayGiveWay: boolean) {
    const id = about.questionId;
    queue.add(
      async (signal) => {
        const rules = citedRules(about);
        // The Rules are gone with their Rulebook: there is nothing to draw from.
        if (!rules) return set(id, "failed");
        const giveWay = new AbortController();
        // Once only, so that a busy evening can't keep it from ever being drawn.
        const stopWatching = mayGiveWay ? queue.watch(() => queue.has("question") && giveWay.abort()) : undefined;
        const started = now().getTime();
        const seconds = () => Math.round((now().getTime() - started) / 1000);
        set(id, "drawing");
        try {
          const written = await ollama.chat(
            {
              messages: [
                { role: "system", content: sketchInstructions(about.game, kind, rules) },
                { role: "user", content: `Question: ${about.text}\nWhat to draw: ${about.answer.sketch.brief || about.text}` },
              ],
              format: SHAPES[kind].format,
              maxTokens: SKETCH_TOKENS,
            },
            AbortSignal.any([signal, giveWay.signal]),
            () => {},
          );
          const drawing = checkDrawing(kind, written);
          set(id, drawing ? "ready" : "failed", drawing, seconds());
        } catch (error) {
          // The app is closing: the database goes with it, and the next start tidies up.
          if (signal.aborted) return;
          if (giveWay.signal.aborted) {
            set(id, "queued");
            return draw(about, kind, false);
          }
          console.error(error);
          set(id, "failed", null, seconds());
        } finally {
          stopWatching?.();
        }
      },
      { kind: "sketch" },
    );
  }

  return {
    /** Puts a Sketch in line under a saved answer, if it is one that wants a picture. */
    answered(about: Answered) {
      const kind = wanted(about.text, about.answer);
      if (!kind) return;
      db.prepare("INSERT INTO sketches (question_id, state) VALUES (?, 'queued')").run(about.questionId);
      changed();
      draw(about, kind, true);
    },

    /** A Question's Sketch, or null when its answer has none. */
    of(questionId: number): Sketch | null {
      const row = db.prepare("SELECT state, drawing FROM sketches WHERE question_id = ?").get(questionId) as { state: Sketch["state"]; drawing: string | null } | undefined;
      return row ? { state: row.state, drawing: row.drawing === null ? null : (JSON.parse(row.drawing) as Drawing) } : null;
    },
  };
}

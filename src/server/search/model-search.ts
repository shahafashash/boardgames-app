// The model's search: which Rules a Question is answered from. Keyword and embedding search give about
// twenty candidates, Rules linked to them join, and the reranker picks. Only the Game's own Rules.
import type { FoundRule } from "../../shared/chats.ts";
import { sought } from "../../shared/words.ts";
import type { openRulebooks } from "../rulebooks/index.ts";
import { passage } from "./index.ts";
import { rank } from "./keyword.ts";
import { namedChapters, referrers } from "./links.ts";
import { dot, type openVectors } from "./vectors.ts";

/** The numbers of the search, to be tuned by the quality check (#110). */
export const LIMITS = {
  /** How far down each of the two searches counts. */
  depth: 50,
  /** Reciprocal rank fusion's usual constant. */
  fusion: 60,
  candidates: 20,
  /** The most linked Rules the reranker is also asked about. */
  extra: 30,
  /** How many of a named chapter's Rules join. */
  chapter: 8,
  /** The Rules the reranker picks. */
  best: 6,
  /** Further places for linked Rules it scores at least `linkedScore`. */
  linked: 2,
  linkedScore: 0.5,
};
export type Limits = typeof LIMITS;

const INSTRUCT = "Instruct: Given a question asked while playing a board game, retrieve the rulebook passages that answer it\nQuery: ";
/** As much of one Rule as the model is given: eight of them must fit its context. */
const TEXT_MAX = 2400;

/** A Rule as the model is given it. */
export type ModelRule = FoundRule & {
  /** Its number, title, headings and words. */
  text: string;
};

type Rulebooks = ReturnType<typeof openRulebooks>;
type Parts = {
  rulebooks: Rulebooks;
  vectors: ReturnType<typeof openVectors>;
  rerank: (query: string, docs: string[]) => Promise<number[]>;
  limits?: Partial<Limits>;
};

/** Places in a list, best score first. */
const order = (scores: number[]) => scores.map((_, at) => at).sort((a, b) => scores[b]! - scores[a]!);

export function openModelSearch({ rulebooks, vectors, rerank, limits }: Parts) {
  const at = { ...LIMITS, ...limits };

  /** Every Rule of a Game's readable documents, as it is searched. */
  const rulesOf = (gameId: number) =>
    rulebooks.searchable(gameId).flatMap((book) =>
      book.rules.map((rule) => {
        const label = [...rule.path.map((h) => h.title), [rule.number, rule.title].filter(Boolean).join(" ")].join(" › ");
        const body = [rule.text, ...rule.subs.map((sub) => `${sub.mark} ${sub.text}`)].filter(Boolean).join("\n");
        return { ...rule, book: { id: book.id, name: book.name }, words: passage(rule), doc: `${label}\n${body}` };
      }),
    );
  type One = ReturnType<typeof rulesOf>[number];

  const vectorsOf = (all: One[], signal: AbortSignal) => vectors.of(all.map(({ id, doc }) => ({ id, text: doc })), signal);

  /** The reranker's scores; without it, the order the two searches gave. */
  async function scores(question: string, pool: One[]) {
    try {
      return await rerank(question, pool.map((rule) => rule.doc));
    } catch (error) {
      console.error(error);
      return pool.map((_, i) => 1 / (i + 2));
    }
  }

  return {
    /** Embeds every Rule not yet embedded, ahead of the first Question. */
    async prepare(signal: AbortSignal) {
      for (const gameId of rulebooks.gamesWithOne()) await vectorsOf(rulesOf(gameId), signal);
    },

    /** The Rules to answer from, best first; none when the Game has nothing readable. */
    async find(gameId: number, question: string, signal: AbortSignal): Promise<ModelRule[]> {
      const all = rulesOf(gameId);
      if (!all.length) return [];
      const made = await vectorsOf(all, signal);
      const asked = await vectors.query(INSTRUCT + question, signal);

      const keyword = rank(all.map((rule) => rule.words), sought(`${question} `)).sort((a, b) => b.score - a.score);
      const meaning = order(made.map((vector) => dot(asked, vector)));
      const fused = all.map(() => 0);
      for (const list of [keyword.map((one) => one.at), meaning]) {
        list.slice(0, at.depth).forEach((i, place) => (fused[i]! += 1 / (at.fusion + place)));
      }
      const ranked = order(fused).map((i) => all[i]!);
      const candidates = ranked.slice(0, at.candidates);

      const byId = new Map(all.map((rule) => [rule.id, rule]));
      const books = [...new Set(all.map((rule) => rule.book.id))].map((id) => all.filter((rule) => rule.book.id === id));
      const links = new Map(books.flatMap((rules) => [...referrers(rules.map((r) => ({ ...r, text: r.doc })))]));
      const linked = new Set(candidates.flatMap((rule) => links.get(rule.id) ?? []));
      for (const rules of books) {
        for (const chapter of namedChapters(rules, question)) {
          const inIt = new Set(chapter);
          for (const rule of ranked.filter((one) => inIt.has(one.id)).slice(0, at.chapter)) linked.add(rule.id);
        }
      }
      const extra = [...linked].filter((id) => !candidates.some((rule) => rule.id === id)).slice(0, at.extra);
      const pool = [...candidates, ...extra.map((id) => byId.get(id)!)];

      const scored = await scores(question, pool);
      const best = order(scored);
      const more = best.slice(at.best).filter((i) => linked.has(pool[i]!.id) && scored[i]! >= at.linkedScore);
      return [...best.slice(0, at.best), ...more.slice(0, at.linked)].map((i) => {
        const { id, number, title, book, page, doc } = pool[i]!;
        // It was there a moment ago; a document being replaced takes its Rules with it.
        const areas = rulebooks.rule(id)?.rule.areas ?? [];
        return { id, number, title, book, page, areas, text: doc.slice(0, TEXT_MAX) };
      });
    },
  };
}

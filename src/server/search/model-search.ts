// The model's search: which Rules a Question is answered from. Keyword and embedding search give about
// twenty candidates, Rules linked to them join, and the reranker picks. Only the Game's own Rules
// and those of the Expansions in play.
import type { FoundRule } from "../../shared/chats.ts";
import { sought } from "../../shared/words.ts";
import type { openRulebooks } from "../rulebooks/index.ts";
import { passage } from "./index.ts";
import { rank } from "./keyword.ts";
import { alongWith, namedChapters } from "./links.ts";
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
  /** The Rules the reranker picks. The quality check found the answering Rule seventh twice with six (#110). */
  best: 8,
  /** How many of the two searches' very best also go in when the reranker ranks them lower. */
  fused: 3,
  /** Further places for linked Rules it scores at least `linkedScore`. */
  linked: 2,
  linkedScore: 0.5,
  /** The most characters of picked Rules the model is given: more would push its instructions out of context. */
  room: 18_000,
  /** The most general Rules added because a picked Rule changes them. */
  general: 2,
};
export type Limits = typeof LIMITS;

const INSTRUCT = "Instruct: Given a question asked while playing a board game, retrieve the rulebook passages that answer it\nQuery: ";
/** As much of one Rule as the model is given: eight of them must fit its context. */
const TEXT_MAX = 2400;

/** A Rule as the model is given it. */
export type ModelRule = FoundRule & {
  /** Its number, title, headings and words. */
  text: string;
  /** The general Rules it changes, for a faction or character. */
  changes: { id: number }[];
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

  /** Every Rule of a Game's readable documents, as it is searched; of the Expansions in play only, when named. */
  const rulesOf = (gameId: number, inPlay?: number[]) =>
    rulebooks.searchable(gameId, inPlay).flatMap((book) =>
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
    async find(gameId: number, inPlay: number[], question: string, signal: AbortSignal): Promise<ModelRule[]> {
      const all = rulesOf(gameId, inPlay);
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
      const links = rulebooks.links(gameId, inPlay);
      const along = alongWith(links);
      const linked = new Set(candidates.flatMap((rule) => along.get(rule.id) ?? []));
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
      let used = 0;
      // The best always goes in.
      const picked = [...best.slice(0, at.best), ...more.slice(0, at.linked)]
        .map((i) => pool[i]!)
        .concat(candidates.slice(0, at.fused))
        .filter((rule, i, all) => all.indexOf(rule) === i)
        .filter((rule, i) => (used += Math.min(rule.doc.length, TEXT_MAX)) <= at.room);
      const corrections = (rule: One) => links.get(rule.id)?.correctedBy ?? [];
      const changes = (rule: One) => links.get(rule.id)?.changes ?? [];
      // An exception is read with the general Rule it changes, and errata wins: whatever corrects a
      // Rule comes right after it.
      const general = picked.flatMap((rule) => changes(rule).map((one) => byId.get(one.id)!)).filter((rule) => !picked.includes(rule));
      const relied = [...picked, ...[...new Set(general)].slice(0, at.general)];
      const chosen = new Set(relied.flatMap((rule) => [rule, ...corrections(rule).map((note) => byId.get(note.id)!)]));
      return [...chosen].map((rule) => {
        const { id, number, title, book, page, doc } = rule;
        // It was there a moment ago; a document being replaced takes its Rules with it.
        const areas = rulebooks.rule(id)?.rule.areas ?? [];
        const correctedBy = corrections(rule).map((note) => ({ id: note.id, book: note.book, text: note.text }));
        return { id, number, title, book, page, areas, correctedBy, changes: changes(rule).map(({ id }) => ({ id })), text: doc.slice(0, TEXT_MAX) };
      });
    },
  };
}

import "server-only";
import { ApiError } from "./http";
import { requireGame } from "./library";
import { acceptedRules, type RuleView } from "./rulebooks";
import { runtime } from "./runtime";
import { dot, questionEmbedding, ruleEmbeddings, searchedText } from "./search/embeddings";
import { isException } from "./rulebook/links";
import { bm25, keywords } from "./search/keywords";
import { rerank } from "./search/models";
import { DEFAULT_SEARCH, type SearchSettings } from "./search/settings";

/**
 * Rule search: the Rules of a Game and its Expansions in play that best answer
 * a Question. Keyword (BM25) and embedding rankings are fused into about 20
 * candidates, the reranker scores them, and the top 6 are taken, plus up to 2
 * linked or exception Rules that scored well (6–8 Rules). Questions (#30) send
 * these Rules to the model.
 */

/** A Game and the Expansions in play with it. */
export type SearchScope = { game: number; expansions: number[] };

export type FoundRule = RuleView & {
  /** The reranker's score, 0–1. */
  score: number;
  /** Whose Rulebook it is from: the Game's or an Expansion's. */
  from: { gameId: number | null; expansionId: number | null; name: string };
};

export type SearchOptions = {
  /** The previous Question of a Thread: a follow-up is searched together with it. */
  previous?: string;
  /** Override some of the search's numbers (see search/settings.ts). */
  settings?: Partial<SearchSettings>;
};

type Entry = { rule: RuleView; from: FoundRule["from"]; text: string };

/** The Rules to answer `question` from (6–8 of them, fewer only if the Rulebooks hold fewer), best first. */
export async function searchRules(scope: SearchScope, asked: string, options: SearchOptions = {}): Promise<FoundRule[]> {
  const rt = runtime();
  const settings = { ...DEFAULT_SEARCH, ...rt.search, ...options.settings };
  // A follow-up is searched together with the Question before it.
  const question = [options.previous, asked].filter((q) => q && q.trim()).join(" ").trim();
  if (!question) throw new ApiError(400, "Type what to search for");
  const pool = rulesInScope(scope);
  if (pool.length === 0) return [];

  const keywordScores = bm25(pool.map((e) => keywords(e.text)), keywords(question), settings.bm25);
  const vectors = await ruleEmbeddings(rt, pool.map((e) => ({ id: e.rule.id, text: e.text })), settings);
  const questionVector = await questionEmbedding(rt, question, settings);
  const embeddingScores = vectors.map((v) => dot(v, questionVector));

  const fused = new Array<number>(pool.length).fill(0);
  for (const scores of [keywordScores.map((s) => (s > 0 ? s : -Infinity)), embeddingScores]) {
    rankOf(scores)
      .slice(0, settings.fusionDepth)
      .forEach((i, rank) => (fused[i] += 1 / (settings.fusionK + rank)));
  }
  const ranked = rankOf(fused).filter((i) => fused[i] > 0);
  const candidates = ranked.slice(0, settings.candidates);

  // Extras join the pool: clauses citing a candidate, exceptions both ways (faction
  // Rules changing a candidate, and the general Rules a candidate faction Rule
  // changes, so an answer can cite both), and when the Question names a faction,
  // that faction's Rules.
  const index = new Map(pool.map((e, i) => [e.rule.id, i]));
  const linked = ({ links }: RuleView) => [...links.referencedBy, ...links.changedBy, ...links.changes];
  const extras = candidates.flatMap((i) => linked(pool[i].rule).flatMap((id) => index.get(id) ?? []));
  for (const chapter of factionsNamed(pool, question)) {
    const inChapter = (i: number) => pool[i].from === chapter.from && pool[i].rule.path[0] === chapter.title;
    extras.push(...pool.flatMap((e, i) => (inChapter(i) && isExceptionRule(e.rule) ? [i] : [])));
    extras.push(...ranked.filter(inChapter).slice(0, settings.factionMatches));
  }
  const reranking = [...new Set([...candidates, ...extras])];

  const scores = await rerank(rt, question, reranking.map((i) => pool[i].text.slice(0, settings.rerankChars)));
  const order = rankOf(scores);
  const top = order.slice(0, settings.topK);
  // Up to `extraSlots` more for linked or exception Rules the reranker scored well but cut.
  const more = order
    .slice(settings.topK)
    .filter((k) => (k >= candidates.length || isExceptionRule(pool[reranking[k]].rule)) && scores[k] >= settings.extraMin)
    .slice(0, settings.extraSlots);
  return [...top, ...more].map((k) => ({ ...pool[reranking[k]].rule, from: pool[reranking[k]].from, score: scores[k] }));
}

/** A faction or character Rule: it changes a general Rule, or sits under a "Faction Rules…" heading. */
function isExceptionRule(rule: RuleView): boolean {
  return rule.links.changes.length > 0 || isException({ clause: rule.clause ?? undefined, path: rule.path });
}

/**
 * The factions the Question names: chapters holding faction Rules ("5 Badgers"
 * over "5.2 Faction Rules and Abilities"), named by a word of their title.
 */
function factionsNamed(pool: Entry[], question: string): { from: Entry["from"]; title: string }[] {
  const words = new Set(keywords(question));
  const chapters = new Map<string, { from: Entry["from"]; title: string }>();
  for (const { rule, from } of pool) {
    if (rule.clause && isExceptionRule(rule)) chapters.set(`${from.gameId}/${from.expansionId}/${rule.path[0]}`, { from, title: rule.path[0] });
  }
  return [...chapters.values()].filter((c) => keywords(c.title).some((w) => !/^\d+$/.test(w) && words.has(w)));
}

/** Indexes of `scores` from best to worst (ties keep reading order); -Infinity is left out. */
function rankOf(scores: number[]): number[] {
  return scores
    .map((s, i) => [s, i] as const)
    .filter(([s]) => s !== -Infinity)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .map(([, i]) => i);
}

/**
 * The Game and its Expansions in play, checked: 404 for no such Game, 400 for
 * another Game's Expansion. With `accepted`, also 404/409 while the Game has no
 * accepted Rulebook (rule search and Questions need one).
 */
export function checkScope(scope: SearchScope, { accepted = false } = {}) {
  const game = requireGame(scope.game);
  const inPlay = game.expansions.filter((e) => scope.expansions.includes(e.id));
  if (inPlay.length !== new Set(scope.expansions).size) {
    throw new ApiError(400, `Only ${game.name}'s own Expansions can be in play with it`);
  }
  if (accepted) acceptedRules({ game: game.id });
  return { game, inPlay };
}

/** The searchable Rules of the Game and of each Expansion in play with an accepted Rulebook. */
function rulesInScope(scope: SearchScope): Entry[] {
  const { game, inPlay } = checkScope(scope);
  // Errata linked to the Rule they correct come along with it (in `errata`), not as Rules of their own.
  const entries = (rules: RuleView[], from: Entry["from"]) =>
    rules.filter((rule) => !rule.corrects).map((rule) => ({ rule, from, text: searchedText(rule) }));
  return [
    ...entries(acceptedRules({ game: game.id }), { gameId: game.id, expansionId: null, name: game.name }),
    ...inPlay.flatMap((e) => {
      const rules = expansionRules(e.id);
      return rules ? entries(rules, { gameId: null, expansionId: e.id, name: e.name }) : [];
    }),
  ];
}

/** An Expansion's Rules, or null while it has no accepted Rulebook (it is left out of the search). */
function expansionRules(expansion: number): RuleView[] | null {
  try {
    return acceptedRules({ expansion });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 409)) return null;
    throw error;
  }
}


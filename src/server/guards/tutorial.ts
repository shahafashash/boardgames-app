// The guards on a Tutorial: what the app owns and the model doesn't. Every Rule under Setup is in
// the setup lesson, the plan covers setting up a fight and what follows it, a check's answer is
// matched as text, citations outside a lesson's Rules are dropped and the round's loops come from
// the order of the turn lessons, not from the model.
import { LESSON_KINDS, type Check, type Lesson, type LessonKind, type Round, type RoundStep } from "../../shared/tutorials.ts";
import { cited, clean, ruleNumbered, type Supplied } from "./support.ts";

/** A Rule as far as planning needs: `path` is the titles of the headings it sits under, outermost first. */
export type Teachable = Supplied & { documentId: number; title: string; path: string[]; page: number };

export type Planned = { title: string; teaches: string; kind: LessonKind; rules: number[] };
export type Plan = { goal: string; lessons: Planned[] };
export type LessonText = Pick<Lesson, "steps" | "tryIt" | "check" | "notCovered">;

export const LESSONS = { min: 5, max: 8 };
export const STEPS = { min: 2, max: 8 };
/** The most Rules the model's own choice may give a lesson. */
export const LESSON_RULES = 14;
const ROUND_BOXES = { min: 2, perPhase: 8 };
const LABEL_MAX = 60;
const CHOICES = 3;

/** This many blank characters in a row are no longer spacing. */
const BLANK_RUN = 40;

/** Whether the model has run away into blank, which it sometimes never leaves. */
export const blankRun = (written: string) => written.length > BLANK_RUN && !written.slice(-BLANK_RUN).trim();

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const fields = (value: unknown) => Object(value) as Record<string, unknown>;

/**
 * The JSON the model wrote, closed where it was cut off: an open string, list or object is ended,
 * and a last piece too broken to keep is dropped. Null when nothing can be read.
 */
export function closeJson(written: string): Record<string, unknown> | null {
  let text = written.trim();
  while (text) {
    const open: string[] = [];
    let quoted = false;
    let comma = 0;
    for (let at = 0; at < text.length; at++) {
      const char = text[at]!;
      if (quoted) {
        if (char === "\\") at++;
        else if (char === '"') quoted = false;
      } else if (char === '"') quoted = true;
      else if (char === "{") open.push("}");
      else if (char === "[") open.push("]");
      else if (char === "}" || char === "]") open.pop();
      else if (char === ",") comma = at;
    }
    try {
      const read: unknown = JSON.parse(text + (quoted ? '"' : "") + [...open].reverse().join(""));
      return typeof read === "object" && read !== null ? (read as Record<string, unknown>) : null;
    } catch {
      text = text.slice(0, comma);
    }
  }
  return null;
}

const SETUP = /^(game )?set[- ]?up$|^setting up( the game)?$/i;
const PLAY = "(combat|encounter|fight|battle|round|skirmish)";
/** What a plan must teach beside the setup, where the Game has it. */
const NEEDED = [
  { kind: "setup", at: "before-turns", heading: new RegExp(`\\b${PLAY}[- ]set[- ]?up\\b|\\b(set(ting)?[- ]?up|preparing) (a |an |the |each |for )*${PLAY}\\b`, "i") },
  { kind: "concept", at: "after-turns", heading: new RegExp(`\\bend of (a |an |the |each )?(combat|encounter|fight|battle)\\b|\\bafter (a |an |the |each )?${PLAY}\\b`, "i") },
  { kind: "concept", at: "after-turns", heading: new RegExp(`^(${PLAY} )?rewards?$`, "i") },
] as const;

/** The headings a Rule sits under, and its own title. */
const headings = (rule: Teachable) => [...rule.path, rule.title].map((title) => title.trim());

/** Whether a Rule is under a Setup heading, or is one. */
export const underSetup = (rule: Teachable) => headings(rule).some((title) => SETUP.test(title));

/** A heading and the Rules under it, in book order. */
type Part<T> = { title: string; rules: T[] };

/**
 * For each thing that must be taught that this Game has: every part of the Rulebook about it, and
 * the one that says most.
 */
export function needed<T extends Teachable>(rules: T[]) {
  return NEEDED.flatMap(({ kind, at, heading }) => {
    const parts = new Map<string, Part<T>>();
    for (const rule of rules) {
      if (underSetup(rule)) continue;
      const names = headings(rule);
      const depth = names.findIndex((title) => heading.test(title));
      if (depth < 0) continue;
      const key = JSON.stringify([rule.documentId, names.slice(0, depth + 1)]);
      const part = parts.get(key) ?? { title: names[depth]!, rules: [] };
      part.rules.push(rule);
      parts.set(key, part);
    }
    const [first, ...rest] = parts.values();
    if (!first) return [];
    const weight = (part: Part<T>) => part.rules.reduce((sum, rule) => sum + rule.text.length, 0);
    const main = rest.reduce((best, part) => (weight(part) > weight(best) ? part : best), first);
    return [{ kind, at, found: [first, ...rest].flatMap((part) => part.rules), main }];
  });
}

const unique = <T>(items: T[]) => [...new Set(items)];
const lastIndex = (lessons: Planned[], kind: LessonKind) => lessons.map((lesson) => lesson.kind).lastIndexOf(kind);

/** The model's plan with every Setup Rule in its setup lesson. */
function withSetup(lessons: Planned[], rules: Teachable[]) {
  const setup = rules.filter(underSetup).map((rule) => rule.id);
  if (!setup.length) return lessons;
  const held = (lesson: Planned) => lesson.rules.filter((id) => setup.includes(id)).length;
  const setups = lessons.filter((lesson) => lesson.kind === "setup");
  let home = setups.reduce<Planned | undefined>((best, lesson) => (!best || held(lesson) > held(best) ? lesson : best), undefined);
  if (!home) {
    // A full plan gives up its last lesson about something else to make room.
    if (lessons.length >= LESSONS.max) {
      const spare = lastIndex(lessons, "concept");
      lessons.splice(spare < 0 ? lessons.length - 1 : spare, 1);
    }
    home = { title: "Setting up", teaches: "Set the game up.", kind: "setup", rules: [] };
    const at = lessons.findIndex((lesson) => lesson.kind !== "overview");
    lessons.splice(at < 0 ? lessons.length : at, 0, home);
  }
  for (const lesson of lessons) if (lesson !== home) lesson.rules = lesson.rules.filter((id) => !setup.includes(id));
  home.rules = unique([...setup, ...home.rules]).slice(0, Math.max(setup.length, LESSON_RULES));
  return lessons.filter((lesson) => lesson.rules.length);
}

/** Adds what the plan left out: a lesson of its own while there is room, else to the nearest one. */
function withNeeded(lessons: Planned[], rules: Teachable[]) {
  const taught = new Set(lessons.flatMap((lesson) => lesson.rules));
  for (const { kind, at, found, main } of needed(rules)) {
    const adds = main.rules.slice(0, LESSON_RULES).map((rule) => rule.id);
    const already = found.filter((rule) => taught.has(rule.id));
    if (already.length) {
      // Only the part's opening Rule, which is often no more than its heading: the rest goes with it.
      const home = already.length === 1 && already[0] === main.rules[0] && lessons.find((lesson) => lesson.rules.includes(adds[0]!));
      if (home) home.rules = unique([...home.rules, ...adds]);
      adds.forEach((id) => taught.add(id));
      continue;
    }
    adds.forEach((id) => taught.add(id));
    const firstTurn = lessons.findIndex((lesson) => lesson.kind === "turn");
    const lastTurn = lastIndex(lessons, "turn");
    const place = at === "before-turns" ? Math.max(firstTurn, 0) : lastTurn < 0 ? lessons.length : lastTurn + 1;
    if (lessons.length < LESSONS.max) lessons.splice(place, 0, { title: main.title, teaches: `Know what the Rulebook says about ${main.title}.`, kind, rules: adds });
    else {
      const home = lessons[at === "before-turns" ? place : Math.max(lastTurn, 0)]!;
      home.rules = unique([...home.rules, ...adds]);
    }
  }
  return lessons;
}

/**
 * A turn lesson also takes what else is under the headings it teaches from: the model picks some of
 * a turn's steps and leaves the rest.
 */
function withWholeTurns(lessons: Planned[], rules: Teachable[]) {
  const heading = ({ documentId, path }: Teachable) => (path.length ? JSON.stringify([documentId, path]) : null);
  const taught = new Set(lessons.flatMap((lesson) => lesson.rules));
  for (const lesson of lessons.filter((one) => one.kind === "turn")) {
    const headings = new Set(rules.filter((rule) => lesson.rules.includes(rule.id)).map(heading));
    const missed = rules
      .filter((rule) => !taught.has(rule.id) && heading(rule) !== null && headings.has(heading(rule)))
      .map((rule) => rule.id)
      .slice(0, Math.max(LESSON_RULES - lesson.rules.length, 0));
    missed.forEach((id) => taught.add(id));
    const held = new Set([...lesson.rules, ...missed]);
    lesson.rules = rules.filter((rule) => held.has(rule.id)).map((rule) => rule.id);
  }
  return lessons;
}

/**
 * The plan to write lessons from. The model numbered the Rules from 1, in the order of `rules`.
 * Null when it isn't a plan: too few lessons with Rules, or none about a turn.
 */
export function checkPlan(written: string, rules: Teachable[]): Plan | null {
  const said = fields(closeJson(written));
  const lessons = list(said.lessons)
    .map(fields)
    .map((lesson) => ({
      title: clean(lesson.title),
      teaches: clean(lesson.teaches),
      kind: LESSON_KINDS.find((kind) => kind === lesson.kind) ?? ("concept" as const),
      rules: cited(lesson.rules, rules).slice(0, LESSON_RULES),
    }))
    .filter((lesson) => lesson.title && lesson.rules.length)
    .slice(0, LESSONS.max);
  if (lessons.length < LESSONS.min || !lessons.some((lesson) => lesson.kind === "turn")) return null;
  return { goal: clean(said.goal), lessons: withWholeTurns(withNeeded(withSetup(lessons, rules), rules), rules) };
}

/** A choice or answer as compared: case, punctuation, spacing and a leading "B)" don't count. */
const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/^\s*[a-c][).:]\s+/, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** The choice the answer names, matched as text, never as a position. Null unless it is just one. */
function checkQuestion(value: unknown, rules: Supplied[]): Check | null {
  const said = fields(value);
  const question = clean(said.question);
  const choices = list(said.choices).map(clean).filter(Boolean);
  if (!question || choices.length !== CHOICES || unique(choices.map(plain)).length !== CHOICES) return null;
  const answer = choices.find((choice) => plain(choice) === plain(clean(said.answer)));
  return answer === undefined ? null : { question, choices, answer, why: clean(said.why), cites: cited(said.cites, rules) };
}

/** A lesson as written from the Rules numbered from 1 in `rules`. Null without enough steps. */
export function checkLesson(written: string, rules: Supplied[]): LessonText | null {
  const said = fields(closeJson(written));
  const steps = list(said.steps)
    .map(fields)
    // A citation of a Rule it wasn't given is dropped.
    .map((step) => ({ say: clean(step.say), cites: cited(step.cites, rules) }))
    .filter((step) => step.say)
    .slice(0, STEPS.max);
  if (steps.length < STEPS.min) return null;
  return { steps, tryIt: clean(said.try_it), check: checkQuestion(said.check, rules), notCovered: clean(said.not_covered) };
}

const short = (value: unknown) => {
  const text = clean(value);
  return text.length > LABEL_MAX ? `${text.slice(0, LABEL_MAX - 1).trimEnd()}…` : text;
};

/**
 * The round Sketch: the model's boxes, each put under the turn lesson its Rule belongs to, those
 * lessons in order. A box citing none of them is left out. Null when too little is left to draw.
 */
export function checkRound(written: string, rules: Teachable[], lessons: Planned[]): Round | null {
  const said = fields(closeJson(written));
  // Asked for in one list for each turn lesson; a box goes where its Rule is, whichever it was in.
  const boxes: RoundStep[] = Object.values(said)
    .flatMap(list)
    .map(fields)
    .flatMap((box) => {
      const rule = rules.find((one) => one.id === ruleNumbered(box.rule, rules));
      const label = short(box.label);
      return rule && label ? [{ label, rule: rule.id, page: rule.page }] : [];
    });
  const phases = lessons
    .filter((lesson) => lesson.kind === "turn")
    .map((lesson) => ({ name: lesson.title, steps: boxes.filter((box) => lesson.rules.includes(box.rule)).slice(0, ROUND_BOXES.perPhase) }))
    .filter((phase) => phase.steps.length);
  if (phases.flatMap((phase) => phase.steps).length < ROUND_BOXES.min) return null;
  // It goes round: back to the first of the turn lessons, whatever the model drew.
  return { title: short(said.title), phases, repeats: phases[0]!.name, endsWhen: short(said.ends_when) };
}

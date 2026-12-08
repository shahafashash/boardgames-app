// PROTOTYPE, throwaway. Two calls to the local model (Ollama):
//   1. answer(): answers the Question from the Rules AND decides, from the whole
//      conversation, whether a visual helps and which kind (flowchart / scene /
//      anatomy / grid / none), with a one-line brief.
//   2. drawSketch(): given that kind + brief + the cited Rules, fills a kind-specific
//      schema of *game objects* (cards, piles, mats, tokens, rows...). The app lays out.
import rules from './rules.local.json'

export type Rule = { id: string; heading: string; page: number; text: string }
export const RULES = rules as Rule[]
export type Kind = 'none' | 'flowchart' | 'scene' | 'anatomy' | 'grid'
export type Turn = { question: string; answer?: string }

const COLORS = ['grey', 'blue', 'light-blue', 'green', 'light-green', 'red', 'light-red', 'orange', 'yellow', 'violet', 'light-violet']

const rulesBlock = (ids?: string[]) =>
  RULES.filter((r) => !ids || ids.includes(r.id))
    .map((r) => `[${r.id}] ${r.heading} (p.${r.page})\n${r.text}`)
    .join('\n\n')

// ---------- call 1: answer + visual intent ----------

const answerSchema = {
  type: 'object',
  required: ['answer', 'cited', 'answerable', 'visual'],
  properties: {
    answer: { type: 'string' },
    cited: { type: 'array', items: { type: 'string', enum: RULES.map((r) => r.id) } },
    answerable: { type: 'boolean' },
    visual: {
      type: 'object',
      required: ['kind', 'brief', 'why'],
      properties: {
        kind: { type: 'string', enum: ['none', 'flowchart', 'scene', 'anatomy', 'grid'] },
        brief: { type: 'string' },
        why: { type: 'string' },
      },
    },
  },
}

const ANSWER_SYSTEM = `You help a board game group at the table with Slay the Spire: The Board Game.
Answer ONLY from the numbered Rules below. Put the ids of every Rule you used in "cited".
If the Rules do not cover the Question, set answerable=false and say "The rulebook doesn't cover this", never guess.
Keep "answer" short: 1-4 sentences, plain language.

Then decide, from the WHOLE conversation, whether a picture would help the Member, and which kind:
- "flowchart": a process over time: steps, phases, decisions, loops (turn structure, order of actions).
- "scene": a drawing of physical things laid out on the table or board: where cards, piles, players, enemies, tokens go.
- "anatomy": the parts of ONE physical thing (a card, a player board, the map).
- "grid": a comparison of a few things across the same attributes (card types, room types).
- "none": a yes/no, a single number or fact, or a picture would add nothing.
If the Member asks for a drawing, diagram or chart (now or about the previous answer, e.g. "can you draw that?"), honour it and pick the kind that fits what they asked.
"brief": one sentence saying exactly what the picture must show, with the specifics from the Question (e.g. number of players).
"why": a few words on why this kind.`

export async function answer(model: string, question: string, history: Turn[]) {
  const messages = [{ role: 'system', content: `${ANSWER_SYSTEM}\n\nRules:\n${rulesBlock()}` }]
  for (const t of history.slice(-3)) {
    messages.push({ role: 'user', content: t.question })
    if (t.answer) messages.push({ role: 'assistant', content: t.answer })
  }
  messages.push({ role: 'user', content: question })
  return chat(model, messages, answerSchema)
}

// ---------- call 2: the Sketch, per kind ----------

const flowchartSchema = {
  type: 'object',
  required: ['title', 'phases', 'repeats'],
  properties: {
    title: { type: 'string' },
    phases: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'steps'],
        properties: {
          name: { type: 'string' },
          steps: {
            type: 'array',
            items: {
              type: 'object',
              required: ['label'],
              properties: {
                label: { type: 'string' },
                decision: { type: 'boolean', description: 'true if this step is a yes/no question' },
                if_yes_go_to: { type: 'string', description: 'for a decision: label of the step to go to on yes (else continue)' },
              },
            },
          },
        },
      },
    },
    repeats: { type: 'string', description: 'name of the phase the process returns to after the last step, or "" if it does not repeat' },
    ends_when: { type: 'string', description: 'short condition that ends the whole process, or ""' },
  },
}

const OBJECT_TYPES = ['card', 'pile', 'player_mat', 'enemy', 'boss', 'token', 'die', 'figure', 'board', 'note']
const sceneObject = {
  type: 'object',
  required: ['type', 'label'],
  properties: {
    type: { type: 'string', enum: OBJECT_TYPES },
    label: { type: 'string' },
    color: { type: 'string', enum: COLORS },
    count: { type: 'integer', description: 'how many identical copies to draw, default 1' },
  },
}
const sceneSchema = {
  type: 'object',
  required: ['plan', 'title', 'rows'],
  properties: {
    plan: { type: 'string', description: 'each placement the Rules state, briefly, before drawing' },
    title: { type: 'string' },
    rows: {
      type: 'array',
      description: 'horizontal bands from top (far side of the table) to bottom (near side)',
      items: {
        type: 'object',
        required: ['label', 'objects'],
        properties: { label: { type: 'string' }, objects: { type: 'array', items: sceneObject } },
      },
    },
    side: {
      type: 'object',
      description: 'things that sit beside all rows, e.g. a Boss treated as being in every row',
      properties: { position: { type: 'string', enum: ['left', 'right'] }, label: { type: 'string' }, objects: { type: 'array', items: sceneObject } },
    },
    arrows: {
      type: 'array',
      items: { type: 'object', required: ['from', 'to'], properties: { from: { type: 'string' }, to: { type: 'string' }, label: { type: 'string' } } },
    },
  },
}

const REGIONS = ['top-left', 'top', 'top-right', 'upper-middle', 'middle', 'lower-middle', 'bottom-left', 'bottom', 'bottom-right']
const anatomySchema = {
  type: 'object',
  required: ['title', 'object', 'parts'],
  properties: {
    title: { type: 'string' },
    object: { type: 'string', enum: ['player card', 'item card', 'enemy card', 'player board', 'map', 'other'] },
    parts: {
      type: 'array',
      items: {
        type: 'object',
        required: ['label', 'region', 'note'],
        properties: { label: { type: 'string' }, region: { type: 'string', enum: REGIONS }, note: { type: 'string' } },
      },
    },
  },
}

const gridSchema = {
  type: 'object',
  required: ['title', 'columns', 'rows'],
  properties: {
    title: { type: 'string' },
    columns: { type: 'array', items: { type: 'string' } },
    rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
  },
}

const SCHEMAS: Record<Exclude<Kind, 'none'>, object> = { flowchart: flowchartSchema, scene: sceneSchema, anatomy: anatomySchema, grid: gridSchema }

const KIND_GUIDE: Record<Exclude<Kind, 'none'>, string> = {
  flowchart: `Draw a flowchart as phases in order, each with its steps in order (2-5 steps each, labels under 6 words, the Rules' own wording).
Don't repeat the phase name as a step. Use "decision" only for a real yes/no question in the Rules.
"repeats": the phase it loops back to if the process repeats. "ends_when": what ends it, if the Rules say.`,
  scene: `First write "plan": list each placement the Rules state that matters for the brief (e.g. "Elite: bottom row"; "Summons: each player's row, Elite to their right"). Then draw exactly that plan.
Draw the scene as it looks on the table, using game objects, not boxes:
card (a single card), pile (a face-down deck or draw/discard pile), player_mat (a player's board), enemy (an enemy card), boss, token, die, figure (a mini), board, note (short text).
Put objects in "rows" from the far side of the table (top) to the near side (bottom), left to right in each row, exactly as the Rules place them.
Use "side" for things beside every row. Use "count" for repeats instead of listing copies. Use the exact numbers in the brief (e.g. 3 players = 3 player rows).
Only draw what the brief is about: don't add piles, notes or enemies the brief doesn't need. "arrows" connect object labels when movement matters.`,
  anatomy: `Label the parts of the object. For each part, the region where it sits on the object and a short note (under 8 words) of what it tells you.
Only parts the Rules name. If the Rules don't say where a part sits, pick the most likely region and say "position not stated" in the note.`,
  grid: `Make a small comparison table: 2-5 columns, 2-8 rows, cells under 8 words. First column names the things compared.`,
}

export async function drawSketch(model: string, kind: Exclude<Kind, 'none'>, brief: string, question: string, cited: string[]) {
  const ids = cited.length ? cited : undefined
  const system = `You draw a Sketch for a board game group's chat: a picture that goes under an answer about Slay the Spire: The Board Game.
${KIND_GUIDE[kind]}
Be faithful to the Rules below; never add things they don't say.

Rules:
${rulesBlock(ids)}`
  return chat(model, [{ role: 'system', content: system }, { role: 'user', content: `Question: ${question}\nWhat to draw: ${brief}` }], SCHEMAS[kind])
}

// ---------- plumbing ----------

async function chat(model: string, messages: { role: string; content: string }[], format: object) {
  const t0 = performance.now()
  const res = await fetch('/ollama/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages,
      stream: false,
      think: model.startsWith('qwen3') ? false : undefined,
      format,
      options: { temperature: 0.2, num_ctx: 8192, num_predict: 900 },
      keep_alive: '30m',
    }),
  })
  if (!res.ok) throw new Error(`Ollama ${res.status}: ${await res.text()}`)
  const data = await res.json()
  const raw: string = data.message.content
  return {
    parsed: JSON.parse(raw),
    stats: {
      seconds: (performance.now() - t0) / 1000,
      promptTokens: data.prompt_eval_count as number,
      outTokens: data.eval_count as number,
      tokPerSec: data.eval_count / (data.eval_duration / 1e9),
    },
  }
}

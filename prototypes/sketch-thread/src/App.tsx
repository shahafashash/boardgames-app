// PROTOTYPE, throwaway. A mock Thread screen: a Member asks about Slay the Spire,
// the local model answers, decides from the conversation whether a picture helps
// (flowchart / scene / anatomy / grid / none), then draws it inline on a tldraw canvas.
import { useState } from 'react'
import { Tldraw } from 'tldraw'
import 'tldraw/tldraw.css'
import { answer, drawSketch, Kind, RULES, Turn } from './model'
import { draw, Look } from './toTldraw'

const PRESETS = [
  'What happens during one combat round?',
  'With 3 players fighting an Elite that has Summons, where does everything go on the table?',
  'How should I lay out my play area?',
  'What are the parts of a player card?',
  'In what order do enemies act on the Enemy Turn?',
  'What can we do at a Campfire versus a Merchant versus Treasure?',
  'How much HP do I start with?',
]

const MODELS = ['qwen3:8b', 'llama3.1:latest']

type Stats = { seconds: number; promptTokens: number; outTokens: number; tokPerSec: number }
type Msg = {
  id: number
  question: string
  model: string
  status: 'answering' | 'drawing' | 'done' | 'error'
  ans?: { answer: string; cited: string[]; answerable: boolean; visual: { kind: Kind; brief: string; why: string } }
  ansStats?: Stats
  sketch?: any
  sketchStats?: Stats
  error?: string
  warnings?: string[]
}

function SketchCanvas({ kind, sketch, look, onWarnings }: { kind: Kind; sketch: any; look: Look; onWarnings: (w: string[]) => void }) {
  const [big, setBig] = useState(false)
  return (
    <div className={big ? 'sketch big' : 'sketch'}>
      <Tldraw
        key={`${look}-${big}`}
        hideUi
        onMount={(editor) => {
          if (editor.getCurrentPageShapeIds().size === 0) onWarnings(draw(editor, kind, sketch, look))
          editor.updateInstanceState({ isReadonly: true })
          editor.zoomToFit({ animation: { duration: 0 } })
        }}
      />
      <button className="expand" onClick={() => setBig(!big)}>{big ? 'close' : 'expand'}</button>
    </div>
  )
}

export default function App() {
  const params = new URLSearchParams(location.search)
  const [look, setLook] = useState<Look>(params.get('variant') === 'clean' ? 'clean' : 'sketchy')
  const [model, setModel] = useState(MODELS[0])
  const [input, setInput] = useState('')
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [raw, setRaw] = useState<Record<number, boolean>>({})

  const update = (id: number, patch: Partial<Msg>) => setMsgs((ms) => ms.map((m) => (m.id === id ? { ...m, ...patch } : m)))
  const setV = (v: Look) => {
    setLook(v)
    const u = new URL(location.href)
    u.searchParams.set('variant', v)
    history.replaceState(null, '', u)
  }

  async function send(question: string) {
    if (!question.trim()) return
    const id = Date.now()
    const turns: Turn[] = msgs.filter((m) => m.ans).map((m) => ({ question: m.question, answer: m.ans!.answer }))
    setMsgs((ms) => [...ms, { id, question, model, status: 'answering' }])
    setInput('')
    try {
      const a = await answer(model, question, turns)
      const kind: Kind = a.parsed.visual?.kind ?? 'none'
      update(id, { ans: a.parsed, ansStats: a.stats, status: kind === 'none' ? 'done' : 'drawing' })
      if (kind !== 'none') {
        const s = await drawSketch(model, kind, a.parsed.visual.brief, question, a.parsed.cited ?? [])
        update(id, { sketch: s.parsed, sketchStats: s.stats, status: 'done' })
        console.log('[sketch prototype]', { question, answer: a, sketch: s })
      }
    } catch (e: any) {
      update(id, { status: 'error', error: String(e?.message ?? e) })
    }
  }

  return (
    <div className="phone">
      <header>
        <div className="game">Slay the Spire</div>
        <div className="sub">Thread · PROTOTYPE (throwaway)</div>
      </header>

      <main>
        {msgs.length === 0 && (
          <div className="empty">
            <p>Ask a rules Question. If a picture helps, the answer comes with a Sketch. You can also ask "can you draw that?"</p>
            {PRESETS.map((q) => (
              <button key={q} className="chip" onClick={() => send(q)}>{q}</button>
            ))}
          </div>
        )}
        {msgs.map((m) => {
          const a = m.ans
          return (
            <div key={m.id} className="turn">
              <div className="q">{m.question}</div>
              <div className="a">
                {m.status === 'answering' && <div className="thinking">Reading the Rulebook…</div>}
                {m.status === 'error' && <div className="err">{m.error}</div>}
                {a && (
                  <>
                    <p className={a.answerable ? '' : 'not-covered'}>{a.answer}</p>
                    {a.cited?.length > 0 && (
                      <div className="cites">
                        {a.cited.map((c) => {
                          const r = RULES.find((r) => r.id === c)
                          return <span key={c} className="cite" title={r?.text}>{r ? `${r.heading} · p.${r.page}` : `${c}?`}</span>
                        })}
                      </div>
                    )}
                    {a.visual.kind !== 'none' && (
                      <div className="intent">
                        <b>{a.visual.kind}</b> · {a.visual.brief} <i>({a.visual.why})</i>
                      </div>
                    )}
                    {m.status === 'drawing' && <div className="thinking">Drawing a {a.visual.kind}…</div>}
                    {m.sketch && (
                      <SketchCanvas kind={a.visual.kind} sketch={m.sketch} look={look} onWarnings={(w) => update(m.id, { warnings: w })} />
                    )}
                    <div className="debug">
                      {m.model} · answer {m.ansStats!.seconds.toFixed(1)} s
                      {m.sketchStats && ` · sketch +${m.sketchStats.seconds.toFixed(1)} s (${m.sketchStats.outTokens} tok)`} · {m.ansStats!.tokPerSec.toFixed(1)} tok/s
                      {m.warnings?.length ? <div className="warn">Fixed up: {m.warnings.join('; ')}</div> : null}
                      <div className="debug-actions">
                        <button onClick={() => setRaw((r) => ({ ...r, [m.id]: !r[m.id] }))}>{raw[m.id] ? 'hide' : 'show'} JSON</button>
                      </div>
                      {raw[m.id] && <pre>{JSON.stringify({ answer: a, sketch: m.sketch }, null, 2)}</pre>}
                    </div>
                  </>
                )}
              </div>
            </div>
          )
        })}
      </main>

      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(input) }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about Slay the Spire…" />
        <button type="submit">Ask</button>
      </form>

      <div className="switcher">
        <span>PROTOTYPE</span>
        {(['sketchy', 'clean'] as Look[]).map((v) => (
          <button key={v} className={v === look ? 'on' : ''} onClick={() => setV(v)}>{v}</button>
        ))}
        <select value={model} onChange={(e) => setModel(e.target.value)}>
          {MODELS.map((m) => <option key={m}>{m}</option>)}
        </select>
        <button onClick={() => setMsgs([])}>clear</button>
      </div>
    </div>
  )
}

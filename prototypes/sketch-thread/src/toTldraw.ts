// PROTOTYPE, throwaway. Turns the model's Sketch JSON into tldraw drawings.
// The model only names things; every position and every picture is the app's.
import { createShapeId, Editor, TLShapeId, toRichText } from 'tldraw'

export type Look = 'sketchy' | 'clean'

class Pen {
  constructor(public editor: Editor, public look: Look) {}
  get font() { return this.look === 'sketchy' ? 'draw' : 'sans' }
  get dash() { return this.look === 'sketchy' ? 'draw' : 'solid' }

  geo(x: number, y: number, w: number, h: number, label = '', o: any = {}): TLShapeId {
    const id = createShapeId()
    this.editor.createShape({
      id, type: 'geo', x, y,
      props: {
        geo: o.geo ?? 'rectangle', w, h,
        richText: toRichText(label),
        color: o.color ?? 'black', labelColor: o.labelColor ?? 'black',
        fill: o.fill ?? 'semi', size: o.size ?? 's', font: this.font,
        align: o.align ?? 'middle', verticalAlign: o.verticalAlign ?? 'middle',
        dash: o.dash ?? this.dash,
      } as any,
    })
    return id
  }

  text(x: number, y: number, label: string, o: any = {}): TLShapeId {
    const id = createShapeId()
    this.editor.createShape({
      id, type: 'text', x, y,
      props: {
        richText: toRichText(label), size: o.size ?? 's', font: this.font, color: o.color ?? 'black',
        ...(o.w ? { w: o.w, autoSize: false, textAlign: o.align ?? 'start' } : {}),
      } as any,
    })
    return id
  }

  arrow(from: TLShapeId, to: TLShapeId, label = '', o: { bend?: number; toAnchor?: { x: number; y: number }; color?: string; dash?: string } = {}) {
    const a = this.editor.getShapePageBounds(from)!, b = this.editor.getShapePageBounds(to)!
    const id = createShapeId()
    this.editor.createShape({
      id, type: 'arrow', x: a.center.x, y: a.center.y,
      props: {
        start: { x: 0, y: 0 }, end: { x: b.center.x - a.center.x, y: b.center.y - a.center.y },
        richText: toRichText(label), size: 's', font: this.font, bend: o.bend ?? 0,
        color: o.color ?? 'black', dash: o.dash ?? this.dash,
      } as any,
    })
    this.editor.createBindings([
      { fromId: id, toId: from, type: 'arrow', props: { terminal: 'start', normalizedAnchor: { x: 0.5, y: 0.5 }, isPrecise: false, isExact: false } },
      { fromId: id, toId: to, type: 'arrow', props: { terminal: 'end', normalizedAnchor: o.toAnchor ?? { x: 0.5, y: 0.5 }, isPrecise: !!o.toAnchor, isExact: false } },
    ] as any)
    return id
  }
}

// ---------------- flowchart ----------------

const PHASE_COLORS = ['blue', 'red', 'green', 'violet', 'orange', 'light-blue']

export function drawFlowchart(pen: Pen, s: any): string[] {
  // Swimlanes: one column per phase, steps stacked top-to-bottom, measured after drawing so text never overlaps.
  const warn: string[] = []
  const phases: any[] = (s.phases ?? []).filter((p: any) => p.steps?.length)
  const W = 190, VGAP = 34, LANE_GAP = 56, TOP = 50
  const steps: { id: TLShapeId; label: string; phase: number; s: any }[] = []
  const laneBottoms: number[] = []
  phases.forEach((p, i) => {
    const color = PHASE_COLORS[i % PHASE_COLORS.length]
    const x = i * (W + LANE_GAP)
    let y = TOP
    for (const st of p.steps) {
      const id = st.decision
        ? pen.geo(x - 10, y, W + 20, 110, st.label, { geo: 'diamond', color, fill: 'semi' })
        : pen.geo(x, y, W, 56, st.label, { color, fill: 'solid' })
      steps.push({ id, label: String(st.label), phase: i, s: st })
      y += pen.editor.getShapePageBounds(id)!.h + VGAP
    }
    laneBottoms.push(y)
  })
  const bottom = Math.max(TOP + 100, ...laneBottoms)
  phases.forEach((p, i) => {
    const color = PHASE_COLORS[i % PHASE_COLORS.length]
    const x = i * (W + LANE_GAP)
    const box = pen.geo(x - 18, TOP - 44, W + 36, bottom - TOP + 50, '', { color, fill: 'semi', dash: 'dashed' })
    pen.editor.sendToBack([box])
    pen.text(x - 6, TOP - 40, p.name, { color, size: 'm', w: W + 12 })
  })
  steps.slice(1).forEach((st, k) => pen.arrow(steps[k].id, st.id, steps[k].s.decision ? 'no' : ''))
  for (const st of steps)
    if (st.s.decision && st.s.if_yes_go_to) {
      const t = steps.find((x) => x.label.toLowerCase() === String(st.s.if_yes_go_to).toLowerCase())
      if (t) pen.arrow(st.id, t.id, 'yes', { bend: 60 })
      else warn.push(`decision "${st.label}": no step "${st.s.if_yes_go_to}"`)
    }
  const last = steps[steps.length - 1]
  if (s.repeats && last) {
    const pi = phases.findIndex((p) => String(p.name).toLowerCase() === String(s.repeats).toLowerCase())
    const first = steps.find((x) => x.phase === (pi < 0 ? 0 : pi))
    if (pi < 0) warn.push(`repeats "${s.repeats}" is not a phase; looped to the first`)
    if (first && first !== last) pen.arrow(last.id, first.id, 'next round', { bend: -90, color: 'grey', dash: 'dashed' })
  }
  if (s.ends_when && last) {
    const lb = pen.editor.getShapePageBounds(last.id)!
    const end = pen.geo(lb.x, bottom + 30, W, 60, `Ends: ${s.ends_when}`, { geo: 'oval', color: 'black', fill: 'none' })
    pen.arrow(last.id, end, '', { dash: 'dotted', color: 'grey' })
  }
  if (s.title) pen.text(-18, TOP - 110, s.title, { size: 'l' })
  if (!steps.length) warn.push('no steps')
  return warn
}

// ---------------- scene ----------------

type Obj = { type: string; label: string; color?: string; count?: number }

function objSize(o: Obj): [number, number] {
  switch (o.type) {
    case 'card': return [84, 118]
    case 'enemy': return [100, 140]
    case 'boss': return [150, 210]
    case 'pile': return [92, 126]
    case 'player_mat': return [190, 120]
    case 'token': return [44, 44]
    case 'die': return [44, 44]
    case 'figure': return [44, 58]
    case 'board': return [260, 170]
    default: return [140, 40]
  }
}

function drawObj(pen: Pen, o: Obj, x: number, y: number): TLShapeId {
  const [w, h] = objSize(o)
  const c = o.color
  switch (o.type) {
    case 'card': {
      const id = pen.geo(x, y, w, h, o.label, { color: c ?? 'blue', fill: 'solid', verticalAlign: 'end', labelColor: 'black' })
      pen.geo(x + 8, y + 8, w - 16, 18, '', { color: c ?? 'blue', fill: 'semi' }) // name banner
      return id
    }
    case 'enemy':
    case 'boss': {
      const color = c ?? (o.type === 'boss' ? 'violet' : 'red')
      const id = pen.geo(x, y, w, h, o.label, { color, fill: 'solid', verticalAlign: 'end' })
      pen.geo(x + w / 2 - 18, y + 14, 36, 36, '', { geo: 'ellipse', color, fill: 'semi' }) // portrait
      return id
    }
    case 'pile': {
      pen.geo(x + 8, y, w - 8, h - 8, '', { color: c ?? 'grey', fill: 'semi' })
      pen.geo(x + 4, y + 4, w - 8, h - 8, '', { color: c ?? 'grey', fill: 'semi' })
      return pen.geo(x, y + 8, w - 8, h - 8, o.label, { color: c ?? 'grey', fill: 'solid' })
    }
    case 'player_mat': {
      const id = pen.geo(x, y, w, h, o.label, { color: c ?? 'green', fill: 'semi', verticalAlign: 'start' })
      ;['HP', 'Energy', 'Block'].forEach((t, i) => {
        pen.geo(x + 12, y + 42 + i * 24, w - 24, 16, '', { color: c ?? 'green', fill: 'none', dash: 'dotted' })
        pen.text(x + 14, y + 40 + i * 24, t, { color: 'grey' })
      })
      return id
    }
    case 'token': return pen.geo(x, y, w, h, o.label.slice(0, 3), { geo: 'ellipse', color: c ?? 'yellow', fill: 'solid' })
    case 'die': return pen.geo(x, y, w, h, '⚃', { color: c ?? 'black', fill: 'semi', size: 'l' })
    case 'figure': return pen.geo(x, y, w, h, '', { geo: 'triangle', color: c ?? 'orange', fill: 'solid' })
    case 'board': {
      const id = pen.geo(x, y, w, h, o.label, { color: c ?? 'light-green', fill: 'semi', verticalAlign: 'start' })
      for (let i = 0; i < 4; i++) pen.geo(x + 30 + i * 55, y + 70 + (i % 2) * 40, 28, 28, '', { geo: 'ellipse', color: 'grey', fill: 'none' })
      return id
    }
    default: return pen.text(x, y + 8, o.label, { w, color: 'grey' })
  }
}

export function drawScene(pen: Pen, s: any): string[] {
  const warn: string[] = []
  const rows: any[] = s.rows ?? []
  const byLabel = new Map<string, TLShapeId>()
  const GAP = 18, PAD = 20, LABEL_W = 110
  let y = 0
  let maxW = 0
  const rowBoxes: { y: number; h: number }[] = []
  const expand = (objs: Obj[]) => objs.flatMap((o) => Array.from({ length: Math.min(6, Math.max(1, o.count ?? 1)) }, (_, i) => ({ ...o, label: (o.count ?? 1) > 1 ? `${o.label} ${i + 1}` : o.label })))
  rows.forEach((r) => {
    const objs = expand(r.objects ?? [])
    const h = Math.max(60, ...objs.map((o) => objSize(o)[1])) + PAD * 2
    const w = LABEL_W + objs.reduce((a, o) => a + objSize(o)[0] + GAP, 0) + PAD
    maxW = Math.max(maxW, w)
    rowBoxes.push({ y, h })
    let x = LABEL_W
    objs.forEach((o) => {
      const [, oh] = objSize(o)
      const id = drawObj(pen, o, x, y + (h - oh) / 2)
      byLabel.set(o.label.toLowerCase(), id)
      x += objSize(o)[0] + GAP
    })
    y += h + 12
  })
  rows.forEach((r, i) => {
    const b = rowBoxes[i]
    const band = pen.geo(-10, b.y, maxW + 10, b.h, '', { color: 'grey', fill: 'none', dash: 'dashed' })
    pen.editor.sendToBack([band])
    pen.text(0, b.y + 10, r.label, { w: LABEL_W - 16, color: 'grey' })
  })
  if (s.side?.objects?.length) {
    const objs = expand(s.side.objects)
    const totalH = Math.max(y - 12, objs.reduce((a, o) => a + objSize(o)[1] + GAP, 0))
    const sx = s.side.position === 'left' ? -40 - Math.max(...objs.map((o) => objSize(o)[0])) : maxW + 30
    const sw = Math.max(...objs.map((o) => objSize(o)[0])) + 30
    const band = pen.geo(sx - 15, 0, sw, totalH, '', { color: 'violet', fill: 'none', dash: 'dashed' })
    pen.editor.sendToBack([band])
    if (s.side.label) pen.text(sx - 10, -28, s.side.label, { color: 'violet' })
    let oy = (totalH - objs.reduce((a, o) => a + objSize(o)[1] + GAP, -GAP)) / 2
    objs.forEach((o) => {
      byLabel.set(o.label.toLowerCase(), drawObj(pen, o, sx, oy))
      oy += objSize(o)[1] + GAP
    })
  }
  for (const a of s.arrows ?? []) {
    const f = byLabel.get(String(a.from).toLowerCase()), t = byLabel.get(String(a.to).toLowerCase())
    if (f && t) pen.arrow(f, t, a.label ?? '', { color: 'orange' })
    else warn.push(`arrow ${a.from}→${a.to}: no object with that label`)
  }
  if (s.title) pen.text(0, -70, s.title, { size: 'l' })
  if (!rows.length) warn.push('no rows')
  return warn
}

// ---------------- anatomy ----------------

const REGION_RECT: Record<string, [number, number, number, number]> = {
  // x, y, w, h as fractions of the object
  'top-left': [0.04, 0.03, 0.2, 0.14], top: [0.26, 0.04, 0.6, 0.1], 'top-right': [0.78, 0.03, 0.18, 0.14],
  'upper-middle': [0.1, 0.17, 0.8, 0.3], middle: [0.3, 0.49, 0.4, 0.07], 'lower-middle': [0.1, 0.58, 0.8, 0.1],
  'bottom-left': [0.04, 0.84, 0.25, 0.12], bottom: [0.1, 0.7, 0.8, 0.22], 'bottom-right': [0.71, 0.84, 0.25, 0.12],
}

export function drawAnatomy(pen: Pen, s: any): string[] {
  const warn: string[] = []
  const landscape = s.object === 'player board' || s.object === 'map'
  const W = landscape ? 380 : 260, H = landscape ? 260 : 370, OX = 250, OY = 0
  const frame = pen.geo(OX, OY, W, H, '', { color: 'grey', fill: 'semi' })
  if (!landscape) {
    // a recognisable card: cost gem, name banner, art window, type ribbon, text box
    pen.geo(OX + W * 0.04, OY + H * 0.03, W * 0.18, W * 0.18, '', { geo: 'ellipse', color: 'grey', fill: 'none', dash: 'dotted' })
    pen.geo(OX + W * 0.26, OY + H * 0.04, W * 0.6, H * 0.1, '', { color: 'grey', fill: 'none', dash: 'dotted' })
    pen.geo(OX + W * 0.1, OY + H * 0.17, W * 0.8, H * 0.3, '', { color: 'grey', fill: 'none', dash: 'dotted' })
    pen.geo(OX + W * 0.3, OY + H * 0.49, W * 0.4, H * 0.07, '', { color: 'grey', fill: 'none', dash: 'dotted' })
    pen.geo(OX + W * 0.1, OY + H * 0.6, W * 0.8, H * 0.32, '', { color: 'grey', fill: 'none', dash: 'dotted' })
  }
  const parts: any[] = s.parts ?? []
  let li = 0, ri = 0
  parts.forEach((p, i) => {
    const [fx, fy, fw, fh] = REGION_RECT[p.region] ?? REGION_RECT.middle
    const color = PHASE_COLORS[i % PHASE_COLORS.length]
    const zone = pen.geo(OX + fx * W, OY + fy * H, fw * W, fh * H, '', { color, fill: 'semi', dash: 'solid' })
    const left = fx + fw / 2 <= 0.5
    const ly = left ? li : ri
    const lab = pen.geo(left ? 0 : OX + W + 50, ly, 180, 50, `${p.label}\n${p.note ?? ''}`, { color, fill: 'none', align: left ? 'end' : 'start' })
    const h = pen.editor.getShapePageBounds(lab)!.h + 14
    if (left) li += h
    else ri += h
    pen.arrow(lab, zone, '', { color })
  })
  pen.text(OX, OY + H + 10, s.object ?? '', { color: 'grey' })
  void frame
  if (s.title) pen.text(0, -60, s.title, { size: 'l' })
  if (!parts.length) warn.push('no parts')
  return warn
}

// ---------------- grid ----------------

export function drawGrid(pen: Pen, s: any): string[] {
  const cols: string[] = s.columns ?? []
  const rows: string[][] = s.rows ?? []
  const CW = 170
  let y = 0
  for (const [j, r] of [cols, ...rows].entries()) {
    const ids = cols.map((_, i) =>
      pen.geo(i * CW, y, CW, 50, r[i] ?? '', j === 0 ? { color: 'blue', fill: 'solid', size: 'm' } : { color: i === 0 ? 'blue' : 'grey', fill: i === 0 ? 'semi' : 'none' }),
    )
    const h = Math.max(...ids.map((id) => pen.editor.getShapePageBounds(id)!.h))
    ids.forEach((id) => pen.editor.updateShape({ id, type: 'geo', props: { h, growY: 0 } } as any))
    y += h
  }
  if (s.title) pen.text(0, -60, s.title, { size: 'l' })
  return rows.some((r) => r.length !== cols.length) ? ['some rows have the wrong number of cells'] : []
}

export function draw(editor: Editor, kind: string, sketch: any, look: Look): string[] {
  const pen = new Pen(editor, look)
  if (kind === 'flowchart') return drawFlowchart(pen, sketch)
  if (kind === 'scene') return drawScene(pen, sketch)
  if (kind === 'anatomy') return drawAnatomy(pen, sketch)
  if (kind === 'grid') return drawGrid(pen, sketch)
  return [`unknown kind ${kind}`]
}

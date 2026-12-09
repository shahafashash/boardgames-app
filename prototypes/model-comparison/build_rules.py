# PROTOTYPE, throwaway: split Docling JSON into Rules per the decided splitting.
# v2 (issue #18): reading order from the Docling body tree, one Rule per glossary/keyword entry
# ("Term - definition"), per FAQ answer ("Question? Answer"), and per table; Law clauses carry
# their chapter, explicit clause references, and an `exception` flag for faction Rules (N.2.x, N>=6).
import json, re, sys
SRC = sys.argv[1]; OUT = sys.argv[2]
NOISE = re.compile(r'^[\W\d_]{0,6}$')  # stray icons / page numbers
ENTRY = re.compile(r'^([A-Z][\w&/()\'’" ,.]{0,44}?(?: X)?)\s+[-–]\s+\S')   # "Vulnerable (Max 3) - ..."
FAQ = re.compile(r'^(.{8,200}?\?)\s+\S')                                    # "Can Block prevent ...? No. ..."

def walk(d):
    def res(ref):
        kind, idx = ref.split('/')[1:]
        return kind, d[kind][int(idx)]
    def rec(node):
        for ch in node.get('children', []):
            kind, obj = res(ch['$ref'])
            if kind in ('texts', 'tables'): yield kind, obj
            if kind != 'tables': yield from rec(obj)
    yield from rec(d['body'])

def table_text(tb):
    rows = {}
    for c in tb['data']['table_cells']:
        rows.setdefault(c['start_row_offset_idx'], {})[c['start_col_offset_idx']] = c['text'].strip()
    return '\n'.join(' | '.join(r[k] for k in sorted(r)) for _, r in sorted(rows.items()))

def is_toc(tb):
    cells = [c['text'].strip() for c in tb['data']['table_cells']]
    nums = sum(bool(re.fullmatch(r'[\d\-–]+', c) or re.search(r'\d+$', c) and '\x08' in c) for c in cells)
    return nums >= len(cells) * 0.35 and tb['prov'][0]['page_no'] <= 2

def items(path, skip_pages=()):
    d = json.load(open(path))
    for kind, t in walk(d):
        pg = t['prov'][0]['page_no'] if t.get('prov') else None
        if pg in skip_pages: continue
        if kind == 'tables':
            if not is_toc(t): yield 'table', '', table_text(t), pg
            continue
        if t.get('label') in ('page_header', 'page_footer'): continue
        yield t.get('label'), (t.get('marker') or '').strip(), t['text'].strip(), pg

def heading_rules(path, doc, skip_pages=()):
    rules, cur, pending, section = [], None, [], None
    def flush():
        if cur and cur['text'].strip(): rules.append(cur)
    def new(heading, pg, kind='section', text=''):
        return {'doc': doc, 'heading': heading, 'pages': [pg], 'text': text, 'kind': kind}
    for lab, mk, txt, pg in items(path, skip_pages):
        if lab in ('section_header', 'title'):
            if cur and cur['kind'] == 'section' and not cur['text'].strip():   # empty heading folds into the next one
                pending.append(cur['heading'])
            else:
                flush(); pending = []
            section = ' › '.join(pending + [txt])
            cur = new(section, pg)
            continue
        if section is None or NOISE.match(txt): continue
        if lab == 'table':
            flush(); rules.append(new(section + ' › Table', pg, 'table', txt + '\n'))
            cur = new(section, pg, 'cont'); continue
        m_e, m_f = ENTRY.match(txt), FAQ.match(txt)
        if m_f and lab == 'list_item' and txt.split('?')[0].count(' ') >= 2:     # one Rule per FAQ answer
            flush(); cur = new(section + ' › ' + m_f.group(1), pg, 'faq', txt + '\n'); continue
        if m_e and not txt.startswith(('If ', 'When ', 'The ', 'You ', 'Each ', 'This ', 'For ')):  # candidate keyword entry
            flush(); cur = new(section + ' › ' + m_e.group(1).strip(), pg, 'entry', txt + '\n'); cur['section'] = section; continue
        cur['text'] += (mk + ' ' if mk else '') + txt + '\n'   # examples / continuation attach to the Rule before them
        if pg not in cur['pages']: cur['pages'].append(pg)
    flush()
    return glossary_only(rules)

GLOSSARY = re.compile(r'keyword|glossary|abilities|terms|faq', re.I)
def glossary_only(rules):
    # v2b: one Rule per entry only where the section is a glossary (its heading says so, or >=4 entries in
    # alphabetical order). Steps of a procedure ("Reset - ...", "Draw - ...") merge back into their section.
    out, i = [], 0
    while i < len(rules):
        r = rules[i]
        if r.get('kind') != 'entry': out.append(r); i += 1; continue
        sec = r['section']; j = i
        while j < len(rules) and rules[j].get('kind') == 'entry' and rules[j]['section'] == sec: j += 1
        group = rules[i:j]; names = [g['heading'].split(' › ')[-1].lower() for g in group]
        if GLOSSARY.search(sec.split(' › ')[-1]) or (len(group) >= 4 and names == sorted(names)) or sum(len(g['text']) for g in group) > 1200:  # too long to search as one
            out += group
        else:
            parent = out[-1] if out and out[-1]['heading'] == sec and out[-1].get('kind') == 'section' else None
            if parent is None: parent = {'doc': r['doc'], 'heading': sec, 'pages': [], 'text': '', 'kind': 'section'}; out.append(parent)
            for g in group:
                parent['text'] += g['text']; parent['pages'] += [p for p in g['pages'] if p not in parent['pages']]
        i = j
    return out

CLAUSE = re.compile(r'^((?:\d+|[A-Z])\.\d+(?:\.\d+)*)\s+(.*)', re.S)
REF = re.compile(r'\(((?:\d+|[A-Z])\.\d+(?:\.\d+)*)\)')
def law_rules(path, doc):
    rules, cur, stop = [], None, False
    for lab, mk, txt, pg in items(path):
        if pg == 1 or lab == 'table': continue
        if lab == 'section_header' and txt.upper().startswith(('INDEX', 'KEY RULES')): stop = True
        if stop: continue
        full = (mk + ' ' + txt).strip() if mk else txt
        m = CLAUSE.match(full)
        if m:
            if cur: rules.append(cur)
            num, rest = m.group(1), m.group(2)
            cur = {'doc': doc, 'clause': num, 'heading': rest.split('.')[0][:60], 'pages': [pg], 'text': full + '\n'}
        elif lab == 'section_header' and not re.match(r'^\d+\.\s', full):
            if cur: rules.append(cur)
            cur = {'doc': doc, 'clause': None, 'heading': full, 'pages': [pg], 'text': ''}
        elif lab == 'section_header':  # chapter title "6. Marquise de Cat"
            if cur: rules.append(cur)
            cur = {'doc': doc, 'clause': full.split('.')[0], 'heading': full, 'pages': [pg], 'text': ''}
        else:
            if cur is None or NOISE.match(txt): continue
            cur['text'] += full + '\n'
            if pg not in cur['pages']: cur['pages'].append(pg)
    if cur: rules.append(cur)
    rules = [r for r in rules if r['text'].strip()]
    for r in rules:
        c = r.get('clause') or ''
        r['chapter'] = c.split('.')[0] if c else None
        r['refs'] = sorted(set(REF.findall(r['text'])) - {c})
        r['exception'] = bool(re.match(r'^(\d+)\.2\.\d+$', c) and int(c.split('.')[0]) >= 6)
    return rules

games = {
 'sts': heading_rules(f'{SRC}/Slay_the_Spire_-_Rulebook_v2.30_Reprint_Web.docling.json', 'StS'),
 'ws': heading_rules(f'{SRC}/WS_Rulebook_r23_LR.docling.json', 'WS', skip_pages=(12,)),
 'root': heading_rules(f'{SRC}/root_rules.docling.json', 'LtP') + law_rules(f'{SRC}/Root_Base_Law_Oct_2025.docling.json', 'Law'),
}
for g, rs in games.items():
    for i, r in enumerate(rs):
        r['id'] = f'{g}-{i}'
        r['label'] = r['clause'] if r.get('clause') else f"{r['doc'] if r['doc']=='LtP' else ''}p{r['pages'][0]} › {r['heading']}".strip()
        if r['doc'] == 'LtP': r['label'] = 'LtP ' + r['label'][3:]
    kinds = {}
    for r in rs: kinds[r.get('kind', 'clause')] = kinds.get(r.get('kind', 'clause'), 0) + 1
    print(g, len(rs), kinds, 'median chars', sorted(len(r['text']) for r in rs)[len(rs)//2], 'max', max(len(r['text']) for r in rs))
json.dump(games, open(OUT, 'w'), indent=1, ensure_ascii=False)

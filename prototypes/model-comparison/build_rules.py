# PROTOTYPE, throwaway: split Docling JSON into Rules per the decided splitting.
import json, re, sys
SRC = sys.argv[1]; OUT = sys.argv[2]
NOISE = re.compile(r'^[\W\d_]{0,6}$')  # stray icons / page numbers

def texts(path):
    d = json.load(open(path))
    for t in d['texts']:
        if t.get('label') in ('page_header', 'page_footer'): continue
        pg = t['prov'][0]['page_no'] if t.get('prov') else None
        yield t.get('label'), (t.get('marker') or '').strip(), t['text'].strip(), pg

def heading_rules(path, doc, skip_pages=()):
    rules, cur, pending = [], None, []
    def flush():
        if cur and cur['text'].strip(): rules.append(cur)
    for lab, mk, txt, pg in texts(path):
        if pg in skip_pages: continue
        if lab in ('section_header', 'title'):
            if cur and not cur['text'].strip():   # empty heading folds into the next one
                pending.append(cur['heading'])
            else:
                flush(); pending = []
            cur = {'doc': doc, 'heading': ' › '.join(pending + [txt]), 'pages': [pg], 'text': ''}
            continue
        if cur is None or NOISE.match(txt): continue
        cur['text'] += (mk + ' ' if mk else '') + txt + '\n'
        if pg not in cur['pages']: cur['pages'].append(pg)
    flush()
    return rules

CLAUSE = re.compile(r'^((?:\d+|[A-Z])\.\d+(?:\.\d+)*)\s+(.*)', re.S)
def law_rules(path, doc):
    rules, cur, stop = [], None, False
    for lab, mk, txt, pg in texts(path):
        if pg == 1: continue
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
    return [r for r in rules if r['text'].strip()]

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
    print(g, len(rs), 'median chars', sorted(len(r['text']) for r in rs)[len(rs)//2])
json.dump(games, open(OUT, 'w'), indent=1, ensure_ascii=False)

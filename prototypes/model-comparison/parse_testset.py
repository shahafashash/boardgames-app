# PROTOTYPE, throwaway: test set markdown -> questions.json, with cites mapped to Rule ids.
import json, re
rules = json.load(open('rules.json'))
GAME = {'S': 'sts', 'W': 'ws', 'R': 'root'}
KGAME = {'K1': 'sts', 'K2': 'root', 'K3': 'sts'}
def cells(line):
    return [c.strip().replace('\\|', '|') for c in re.split(r'(?<!\\)\|', line.strip())[1:-1]]
qs = []; header = None
for line in open('testset.md'):
    if line.startswith('| ID '): header = cells(line); continue
    m = re.match(r'^\| ([SWRK]U?\d+b?) \|', line)
    if not m: continue
    row = dict(zip(header, cells(line)))
    qid = row['ID']
    q = {'id': qid, 'game': KGAME.get(qid) or GAME[qid[0]], 'question': row['Question'],
         'thread': (row.get('Thread') or '').replace('↳', '').strip() or None,
         'answerable': 'U' not in qid, 'sketch': qid.startswith('K'),
         'kind': row.get('Kind'), 'expected': row.get('Expected answer') or row.get('Expected answer and Sketch') or row.get('Expected after the decline'),
         'why_not': row.get("Why the Rulebook doesn't cover it"),
         'cite_raw': row.get('Cite') or row.get('Near miss')}
    if q['sketch']: q['sketch_kind'] = {'flowchart': 'flowchart', 'table scene': 'scene', 'component anatomy': 'anatomy'}[row['Kind']]; q['kind'] = None
    qs.append(q)

def norm(s): return re.sub(r'[^a-z0-9 ]', '', s.lower().replace('-', ' ')).strip()
def match_one(game, ref):
    ref = ref.strip()
    rs = rules[game]
    m = re.match(r'^(?:LtP )?p(\d+)(?: \(cover\))?(?: › (.*))?$', ref)
    if '–' in ref and not ref.startswith(('p', 'LtP')):  # 7.7.1–7.7.4
        base = ref.split('–')[0].rsplit('.', 1)[0]
        return [r['id'] for r in rs if r.get('clause') and r['clause'].startswith(base + '.')]
    if re.match(r'^[A-Z]?\.?\d+(\.\d+)*$', ref.split(' ')[0]) and not ref.startswith('p'):
        num = ref.split(' ')[0]
        return [r['id'] for r in rs if r.get('clause') == num]
    if m:
        page = int(m.group(1)); segs = [norm(x) for x in (m.group(2) or '').split('›') if x.strip()]
        doc = 'LtP' if ref.startswith('LtP') or game != 'root' else None
        onpage = [r for r in rs if page in r['pages'] and (game != 'root' or r['doc'] == 'LtP')]
        for seg in reversed(segs):
            seg = re.sub(r' \(.*$', '', seg)
            last = lambda r: norm(re.sub(r' \(.*$', '', r['heading'].split('›')[-1])).strip()
            hit = [r for r in onpage if seg and last(r) == seg]   # v2: exact entry name first (Vulnerable vs Weak vs Vulnerable)
            if hit:  # a cite of a whole section also covers the entries split out of it
                return sorted({r['id'] for r in hit} | {x['id'] for r in hit for x in onpage if x['heading'].startswith(r['heading'] + ' › ')})
            hit = [r['id'] for r in onpage if seg and (seg in norm(r['heading']) or (len(norm(r['heading'].split('›')[-1])) >= 8 and norm(r['heading'].split('›')[-1]) in seg))]
            if hit: return hit
        return [r['id'] for r in onpage]  # page only
    return []

def parse_cites(game, raw):
    raw = re.sub(r', plus ', ' + ', raw or ''); raw = re.sub(r' for the Vagabond part', '', raw)
    groups = []  # list of alternatives groups: answer must hit >=1 id in each group
    for part in raw.split(' + '):
        alts = []
        for alt in part.split(' | '):
            alts += match_one(game, alt.strip())
        groups.append(sorted(set(alts)))
    return groups
for q in qs:
    q['cite_groups'] = parse_cites(q['game'], q['cite_raw'])
    if q['id'] == 'K1':  # any Rule of the combat round pages counts
        q['cite_groups'] = [[r['id'] for r in rules['sts'] if 12 in r['pages']], [r['id'] for r in rules['sts'] if 13 in r['pages'] and 'Dead' not in r['heading'] and 'End of Combat' not in r['heading']]]
    if q['id'] == 'W05':  # Docling swapped the p7 headings (footnote 1 in the test set)
        q['cite_groups'][0] += [r['id'] for r in rules['ws'] if r['label'] == 'p7 › MANAGING FOOD TOKENS']
json.dump(qs, open('questions.json', 'w'), indent=1, ensure_ascii=False)
lab = {r['id']: r['label'] for g in rules.values() for r in g}
for q in qs:
    print(q['id'], '|', q['cite_raw'][:70], '=>', [[lab[i][:40] for i in g] for g in q['cite_groups']])

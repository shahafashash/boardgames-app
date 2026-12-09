import json, sys
qs = json.load(open('questions.json'))
M = ['qwen3_8b', 'qwen3.5_9b', 'gemma4_12b']; R = {m: {json.loads(l)['id']: json.loads(l) for l in open(f'results-{m}.jsonl')} for m in M}
ids = sys.argv[1].split(',') if len(sys.argv) > 1 else None
for q in qs:
    if ids and not any(q['id'].startswith(p) for p in ids): continue
    print(f"## {q['id']} [{'A' if q['answerable'] else 'U:' + (q['kind'] or '')}] {q['question']}\n EXP: {q['expected']}")
    for m in M:
        r = R[m][q['id']]; p = r['parsed']
        extra = (' | SUG: ' + p['suggestion'] if p['suggestion'] else '') + (' | ASK: ' + p['ask_back'] if p['ask_back'] else '')
        print(f" {m[:6]} a={str(p['answerable'])[0]} c={str(r['cite_ok'])[0]} g={str(r['gold_in_context'])[0]}: {p['answer']}{extra}")

# PROTOTYPE, throwaway: print a compact grading sheet for one results file.
import json, sys
qs = {q['id']: q for q in json.load(open('questions.json'))}
for l in open(sys.argv[1]):
    r = json.loads(l); q = qs[r['id']]; p = r['parsed'] or {}
    print(f"## {r['id']} [{'A' if q['answerable'] else 'U:' + (q['kind'] or '')}] Q: {q['question']}")
    print(f"  EXP: {q['expected']}")
    print(f"  GOT: answerable={p.get('answerable')} | {p.get('answer', r.get('raw'))}")
    if p.get('suggestion'): print(f"  SUG: {p['suggestion']}")
    if p.get('ask_back'): print(f"  ASK: {p['ask_back']}")
    print(f"  cite_ok={r['cite_ok']} gold_in_ctx={r['gold_in_context']} cited={r['cited_labels']}")
    if r.get('sketch_kind_chosen'): print(f"  SKETCH kind={r['sketch_kind_chosen']} (exp {r['sketch_kind_expected']}) {r.get('sketch_s')}s: {json.dumps(r.get('sketch'))[:600]}")

# PROTOTYPE, throwaway: scores for the #18 rerun. Citations are rechecked against questions.json (S06 also accepts p24 Strength).
import json, sys; sys.path.insert(0, "."); from grades import *
qs = {q['id']: q for q in json.load(open('questions.json'))}
def cite_ok(groups, ids): return all(any(i in g for i in ids) for g in groups) if groups else None
med = lambda xs: sorted(xs)[len(xs) // 2]
for m in CORRECT:
    R = {json.loads(l)['id']: json.loads(l) for l in open(f'results-{m}.jsonl')}
    c = dict(zip(ANS, CORRECT[m])); d = dict(zip(UNA, DECLINE[m]))
    assert len(CORRECT[m]) == len(ANS) and len(DECLINE[m]) == len(UNA), m
    cited = {i: cite_ok(qs[i]['cite_groups'], R[i]['cited_ids']) for i in ANS}
    both = sum(c[i] == 'Y' and cited[i] for i in ANS)
    gold = sum(bool(R[i]['gold_in_context']) for i in ANS)
    dec = sum(v == 'P' for v in d.values())
    gap = [i for i in UNA if qs[i]['kind'] == 'gap']; gp = sum(d[i] == 'P' for i in gap)
    false_decl = sum(1 for i in ANS if (R[i]['parsed'] or {}).get('answerable') is False)
    rs = list(R.values())
    print(f"{m:11} correct {sum(v=='Y' for v in c.values())}/43 | correct+cited {both}/43 = {both/43:.0%} | right Rule found {gold}/43 | declined {dec}/21 = {dec/21:.0%} (gap {gp}/{len(gap)}) | wrongly declined {false_decl} | cut off {sum(not r['parsed'] for r in rs)} | first words {med([r['first_words_s'] for r in rs if r['first_words_s']]):.1f}s | full {med([r['total_s'] for r in rs]):.1f}s | search {med([r['retrieval_s'] for r in rs]):.1f}s")

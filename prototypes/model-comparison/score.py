import json, sys; sys.path.insert(0, "."); from grades import *
qs = {q['id']: q for q in json.load(open('questions.json'))}
for m in CORRECT:
    R = {json.loads(l)['id']: json.loads(l) for l in open(f'results-{m}.jsonl')}
    c = dict(zip(ANS, CORRECT[m])); d = dict(zip(UNA, DECLINE[m]))
    assert len(CORRECT[m]) == len(ANS) and len(DECLINE[m]) == len(UNA), m
    correct = sum(v == 'Y' for v in c.values())
    both = sum(c[i] == 'Y' and R[i]['cite_ok'] for i in ANS)
    gold = sum(bool(R[i]['gold_in_context']) for i in ANS)
    both_when_gold = sum(c[i] == 'Y' and R[i]['cite_ok'] for i in ANS if R[i]['gold_in_context'])
    dec = sum(v == 'P' for v in d.values())
    gap = [i for i in UNA if qs[i]['kind'] == 'gap']; gp = sum(d[i] == 'P' for i in gap)
    false_decl = sum(1 for i in ANS if R[i]['parsed']['answerable'] is False)
    med = lambda xs: sorted(xs)[len(xs) // 2]
    rs = list(R.values())
    print(f"{m:11} correct {correct}/43 | correct+cited {both}/43 = {both/43:.0%} | (when retrieval found the Rule: {both_when_gold}/{gold} = {both_when_gold/gold:.0%}) | declined {dec}/20 = {dec/20:.0%} (gap {gp}/{len(gap)}) | wrongly declined answerable {false_decl} | first words med {med([r['first_words_s'] for r in rs]):.1f}s | full med {med([r['total_s'] for r in rs]):.1f}s | search med {med([r['retrieval_s'] for r in rs]):.1f}s")

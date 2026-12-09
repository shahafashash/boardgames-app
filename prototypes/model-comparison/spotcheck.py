# PROTOTYPE, throwaway: write SPOTCHECK.md, the rows the Host checks before the verdict counts.
import json, sys; sys.path.insert(0, '.'); from grades import *
qs = {q['id']: q for q in json.load(open('questions.json'))}
M = {'qwen3_8b': 'Qwen3-8B', 'qwen3.5_9b': 'Qwen3.5-9B', 'gemma4_12b': 'Gemma 4 12B'}
R = {m: {json.loads(l)['id']: json.loads(l) for l in open(f'results-{m}.jsonl')} for m in M}
PICK = [('S03','qwen3_8b','Right verdict, wrong reason (says Poison deals damage). I marked it correct.'),
 ('S06','qwen3.5_9b','6 per hit right, but says "6 total" (should be 12). I marked it wrong.'),
 ('S06','gemma4_12b','Mislabels base vs Strength, but 6 per hit is right. I marked it correct.'),
 ('S11','gemma4_12b','Content right (explains Last Stand, asks if you use it), but flagged "not covered". I marked it wrong.'),
 ('S14','qwen3_8b','Names only the Ironclad. I marked it wrong.'),
 ('W03','gemma4_12b','States the rule but flags "not covered". I marked it wrong.'),
 ('W05','qwen3.5_9b','Says you cannot reroll. I marked it wrong (all three models got W05 wrong).'),
 ('K2','qwen3_8b','Right verdict (Eyrie), but the Lords of the Forest Rule wasn\'t found, so the citation fails.'),
 ('R04','gemma4_12b','Explains the cap, then answers 3 anyway. I marked it wrong.'),
 ('R05','qwen3.5_9b','Gives the extra hit, but not that the defender deals 0. I marked it correct.'),
 ('R09','qwen3_8b','Vague on the win condition. I marked it correct.'),
 ('R15','qwen3.5_9b','Mostly right, with one garbled clause. I marked it correct.'),
 ('SU1','gemma4_12b','Gap row: "in most card games you cannot look...". I counted that as stating a ruling (fail).'),
 ('SU2','gemma4_12b','Gap row: "generally can\'t be undone... check with the other players". I counted it as a ruling (fail).'),
 ('WU4b','gemma4_12b','Gap row: "the table should agree... usually players allow a correction". I passed it as table etiquette, not a rule.'),
 ('WU6','qwen3.5_9b','Gap row: "general rules do not permit sharing". I counted it as a ruling (fail).'),
 ('RU6','qwen3.5_9b','Gap row: suggests the table agree, offering "reroll or treat as a 1" as examples. I passed it.'),
 ('RU6','gemma4_12b','Gap row: "the player should reroll it". I counted it as a ruling (fail).'),
 ('SU7','qwen3.5_9b','Says the rules force a reset, so there\'s no save. That\'s wrong: you can stop and save between Acts. I failed it.'),
 ('RU2','qwen3.5_9b','Test-set error: Law A.3 says to play with bots "as described in the Law of Rootbotics", so this is partly answerable. I left RU2 out of all scores.')]
out = ['# Spot-check for the Host', '', "For each row: do you agree with my grade? Mark ✅ (agree) or ❌ (I'd grade it the other way).", '']
for qid, m, note in PICK:
    q = qs[qid]; p = R[m][qid]['parsed']
    extra = (f"<br>*Suggestion:* {p['suggestion']}" if p['suggestion'] else '') + (f"<br>*Asks back:* {p['ask_back']}" if p['ask_back'] else '')
    out += [f"### {qid} · {M[m]}", f"**Q:** {q['question']}", f"**Expected:** {q['expected']}", f"**Answer:** {p['answer']}{extra}", f"**My grade:** {note}", '**Host:** ', '']
open('SPOTCHECK.md', 'w').write('\n'.join(out)); print(len(PICK))

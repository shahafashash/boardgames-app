# PROTOTYPE, throwaway: can Gemma 4 12B build a Tutorial from a Rulebook's Rules? (issue #83)
# Stage 1 (plan): Rule headings only -> lessons, each naming the Rules it teaches.
# Stage 2 (lesson): per lesson, those Rules' text -> steps with citations, a "try it" for the table, a check question.
# Stage 3 (round sketch): the turn lesson's Rules -> flowchart nodes.
import json, sys, time, urllib.request
MODEL = sys.argv[1] if len(sys.argv) > 1 else 'gemma4:12b'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'tutorial.json'
rules = json.load(open('rules.json'))['sts']
SKIP = ('Credits', 'Companion App', 'Rules Overview Video', 'Achievements', 'Daily Climb', 'Custom Run', 'Unlocks', 'Ascension')
rules = [r for r in rules if not any(s in r['label'] for s in SKIP) and len(r['text']) > 25 and not r['label'].startswith('p1 ›')]
for i, r in enumerate(rules): r['n'] = i + 1

def repair(s):
    s = s.strip()
    for tail in ('', '}', '}}', ', "not_covered": ""}'):
        try: return json.loads(s + tail)
        except json.JSONDecodeError: pass
    raise ValueError('unrepairable: ' + s[-200:])

def ollama(prompt, schema, num_predict=1500, ctx=8192):
    # streamed so a run of whitespace (Ollama's grammar sometimes loops on it before the closing brace) can be cut off
    body = json.dumps({'model': MODEL, 'prompt': prompt, 'format': schema, 'stream': True, 'think': False,
                       'options': {'temperature': 0.2, 'num_ctx': ctx, 'num_predict': num_predict}, 'keep_alive': '30m'}).encode()
    t = time.time(); text = ''; res = {}; cut = False
    with urllib.request.urlopen(urllib.request.Request('http://localhost:11434/api/generate', body, {'Content-Type': 'application/json'}), timeout=900) as r:
        for line in r:
            ev = json.loads(line); text += ev.get('response', '')
            if ev.get('done'): res = ev; break
            if len(text) > 40 and not text[-40:].strip(): cut = True; break
    dt = time.time() - t
    open('last_raw.txt', 'w').write(text)
    return repair(text), {'secs': round(dt, 1), 'prompt_tokens': res.get('prompt_eval_count'), 'out_tokens': res.get('eval_count'), 'cut_whitespace': cut,
                          'prompt_secs': round(res.get('prompt_eval_duration', 0) / 1e9, 1), 'gen_secs': round(res.get('eval_duration', 0) / 1e9, 1)}

GAME = 'Slay the Spire: The Board Game'
timing = []
# ---- Stage 1: plan
heads = '\n'.join(f"[{r['n']}] {r['label']}" for r in rules)
plan_schema = {'type': 'object', 'properties': {
    'goal': {'type': 'string'},
    'lessons': {'type': 'array', 'minItems': 5, 'maxItems': 8, 'items': {'type': 'object', 'properties': {
        'title': {'type': 'string'}, 'teaches': {'type': 'string'}, 'kind': {'type': 'string', 'enum': ['overview', 'setup', 'turn', 'concept', 'end']},
        'rules': {'type': 'array', 'items': {'type': 'integer'}, 'maxItems': 14}},
        'required': ['title', 'teaches', 'kind', 'rules']}}}, 'required': ['goal', 'lessons']}
plan_prompt = f"""You are planning a Tutorial that teaches a group of friends to play {GAME} for the first time, together at the table.
Below are the headings of the Rules in its Rulebook, numbered. Plan 5 to 7 short lessons in teaching order: what the game is about and how you win, setting up, how a turn or round goes, then the few concepts needed to finish a first game. Together the lessons must cover: every setup step needed for a first game; how each fight, round or encounter is set up, if the game has them; how a turn goes for every side (players and the game itself); and how the game or each part of it ends. Leave out rare cases, FAQs, variants and card-specific interactions; they can be looked up later.
For each lesson give a title, one sentence on what the players will be able to do after it, its kind, and the numbers of the Rules it teaches (only numbers from the list, at most 14).
In "goal", write one sentence of your own (not a heading) saying what the players are trying to do, using only what the headings show.

Rule headings:
{heads}"""
plan, t = ollama(plan_prompt, plan_schema, 1200, 8192); timing.append(('plan', t)); print('plan', t, file=sys.stderr)

byn = {r['n']: r for r in rules}
lesson_schema = {'type': 'object', 'properties': {
    'steps': {'type': 'array', 'minItems': 2, 'maxItems': 8, 'items': {'type': 'object', 'properties': {
        'say': {'type': 'string'}, 'cites': {'type': 'array', 'items': {'type': 'integer'}, 'minItems': 1, 'maxItems': 4}}, 'required': ['say', 'cites']}},
    'try_it': {'type': 'string'},
    'check': {'type': 'object', 'properties': {'question': {'type': 'string'}, 'choices': {'type': 'array', 'items': {'type': 'string'}, 'minItems': 3, 'maxItems': 3},
              'answer': {'type': 'string'}, 'why': {'type': 'string'}, 'cites': {'type': 'array', 'items': {'type': 'integer'}, 'maxItems': 3}},
              'required': ['question', 'choices', 'answer', 'why', 'cites']},
    'not_covered': {'type': 'string'}},
    'required': ['steps', 'try_it', 'check', 'not_covered']}
setup_ids = [r['n'] for r in rules if r['label'].split(' › ')[1:2] == ['Setup'] and not any(w in r['label'] for w in ('Solo',))]
setupL = next((L for L in plan['lessons'] if L['kind'] == 'setup'), None)
if setupL:
    for L in plan['lessons']:
        if L is not setupL: L['rules'] = [n for n in L['rules'] if n not in setup_ids]
    setupL['rules'] = sorted(set(setupL['rules']) | set(setup_ids))[:16]
lessons = []
for L in plan['lessons']:
    ids = [n for n in L['rules'] if n in byn]
    ctx = '\n\n'.join(f"[{n}] {byn[n]['label']}\n{byn[n]['text'].strip()}" for n in ids)
    p = f"""You are writing one lesson of a Tutorial that teaches {GAME} to a group of friends playing it for the first time, at the table.
Lesson: {L['title']}. After it, the players can: {L['teaches']}
Use ONLY the numbered Rules below. Do not add anything they don't say; if something the lesson needs is missing, say so in "not_covered" (else "").
- "steps": 2 to 8 steps in the order the group would do or learn them. Each "say" is one or two plain sentences a teacher would read aloud, in your own words (no long quotes). Cite the numbers of the Rules that actually say it (not a title or heading Rule).
- "try_it": one short thing the group does with the real components right now to practise this lesson (or "" if nothing fits).
- "check": one multiple-choice question with 3 choices that tests the most important point, the right choice copied exactly as "answer", a one-sentence "why", and its Rule numbers.

Rules:
{ctx}"""
    out, t = ollama(p, lesson_schema, 1500, 8192); timing.append((L['title'], t)); print(L['title'], t, file=sys.stderr)
    ok = set(ids)
    out.setdefault('not_covered', '')
    for s in out['steps']: s['bad_cites'] = [c for c in s['cites'] if c not in ok]
    out['check']['bad_cites'] = [c for c in out['check']['cites'] if c not in ok]
    ch = out['check']; norm = lambda x: x.strip().lower().rstrip('.')
    ch['answer_text'] = ch['answer']; ch['answer'] = next((i for i, c in enumerate(ch['choices']) if norm(c) == norm(ch['answer_text'])), -1)
    lessons.append({**L, 'rules': ids, **out})

# ---- Stage 3: a Sketch of the round (flowchart) from the turn lesson
turns = [l for l in lessons if l['kind'] == 'turn']
turn = {'rules': sorted({n for l in turns for n in l['rules']})} if turns else None
sketch = None
if turn:
    ctx = '\n\n'.join(f"[{n}] {byn[n]['label']}\n{byn[n]['text'].strip()}" for n in turn['rules'])
    sk_schema = {'type': 'object', 'properties': {'title': {'type': 'string'}, 'nodes': {'type': 'array', 'minItems': 4, 'maxItems': 14, 'items': {'type': 'object', 'properties': {
        'id': {'type': 'string'}, 'label': {'type': 'string'}, 'cite': {'type': 'integer'}}, 'required': ['id', 'label', 'cite']}},
        'edges': {'type': 'array', 'items': {'type': 'object', 'properties': {'from': {'type': 'string'}, 'to': {'type': 'string'}, 'label': {'type': 'string'}}, 'required': ['from', 'to', 'label']}}},
        'required': ['title', 'nodes', 'edges']}
    sketch, t = ollama(f"""Draw the flow of one round of {GAME} as a flowchart, using ONLY the Rules below. Nodes are short phases or steps (max 5 words each) with the Rule number they come from; edges connect them in order, with a short label only where there is a condition (else ""). Cover the whole round, both the players' part and the enemies' part, the loop back to the next round, and the way combat ends. Every id used in an edge must be a node. Labels are plain words, no numbers or page references.\n\nRules:\n{ctx}""", sk_schema, 1400); timing.append(('sketch', t)); print('sketch', t, file=sys.stderr)

json.dump({'model': MODEL, 'game': GAME, 'goal': plan['goal'], 'lessons': lessons, 'sketch': sketch, 'timing': timing,
           'total_secs': round(sum(t['secs'] for _, t in timing), 1), 'rule_labels': {r['n']: r['label'] for r in rules}}, open(OUT, 'w'), indent=1, ensure_ascii=False)
print('total', round(sum(t['secs'] for _, t in timing), 1), file=sys.stderr)

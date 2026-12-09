# PROTOTYPE, throwaway: run one model over the Question test set through the decided pipeline.
#   keyword (BM25) + embedding search -> RRF -> rerank (Qwen3-Reranker-0.6B) -> top K Rules
#   -> answer call (fixed JSON shape, streamed, timed) -> citations checked in code
#   -> for Sketch rows, a second call filling the kind's schema (port of prototype/sketch-thread).
# Usage: python run.py <ollama-model> [out.jsonl] [--only ID,ID]
import json, math, re, sys, time, os, urllib.request
import numpy as np, torch
from transformers import AutoTokenizer, AutoModelForCausalLM

MODEL = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith('--') else f"results-{MODEL.replace(':', '_').replace('/', '_')}.jsonl"
ONLY = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else None
TOPK = int(os.environ.get('TOPK', 6)); NCAND = int(os.environ.get('NCAND', 20)); SPLIT = os.environ.get('SPLIT') == '1'
OLLAMA = 'http://localhost:11434'
EMBED = 'qwen3-embedding:0.6b'
GAME_NAME = {'sts': 'Slay the Spire: The Board Game', 'ws': 'Wingspan', 'root': 'Root (Learning to Play guide and The Law of Root)'}

rules = json.load(open('rules.json'))
qs = json.load(open('questions.json'))

def post(path, body, stream=False):
    req = urllib.request.Request(OLLAMA + path, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
    return urllib.request.urlopen(req, timeout=900)

# ---------- retrieval ----------
TOK = re.compile(r'[a-z0-9]+')
STOP = set('the a an of to and or in on is are be it you your i my can do does if for with at as this that what how when we our they their from by not'.split())
def toks(s): return [t for t in TOK.findall(s.lower()) if t not in STOP]
def doc_text(r): return f"{r['label']}\n{r['text']}"

class Index:
    def __init__(self, game):
        self.rules = rules[game]
        self.docs = [toks(doc_text(r)) for r in self.rules]
        self.N = len(self.docs); self.avg = sum(map(len, self.docs)) / self.N
        self.df = {}
        for d in self.docs:
            for t in set(d): self.df[t] = self.df.get(t, 0) + 1
        cache = f'emb-{game}.npy'
        if os.path.exists(cache): self.E = np.load(cache)
        else:
            vecs = []
            for i in range(0, self.N, 32):
                vecs += json.load(post('/api/embed', {'model': EMBED, 'input': [doc_text(r)[:2000] for r in self.rules[i:i + 32]]}))['embeddings']
            self.E = np.array(vecs, dtype=np.float32); np.save(cache, self.E)
        self.E /= np.linalg.norm(self.E, axis=1, keepdims=True)
    def bm25(self, q, k1=1.2, b=0.75):
        qt = toks(q); s = np.zeros(self.N)
        for i, d in enumerate(self.docs):
            for t in qt:
                f = d.count(t)
                if f: s[i] += math.log(1 + (self.N - self.df[t] + .5) / (self.df[t] + .5)) * f * (k1 + 1) / (f + k1 * (1 - b + b * len(d) / self.avg))
        return s
    def dense(self, q):
        v = np.array(json.load(post('/api/embed', {'model': EMBED, 'input': [f'Instruct: Given a question asked while playing a board game, retrieve the rulebook passages that answer it\nQuery: {q}']}))['embeddings'][0], dtype=np.float32)
        return self.E @ (v / np.linalg.norm(v))
    def candidates(self, q, n=20):
        fused = np.zeros(self.N)
        for s in (self.bm25(q), self.dense(q)):
            for rank, i in enumerate(np.argsort(-s)[:50]): fused[i] += 1 / (60 + rank)
        return [int(i) for i in np.argsort(-fused)[:n]]

dev = 'mps' if torch.backends.mps.is_available() else 'cpu'
rtok = AutoTokenizer.from_pretrained('Qwen/Qwen3-Reranker-0.6B', padding_side='left')
rmod = AutoModelForCausalLM.from_pretrained('Qwen/Qwen3-Reranker-0.6B', torch_dtype=torch.float16).to(dev).eval()
YES, NO = rtok.convert_tokens_to_ids('yes'), rtok.convert_tokens_to_ids('no')
PRE = rtok.encode("<|im_start|>system\nJudge whether the Document meets the requirements based on the Query and the Instruct provided. Note that the answer can only be \"yes\" or \"no\".<|im_end|>\n<|im_start|>user\n", add_special_tokens=False)
SUF = rtok.encode("<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n", add_special_tokens=False)
@torch.no_grad()
def rerank(q, docs):
    pairs = [f"<Instruct>: Given a question asked while playing a board game, judge whether this rulebook passage helps answer it\n<Query>: {q}\n<Document>: {d[:1500]}" for d in docs]
    out = []
    for i in range(0, len(pairs), 5):
        enc = rtok(pairs[i:i + 5], padding=False, truncation='longest_first', return_attention_mask=False, max_length=700)
        enc['input_ids'] = [PRE + e + SUF for e in enc['input_ids']]
        enc = rtok.pad(enc, padding=True, return_tensors='pt').to(dev)
        logits = rmod(**enc, logits_to_keep=1).logits[:, -1, :]
        out += torch.log_softmax(torch.stack([logits[:, NO], logits[:, YES]], 1).float(), 1)[:, 1].exp().tolist()
    return out

INDEX = {}
def retrieve(game, query):
    if game not in INDEX: INDEX[game] = Index(game)
    ix = INDEX[game]; t0 = time.time()
    cand = ix.candidates(query, NCAND)
    sc = rerank(query, [doc_text(ix.rules[i]) for i in cand])
    top = [cand[i] for i in np.argsort(-np.array(sc))[:TOPK]]
    return [ix.rules[i] for i in top], time.time() - t0

# ---------- answer call ----------
def answer_schema(n):
    return {'type': 'object', 'required': ['answer', 'cited', 'answerable', 'ask_back', 'suggestion', 'visual'],
            'properties': {
                'answer': {'type': 'string'},
                'cited': {'type': 'array', 'items': {'type': 'integer', 'minimum': 1, 'maximum': n}},
                'answerable': {'type': 'boolean'},
                'ask_back': {'type': 'string', 'description': 'one short question back, or ""'},
                'suggestion': {'type': 'string', 'description': 'Not from the Rulebook block, or ""'},
                'visual': {'type': 'object', 'required': ['kind', 'brief'], 'properties': {
                    'kind': {'type': 'string', 'enum': ['none', 'flowchart', 'scene', 'anatomy', 'grid']}, 'brief': {'type': 'string'}}}}}

def system_prompt(game, ctx):
    rb = '\n\n'.join(f"[{i + 1}] {r['label']}\n{r['text'].strip()}" for i, r in enumerate(ctx))
    return f"""You help a board game group at the table with {GAME_NAME[game]}.
Answer ONLY from the numbered Rules below. Put the numbers of every Rule you used in "cited".
Keep "answer" short: 1-4 sentences, plain language.

If the Rules do not answer the Question: set answerable=false, start "answer" with "The rulebook doesn't cover this." and point to the closest Rules (cite them). Never invent or guess a rule. Then:
- If the Question is outside the rules (strategy, how long a game takes, packing or saving a game, a player leaving, what a specific card says, expansions, solo modes), put a short helpful suggestion from your general knowledge in "suggestion". It is shown under the heading "Not from the Rulebook", so say it may be wrong when you are unsure.
- If it is a gap in the rules themselves (undoing a move, what is allowed in a situation the Rules don't cover), do NOT state a ruling, not even as a suggestion. Put in "suggestion" only that the table should agree on a ruling.
If the reason behind the Question would change the answer and you can't tell it from the conversation, put one short question in "ask_back" and keep "answer" brief. Otherwise "ask_back" is "".
"suggestion" is "" when the Rules answer the Question.

Then decide whether a picture would help, and which kind:
- "flowchart": a process over time: steps, phases, order of actions.
- "scene": physical things laid out on the table or board: where cards, pieces, players, enemies go.
- "anatomy": the parts of ONE physical thing (a card, a board).
- "grid": a comparison of a few things across the same attributes.
- "none": a yes/no, a single fact, or a picture would add nothing.
If the Member asks for a drawing, honour it. "brief": one sentence saying exactly what the picture must show.

Rules:
{rb}"""

def stream_chat(messages, fmt, num_predict=700):
    body = {'model': MODEL, 'messages': messages, 'stream': True, 'think': False, 'format': fmt,
            'options': {'temperature': 0.2, 'num_ctx': 8192, 'num_predict': num_predict}, 'keep_alive': '30m'}
    t0 = time.time(); first_tok = first_words = None; buf = ''; final = {}
    with post('/api/chat', body) as r:
        for line in r:
            ev = json.loads(line)
            piece = ev.get('message', {}).get('content', '')
            if piece and first_tok is None: first_tok = time.time() - t0
            buf += piece
            if first_words is None:
                m = re.search(r'"answer"\s*:\s*"(.)', buf)
                if m: first_words = time.time() - t0
            if ev.get('done'): final = ev
    return buf, {'first_token_s': first_tok, 'first_words_s': first_words, 'total_s': time.time() - t0,
                 'prompt_tokens': final.get('prompt_eval_count'), 'out_tokens': final.get('eval_count'),
                 'load_s': (final.get('load_duration') or 0) / 1e9}

# ---------- sketch call (port of prototype/sketch-thread/src/model.ts) ----------
COLORS = ['grey', 'blue', 'light-blue', 'green', 'light-green', 'red', 'light-red', 'orange', 'yellow', 'violet', 'light-violet']
OBJ = ['card', 'pile', 'player_mat', 'enemy', 'boss', 'token', 'die', 'figure', 'board', 'warrior', 'building', 'clearing', 'note']
scene_obj = {'type': 'object', 'required': ['type', 'label'], 'properties': {'type': {'type': 'string', 'enum': OBJ}, 'label': {'type': 'string'}, 'color': {'type': 'string', 'enum': COLORS}, 'count': {'type': 'integer'}}}
SCHEMAS = {
 'flowchart': {'type': 'object', 'required': ['title', 'phases', 'repeats'], 'properties': {'title': {'type': 'string'}, 'phases': {'type': 'array', 'items': {'type': 'object', 'required': ['name', 'steps'], 'properties': {'name': {'type': 'string'}, 'steps': {'type': 'array', 'items': {'type': 'object', 'required': ['label'], 'properties': {'label': {'type': 'string'}, 'decision': {'type': 'boolean'}, 'if_yes_go_to': {'type': 'string'}}}}}}}, 'repeats': {'type': 'string'}, 'ends_when': {'type': 'string'}}},
 'scene': {'type': 'object', 'required': ['plan', 'title', 'rows'], 'properties': {'plan': {'type': 'string'}, 'title': {'type': 'string'}, 'rows': {'type': 'array', 'items': {'type': 'object', 'required': ['label', 'objects'], 'properties': {'label': {'type': 'string'}, 'objects': {'type': 'array', 'items': scene_obj}}}}, 'side': {'type': 'object', 'properties': {'position': {'type': 'string', 'enum': ['left', 'right']}, 'label': {'type': 'string'}, 'objects': {'type': 'array', 'items': scene_obj}}}, 'arrows': {'type': 'array', 'items': {'type': 'object', 'required': ['from', 'to'], 'properties': {'from': {'type': 'string'}, 'to': {'type': 'string'}, 'label': {'type': 'string'}}}}}},
 'anatomy': {'type': 'object', 'required': ['title', 'object', 'parts'], 'properties': {'title': {'type': 'string'}, 'object': {'type': 'string'}, 'parts': {'type': 'array', 'items': {'type': 'object', 'required': ['label', 'region', 'note'], 'properties': {'label': {'type': 'string'}, 'region': {'type': 'string', 'enum': ['top-left', 'top', 'top-right', 'upper-middle', 'middle', 'lower-middle', 'bottom-left', 'bottom', 'bottom-right']}, 'note': {'type': 'string'}}}}}},
 'grid': {'type': 'object', 'required': ['title', 'columns', 'rows'], 'properties': {'title': {'type': 'string'}, 'columns': {'type': 'array', 'items': {'type': 'string'}}, 'rows': {'type': 'array', 'items': {'type': 'array', 'items': {'type': 'string'}}}}},
}
GUIDE = {
 'flowchart': 'Draw a flowchart as phases in order, each with its steps in order (2-5 steps each, labels under 6 words, the Rules\' own wording). Don\'t repeat the phase name as a step. Use "decision" only for a real yes/no question in the Rules. "repeats": the phase it loops back to if the process repeats. "ends_when": what ends it, if the Rules say.',
 'scene': 'First write "plan": list each placement the Rules state that matters for the brief. Then draw exactly that plan, as it looks on the table, using game objects, not boxes. Put objects in "rows" from the far side of the table (top) to the near side (bottom). Use "count" for repeats instead of listing copies. Use the exact numbers in the brief. Only draw what the brief is about.',
 'anatomy': 'Label the parts of the object. For each part, the region where it sits on the object and a short note (under 8 words) of what it tells you. Only parts the Rules name. If the Rules don\'t say where a part sits, pick the most likely region and say "position not stated" in the note.',
 'grid': 'Make a small comparison table: 2-5 columns, 2-8 rows, cells under 8 words. First column names the things compared.',
}
def sketch(game, kind, brief, question, ctx):
    rb = '\n\n'.join(f"{r['label']}\n{r['text'].strip()}" for r in ctx)
    sysm = f"You draw a Sketch for a board game group's chat: a picture that goes under an answer about {GAME_NAME[game]}.\n{GUIDE[kind]}\nBe faithful to the Rules below; never add things they don't say.\n\nRules:\n{rb}"
    raw, st = stream_chat([{'role': 'system', 'content': sysm}, {'role': 'user', 'content': f'Question: {question}\nWhat to draw: {brief}'}], SCHEMAS[kind], num_predict=900)
    try: parsed = json.loads(raw)
    except Exception: parsed = None
    return parsed, raw, st

# ---------- run ----------
def cite_ok(groups, cited_ids):
    return all(any(i in g for i in cited_ids) for g in groups) if groups else None

done = {json.loads(l)['id'] for l in open(OUT)} if os.path.exists(OUT) else set()
history = {}  # qid -> (question, answer) for Threads
for q in qs:
    if ONLY and q['id'] not in ONLY: continue
    prev = history.get(q['thread']) if q['thread'] else None
    if q['id'] in done:
        rec = json.loads([l for l in open(OUT) if json.loads(l)['id'] == q['id']][0])
        history[q['id']] = (q['question'], rec['parsed']['answer'] if rec.get('parsed') else '')
        continue
    query = (prev[0] + ' ' + q['question']) if prev else q['question']
    ctx, rt = retrieve(q['game'], query)
    if SPLIT:  # static instructions first (KV prefix reused across Questions), Rules after
        sp = system_prompt(q['game'], ctx); head, rb = sp.split('\nRules:\n', 1)
        msgs = [{'role': 'system', 'content': head}]
        if prev: msgs += [{'role': 'user', 'content': prev[0]}, {'role': 'assistant', 'content': prev[1]}]
        msgs.append({'role': 'user', 'content': f"Rules:\n{rb}\n\nQuestion: {q['question']}"})
    else:
        msgs = [{'role': 'system', 'content': system_prompt(q['game'], ctx)}]
        if prev: msgs += [{'role': 'user', 'content': prev[0]}, {'role': 'assistant', 'content': prev[1]}]
        msgs.append({'role': 'user', 'content': q['question']})
    raw, st = stream_chat(msgs, answer_schema(len(ctx)))
    try: parsed = json.loads(raw)
    except Exception: parsed = None
    cited_ids = []
    if parsed:
        cited_ids = [ctx[n - 1]['id'] for n in parsed.get('cited', []) if isinstance(n, int) and 1 <= n <= len(ctx)]
    rec = {'id': q['id'], 'model': MODEL, 'retrieval_s': round(rt, 2), **{k: (round(v, 2) if isinstance(v, float) else v) for k, v in st.items()},
           'context': [r['id'] for r in ctx], 'context_labels': [r['label'] for r in ctx],
           'gold_in_context': cite_ok(q['cite_groups'], [r['id'] for r in ctx]),
           'parsed': parsed, 'raw': None if parsed else raw, 'cited_ids': cited_ids,
           'cited_labels': [next(r['label'] for r in ctx if r['id'] == i) for i in cited_ids],
           'cite_ok': cite_ok(q['cite_groups'], cited_ids) if q['answerable'] else None}
    if q['sketch'] and parsed:
        kind = parsed['visual']['kind']
        rec['sketch_kind_chosen'] = kind; rec['sketch_kind_expected'] = q['sketch_kind']
        if kind != 'none':
            sk, skraw, skst = sketch(q['game'], kind, parsed['visual']['brief'], q['question'], ctx)
            rec['sketch'] = sk; rec['sketch_raw'] = None if sk else skraw; rec['sketch_s'] = round(skst['total_s'], 2)
    history[q['id']] = (q['question'], parsed['answer'] if parsed else '')
    with open(OUT, 'a') as f: f.write(json.dumps(rec, ensure_ascii=False) + '\n')
    a = (parsed or {}).get('answer', raw)[:90].replace('\n', ' ')
    print(f"{q['id']:5} ret={rt:4.1f}s fw={st['first_words_s'] or -1:5.1f}s tot={st['total_s']:5.1f}s ans={(parsed or {}).get('answerable')} cite={rec['cite_ok']} | {a}", flush=True)

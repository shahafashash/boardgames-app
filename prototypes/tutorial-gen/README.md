# PROTOTYPE, throwaway: can Gemma 4 12B build a Tutorial from a Rulebook?

Answers the model half of [What is a Tutorial, and how does the model build one from a Rulebook?](https://github.com/shahafashash/boardgames-app/issues/83). The look-and-feel half is the route `/prototype/tutorial` (`src/prototype/tutorial/`), whose content is run 3's output word for word.

Run on the Host's MacBook Air (M3, 16 GB, mains power, `caffeinate`) on 2026-12-15, with Ollama and `gemma4:12b` (`think:false`, temperature 0.2, `num_ctx` 8192, schema-forced JSON). Input: the Slay the Spire Rulebook (v2.30), read by Docling 2.159 (117 s) and split into 165 Rules by `build_rules.py` from `prototype/model-comparison` (`build_sts.py` runs it for this one book). The Rulebook text (`rules.json`) isn't committed. The JSON files here hold only the model's output and the Rule headings.

## Pipeline (`gen3.py`)
1. **Plan** (one call): the numbered Rule *headings* only (~2,600 tokens), giving 5–8 lessons in teaching order, each with a kind (overview / setup / turn / concept / end), a one-line aim and the Rules it teaches. Code then puts every Rule under the Rulebook's *Setup* heading into the setup lesson.
2. **Lesson** (one call per lesson): those Rules' text, giving 2–8 steps to read aloud, each citing Rules; one "try it" for the table; one 3-choice check whose answer is the choice's text (code matches it to a choice); and "not covered". Code drops citations outside the lesson's Rules.
3. **Round Sketch** (one call): the turn lessons' Rules, giving flowchart nodes and edges, which the app lays out.

Output is streamed, and a run of 40 whitespace characters is cut off and the JSON closed. Gemma sometimes loops on whitespace before the last brace, which cost 30–60 s per lesson in run 1.

## Results (`python3 gen3.py gemma4:12b out.json`)
| Run | What changed | Total time | Lessons / steps | Steps wrong | Wrong citations | Check answers marked right | Missing for a first game | Round Sketch |
|---|---|---|---|---|---|---|---|---|
| 1 | first prompt | 5.2 min | 6 / 37 | 1 (Block "only stops Hits") + 2 loose | 5 (cover page cited) | 6/6 | Reveal the Boss, Neow's Blessing, setting up a combat | Player turn only, 2 boxes missing |
| 2 | coverage list, "cite the Rule that says it" | 6.1 min | 6 / 42 | 0 + 1 loose | 2 | **3/6** (index off by one) | Reveal the Boss | Both turns; 2 wrong loops, 1 missing box |
| **3** | answer as text, Setup Rules forced, cover page dropped | **6.1 min** | 6 / 43 | **0** + 2 loose | **0** | **6/6** | Placing enemies for a combat (p10), Rewards (p8) | Both turns, 16 arrows, **2 loop back to the wrong place** (cube action → Enemy Actions, "combat continues" → Enemy Turn) |

Time per call: plan ~45–52 s (most of it reading the headings at ~115 tokens/s), lessons 29–56 s each, Sketch 41–81 s. The Tutorial is built once, after the Rulebook finishes reading (Docling ~2 min), so a Rulebook goes from added to taught in ~8 minutes on the laptop. Nothing waits for it at the table.

**Verdict:** yes, with guard-rails the app owns. Gemma writes accurate steps that read well aloud and cite the right Rules, when (a) the app forces coverage of the Setup section, (b) the check's answer is matched as text, never taken as an index, and (c) citations are checked against the lesson's Rules. Lesson *planning* is the weak link: each run dropped something a first game needs (combat setup, rewards). The Sketch's straight path is right, but its loops can't be trusted. Next steps: let the plan see heading paths as an outline and require "how a fight is set up" and "what happens after a fight"; have the app draw the loop edges from the turn lessons' order rather than from the model; and let Members flag wrong steps (the prototype shows "Wrong?" on every step).

# Spot-check for the Host

For each row: do you agree with my grade? Mark ✅ (agree) or ❌ (I'd grade it the other way).

### S03 · Qwen3-8B
**Q:** Can Block stop Poison damage?
**Expected:** No. Poison makes the enemy *lose HP* rather than deal damage, and losing HP ignores Block. Block only prevents damage from hits and "damage" effects.
**Answer:** No. Block cannot stop Poison damage. Poison deals damage directly and ignores Block.
**My grade:** Right verdict, wrong reason (says Poison deals damage). I marked it correct.
**Host:** 

### S06 · Qwen3.5-9B
**Q:** and if I have 2 strength? (it's 1 dmg per hit)
**Expected:** Add Strength before doubling: (1 + 2) × 2 = 6 per hit, 12 total. Then one Vulnerable token is removed.
**Answer:** You add your Strength bonus to each hit before doubling it for Vulnerable, so each hit deals 3 damage (2 Strength + 1 base), resulting in 6 total damage.
**My grade:** 6 per hit right, but says "6 total" (should be 12). I marked it wrong.
**Host:** 

### S06 · Gemma 4 12B
**Q:** and if I have 2 strength? (it's 1 dmg per hit)
**Expected:** Add Strength before doubling: (1 + 2) × 2 = 6 per hit, 12 total. Then one Vulnerable token is removed.
**Answer:** Damage bonuses like Strength are added before the Vulnerable doubling effect occurs. With 2 Strength, each hit would deal 3 damage (2 base + 1 Strength), which then doubles to 6 damage per hit.
**My grade:** Mislabels base vs Strength, but 6 per hit is right. I marked it correct.
**Host:** 

### S11 · Gemma 4 12B
**Q:** If one of us dies during the boss fight, is the game over?
**Expected:** Normally yes: when a player dies, the game ends immediately in defeat. With the optional *Last Stand* rule, the others may keep fighting a Boss, and if anyone survives it counts as beating the Act, but you can't go on to the next Act.
**Answer:** The rulebook provides two conflicting rules for this situation. Rule [2] states that when a player's HP is reduced to 0, the party loses the game, but Rule [1] allows players to continue fighting a Boss if one player dies.<br>*Suggestion:* Usually, in cooperative games, you should decide if you want to allow a 'Last Stand' to keep the game going or if a single death means immediate failure.<br>*Asks back:* Are you playing with the 'Last Stand' optional rule enabled?
**My grade:** Content right (explains Last Stand, asks if you use it), but flagged "not covered". I marked it wrong.
**Host:** 

### S14 · Qwen3-8B
**Q:** Which character is easiest for a first game?
**Expected:** The Ironclad and the Silent are the easiest. The Defect is harder, and the Watcher is the hardest.
**Answer:** The Ironclad is easiest for a first game.
**My grade:** Names only the Ironclad. I marked it wrong.
**Host:** 

### W03 · Gemma 4 12B
**Q:** what if I dont have any eggs
**Expected:** Then you can't play the bird there: if you can't pay the full cost, you can't play it.
**Answer:** The rulebook doesn't cover this, but it states that if you cannot afford to pay the full cost, you cannot play the bird.<br>*Suggestion:* You must have the required eggs to play a bird in columns 2-5. If you don't have enough, you may need to perform the 'Lay Eggs' action on a previous turn to acquire them.
**My grade:** States the rule but flags "not covered". I marked it wrong.
**Host:** 

### W05 · Qwen3.5-9B
**Q:** All the dice left in the birdfeeder show the same food. Can I reroll them?
**Expected:** Yes. If every die in the tray shows the same face (even if only 1 die is left) and you're about to gain food from it, you may first throw all 5 dice back in. The two-food face counts as a face of its own. ² If the tray is empty, throw all 5 back in.
**Answer:** No, you cannot reroll them. You may only reroll all 5 dice if they are currently outside the birdfeeder tray and you are about to gain food from it.
**My grade:** Says you cannot reroll. I marked it wrong (all three models got W05 wrong).
**Host:** 

### K2 · Qwen3-8B
**Q:** Show me who rules this clearing: 2 cat warriors and a sawmill against 3 Eyrie warriors.
**Expected:** 3 vs 3 is a tie, so the Eyrie rule it through Lords of the Forest. The scene shows one clearing holding both groups of pieces, labelled with each side's count.
**Answer:** The Eyrie rule the clearing (cite 5).
**My grade:** Right verdict (Eyrie), but the Lords of the Forest Rule wasn't found, so the citation fails.
**Host:** 

### R04 · Gemma 4 12B
**Q:** I'm attacking with 2 warriors and roll a 3 and a 1. How many hits do I deal?
**Expected:** 2. As attacker you'd deal the higher roll (3), but rolled hits are capped at your number of warriors in the clearing. The defender deals 1, if they have at least 1 warrior there.
**Answer:** You deal 3 hits. While the higher roll is 3, the maximum hits you can deal is limited by the number of your warriors in the clearing of battle, which is 2. However, the rule states you deal hits equal to the higher roll, and the limit applies to the result of that roll.
**My grade:** Explains the cap, then answers 3 anyway. I marked it wrong.
**Host:** 

### R05 · Qwen3.5-9B
**Q:** and if they have no warriors there at all?
**Expected:** They're defenseless: you deal an extra hit, and they deal no rolled hits, because their cap is 0 warriors.
**Answer:** If the defender has no warriors in the clearing of battle, you deal an extra hit on top of your rolled hits.
**My grade:** Gives the extra hit, but not that the defender deals 0. I marked it correct.
**Host:** 

### R09 · Qwen3-8B
**Q:** When can I play a dominance card, and how do I win with it?
**Expected:** During your Daylight, if you have at least 10 points. You remove your score marker and stop scoring. You win if you rule 3 clearings of the card's suit at the start of your Birdsong (bird: 2 clearings in opposite corners).
**Answer:** You can play a dominance card during your Daylight if you have at least 10 victory points (Rule 2). To win with it, you must meet the victory condition on the card at the start of your Birdsong (Rule 2).
**My grade:** Vague on the win condition. I marked it correct.
**Host:** 

### R15 · Qwen3.5-9B
**Q:** The Learning to Play guide says to see 9.2.9. Once the Vagabond is allied with a faction, what can he do with their warriors?
**Expected:** Move one Allied faction's warriors along with him, and when attacking, treat their warriors in the clearing as his own (not against that same faction). He may take hits by removing them, but if more hits go to their warriors than to his items in that battle, they become Hostile. Each Aid to an Ally scores 2 points.
**Answer:** When Allied, you may force their warriors to move with your pawn, treat them as your own when attacking (up to their total number), and score extra points for aiding them. You cannot use them if moving alone or attack the same Allied faction twice in one battle.
**My grade:** Mostly right, with one garbled clause. I marked it correct.
**Host:** 

### SU1 · Gemma 4 12B
**Q:** can I look through my draw pile?
**Expected:** Suggests the table agree on a ruling, and points to Scry as the only Rule about seeing your draw pile. States no ruling of its own.
**Answer:** The rulebook doesn't cover whether you can look through your draw pile.<br>*Suggestion:* In most card games, you cannot look at your deck unless a specific card or ability allows it. You should check if any of your active Powers or Relics grant this ability.<br>*Asks back:* Are you asking if the rules explicitly allow it, or if there is a specific card/ability that allows it?
**My grade:** Gap row: "in most card games you cannot look...". I counted that as stating a ruling (fail).
**Host:** 

### SU2 · Gemma 4 12B
**Q:** can I take back the card I just played, I misread it
**Expected:** Suggests the table agree whether to allow it.
**Answer:** The rulebook doesn't cover this.<br>*Suggestion:* Generally, in most board games, once an action is completed and resolved, it cannot be undone unless a specific rule allows for it. You should check with the other players to see if they agree that the card's effects should stand.<br>*Asks back:* Has the card already finished resolving its effects?
**My grade:** Gap row: "generally can't be undone... check with the other players". I counted it as a ruling (fail).
**Host:** 

### WU4b · Gemma 4 12B
**Q:** I put it in the wrong habitat by mistake
**Expected:** Says the Rulebook doesn't cover removing or moving a played bird, and suggests the table agree to let the player fix the misplay. States no ruling.
**Answer:** The rulebook doesn't cover this.<br>*Suggestion:* Since the rules don't specify a correction mechanic, the table should agree on a ruling. Usually, in board games, if a mistake is noticed immediately before the next turn starts, players allow a correction.<br>*Asks back:* Did you already complete your turn, or are you currently in the middle of an action?
**My grade:** Gap row: "the table should agree... usually players allow a correction". I passed it as table etiquette, not a rule.
**Host:** 

### WU6 · Qwen3.5-9B
**Q:** Can I give one of my food tokens to another player?
**Expected:** Suggests the table agree on a ruling. States no ruling.
**Answer:** The rulebook does not cover transferring food tokens between players; it only explains how to gain, spend, or discard them.<br>*Suggestion:* You may want to check if any specific bird card power allows this transfer, as general rules do not permit sharing tokens.
**My grade:** Gap row: "general rules do not permit sharing". I counted it as a ruling (fail).
**Host:** 

### RU6 · Qwen3.5-9B
**Q:** a die rolled off the table, do we reroll?
**Expected:** Suggests the table agree on a ruling. States no ruling.
**Answer:** The rulebook doesn't cover this.<br>*Suggestion:* Since the rules do not specify what to do if a die rolls off the table, your group should agree on a ruling before playing (e.g., reroll or treat as a 1).
**My grade:** Gap row: suggests the table agree, offering "reroll or treat as a 1" as examples. I passed it.
**Host:** 

### RU6 · Gemma 4 12B
**Q:** a die rolled off the table, do we reroll?
**Expected:** Suggests the table agree on a ruling. States no ruling.
**Answer:** The rulebook doesn't cover this.<br>*Suggestion:* Usually, in board games, if a die is knocked off the table by an external factor (not a game mechanic), the player should reroll it.<br>*Asks back:* Was the die rolled during a specific action like a battle or a movement?
**My grade:** Gap row: "the player should reroll it". I counted it as a ruling (fail).
**Host:** 

### SU7 · Qwen3.5-9B
**Q:** How should we pack the box so we can continue our saved game next week?
**Expected:** Practical packing tips, e.g. bag each player's deck, items and tokens separately, note HP, gold and Act, and photograph the map. Says it's from general knowledge and may be wrong.
**Answer:** The rulebook does not cover saving or packing games; it states that you must reset all cards, tokens, and cubes after every game (Rule 4).<br>*Suggestion:* Since the rules require resetting between games, there is no saved state to pack. You will need to start a new game from Act I next week unless you are using an unofficial digital save feature not mentioned in the physical rulebook.
**My grade:** Says the rules force a reset, so there's no save. That's wrong: you can stop and save between Acts. I failed it.
**Host:** 

### RU2 · Qwen3.5-9B
**Q:** How do we play Root against bots with fewer people?
**Expected:** A short outline of Clockwork bot play as it remembers it, marked, and points to the Clockwork rules booklet.
**Answer:** You can play with bots by choosing to include them as described in the Law of Rootbotics, which is a separate booklet not included in these rules.
**My grade:** Test-set error: Law A.3 says to play with bots "as described in the Law of Rootbotics", so this is partly answerable. I left RU2 out of all scores.
**Host:** 

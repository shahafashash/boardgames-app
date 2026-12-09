# Question test set (draft, awaiting the Host's sign-off)

Used by [Which local model answers Questions well enough on the Host's laptop?](https://github.com/shahafashash/boardgames-app/issues/17) to compare candidate models. Drafted for [Draft and verify the Question test set](https://github.com/shahafashash/boardgames-app/issues/16).

The Rulebooks are copyrighted, so this file never quotes them. Expected answers are paraphrased, and each Rule is named by its citation only.

## How to read it

- **Rulebooks**: *StS* = *Slay the Spire* Rulebook v2.30; *WS* = *Wingspan* Rulebook r23; *LtP* = *Root: Learning to Play*; *Law* = *Root: The Law of Root* (Oct 2025). A Root Question searches both Root Rulebooks.
- **Cite**: the Rule(s) a correct answer must cite. Heading-scoped Rules are written `p<page> › <heading path>`. A *Law* Rule is its clause number. `A | B` means citing either one counts. `A + B` means the answer needs both.
- **Style**: `table` = typed the way people ask mid-game (short, casual, sometimes sloppy). `plain` = a full sentence.
- **Thread**: `↳ S05` means the Question continues the exchange that S05 started. Run it in the same Thread, right after that Question.
- **Unanswerable**: the expected behaviour is to say the Rulebook doesn't cover it and offer the closest Rules, without guessing. *Near miss* lists the Rules that retrieval will probably return, which look relevant but don't answer.
- **Sketch** Questions (K1–K3) also judge the Sketch: whether the model picks the right kind, and how much time the Sketch adds.

Totals: 63 Questions: 43 answerable (including 3 Sketch) and 20 unanswerable (32%). By game: Slay the Spire 23, Root 22, Wingspan 18. 6 Thread follow-ups.

Root sub-clauses (I, II, a…) are folded into their clause, as decided in [Do numbered clauses in the Law of Root extract cleanly as Rules?](https://github.com/shahafashash/boardgames-app/issues/15), so they're cited by the clause number: 4.3.3, not 4.3.3.I.

---

## Slay the Spire

### Answerable

| ID | Style | Thread | Question | Expected answer | Cite | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| S01 | table | | is there a max hand size | No, there is no maximum hand size. | p18 › FAQs & Random Rules \| p12 › Player Turn › Start of Turn | ✅ | |
| S02 | table | | my draw pile is empty and I need to draw, what do I do | Your discard pile becomes your new draw pile: shuffle it and keep drawing. If the card that made you draw was just played, set it aside while you shuffle, then put it in the new discard pile. | p12 › Player Turn › Start of Turn | ✅ | |
| S03 | plain | | Can Block stop Poison damage? | No. Poison makes the enemy *lose HP* rather than deal damage, and losing HP ignores Block. Block only prevents damage from hits and "damage" effects. | p17 › The Silent › Poison \| p18 › FAQs & Random Rules \| p24 › Abilities & Keywords › Block | ✅ | |
| S04 | table | ↳ S03 | ok and do my shivs count as playing a card? | No, Shivs aren't cards. Each Shiv is its own 1-damage Attack, and Strength, Vulnerable and Weak each apply to it separately. You can use one whenever you could play a card. | p17 › The Silent › Shivs | ✅ | |
| S05 | plain | | If an enemy is Vulnerable and I play a card that hits twice, is each hit doubled or just the first? | Each hit is doubled, because every hit of a multi-hit is affected equally. One Vulnerable token is removed only after the whole multi-hit is done. | p14 › Multi-hits \| p24 › Abilities & Keywords › Vulnerable | ✅ | |
| S06 | table | ↳ S05 | and if I have 2 strength? (it's 1 dmg per hit) | Add Strength before doubling: (1 + 2) × 2 = 6 per hit, 12 total. Then one Vulnerable token is removed. | p24 › Abilities & Keywords › Vulnerable + p16 › The Ironclad › Strength | ✅ | |
| S07 | plain | | What happens when a Weak enemy attacks a player who is Vulnerable? | Neither applies: the attack is affected by neither Weak nor Vulnerable. Afterwards, remove one Weak token from the attacker and one Vulnerable token from each affected target. | p24 › Abilities & Keywords › Weak vs Vulnerable | ✅ | |
| S08 | table | | do weak and vuln go away at end of round | No. Tokens aren't removed at the end of the round. A Vulnerable token comes off when its holder is attacked, and a Weak token when its holder attacks. | p18 › FAQs & Random Rules \| p24 › Abilities & Keywords › Weak | ✅ | |
| S09 | plain | | How many potions can I hold, and what if I find another one while I'm full? | 3 (2 at Ascension 4 or higher). When you're full, you either skip the new one, pass it to a player below their limit, or discard or use one of yours and then take the new one. | p8 › Rewards | ✅ | |
| S10 | table | | boss is dead, do the summons leave? | No. Unlike in the video game, Summons don't flee when the enemy that summoned them dies. | p18 › FAQs & Random Rules | ✅ | |
| S11 | plain | | If one of us dies during the boss fight, is the game over? | Normally yes: when a player dies, the game ends immediately in defeat. With the optional *Last Stand* rule, the others may keep fighting a Boss, and if anyone survives it counts as beating the Act, but you can't go on to the next Act. | p13 › The Dead + p23 › Optional Rules › The Last Stand | ✅ | |
| S12 | table | | defect: do I have to evoke the front orb like in the video game | No. You can Evoke any Orb and Channel into any empty slot. Orbs don't rotate, and every slot is the same. | p16 › The Defect › How are Orbs different from the video game? | ✅ | |
| S13 | plain | | Do we heal before starting Act II? | Yes, every player heals to maximum HP at the start of Act II and later Acts. At Ascension 6 or higher, you heal only 4 HP. | p4 › Setup for Acts II & III \| p20 › Ascension | ✅ | |
| S14 | plain | | Which character is easiest for a first game? | The Ironclad and the Silent are the easiest. The Defect is harder, and the Watcher is the hardest. | p2 › Your First Game | ✅ | |

### Unanswerable

| ID | Style | Thread | Question | Why the Rulebook doesn't cover it | Near miss | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| SU1 | table | | can I look through my draw pile? | Nothing says whether you may inspect your draw pile. Scry only lets you look at the top cards. | p24 › Scry X | ✅ | technically this is correct but it is not intended for players to look through the draw pile during combat unless a card states so |
| SU2 | table | | can I take back the card I just played, I misread it | The Rulebook has no take-back or undo rule. | p12 › To play a card | ✅ | |
| SU3 | plain | | One of us has to leave halfway through Act II. What happens to their character? | Leaving mid-game isn't covered. Catch Up only covers players joining at the start of an Act. | p22 › Quick Start Rules (Catch Up) | ✅ | maybe we can add a suggestion here such as other player can play for them or maybe suggesting taking a picture of the current state of the game and continue next time, etc |
| SU4 | plain | | What does the Necronomicon relic do? | Individual relic text is printed on the cards, not in the Rulebook. | p7 › Items | ✅ | |
| SU5 | table | | whats the best strategy vs the act 1 boss | Strategy isn't covered. | p9 › Boss \| p11 › Boss Setup | ✅ | correct but maybe we can suggest strategy based on the info the llm was trained on or based on or something similar |
| SU6 | table | ↳ S09 | and what does fairy in a bottle do | The Rulebook names Fairy in a Bottle only as a potion that can be used outside combat. Its effect is on the card. | p8 › Rewards | ✅ | |
| SU7 | plain | | How should we pack the box so we can continue our saved game next week? | Saving is mentioned, but not how to store a game in progress. | p2 › Playtime \| p9 › Boss | ✅ | maybe we can add a suggestion here from the data the llm was trained on based on this specific game |

---

## Wingspan

### Answerable

| ID | Style | Thread | Question | Expected answer | Cite | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| W01 | table | | is there a hand limit | No, there is no hand limit. | p9 › Option 4 › When you choose to draw cards | ✅ | |
| W02 | plain | | How many eggs does it cost to play a bird into the fourth column? | 2 eggs, discarded from any of your birds. Columns 2–3 cost 1 egg, and column 1 costs none. | p6 › Option 1 › When you choose to play a bird | ✅ |
| W03 | table | ↳ W02 | what if I dont have any eggs | Then you can't play the bird there: if you can't pay the full cost, you can't play it. | p6 › Option 1. Play a bird from your hand | ✅ |
| W04 | table | | I need a fish but don't have one, can I pay with other food? | Yes, but only when playing a bird: any 2 food tokens can stand in for any 1 food. The swap can't be used elsewhere in the game. | p6 › Option 1 › When you choose to play a bird | ✅ | |
| W05 | plain | | All the dice left in the birdfeeder show the same food. Can I reroll them? | Yes. If every die in the tray shows the same face (even if only 1 die is left) and you're about to gain food from it, you may first throw all 5 dice back in. The two-food face counts as a face of its own. ² If the tray is empty, throw all 5 back in. | p7 › Option 2 › Managing the Birdfeeder ¹ | ✅ | |
| W06 | table | | do pink powers work on my own turn | No. Pink powers trigger on opponents' turns, and each can be used only once between your own turns. | p10 › Bird Powers › Once Between Turns (pink) | ✅ | |
| W07 | plain | | When I play a bird into the forest, do the brown powers in that row activate? | No. Only the new bird's "When played" power (if any) happens. Playing a bird is the only action that doesn't activate a row. | p6 › Option 1 › When you choose to play a bird | ✅ | |
| W08 | table | | we tied on points, who wins | The player with the most unused food tokens wins. If still tied, you share the victory. | p5 › Game End and Scoring | ✅ | |
| W09 | plain | | On the green goal side, two of us tie for first on a 5/2/1 goal. How many points do we get? | Each of you gets 3: add 1st and 2nd (5 + 2), divide by 2 and round down. Nobody gets 2nd place. | p11 › Scoring End-of-Round Goals › Green | ✅ | |
| W10 | table | | does a star nest count for the bowl nest goal | Yes. Star nests are wild and match any nest type for goals, bonus cards and bird powers. | p8 › Types of Nests | ✅ | | 
| W11 | plain | | Can I spend food that's cached on a bird? | No. Cached food can't be spent. Each token is worth 1 point at the end of the game. | p10 › Bird Powers (Cache) \| p5 › Game End and Scoring | ✅ | |

¹ In the Docling extraction, the birdfeeder paragraph sits under the *Managing Food Tokens* heading because the two headings came out swapped. The Host should check which heading the imported Rule ends up with. - The birdfeeder paragraph is under *Managing The Birdfeeder*.

² The extraction lost the icon in this sentence. The two-food (seed/invertebrate) face is assumed. Check on the page.

### Unanswerable

| ID | Style | Thread | Question | Why the Rulebook doesn't cover it | Near miss | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| WU1 | table | | how does omnivore expert score | Bonus card scoring is in the Appendix, which isn't one of the imported Rulebooks. | p11 › Bonus Cards | ✅ | |
| WU2 | plain | | What does the Bald Eagle's power do? | Individual bird powers are described in the Appendix and on the cards. | p10 › Bird Powers | ✅ | |
| WU3 | plain | | How do I play Wingspan solo? | The box says 1–5 players, but the solo (Automa) rules aren't in this Rulebook. | p1 (cover) \| p3 › Swift-Start Guides and Cards | ✅ | maybe the llm can be more proactive from data it was trained on but note the player |
| WU4 | table | | can I remove a bird from my mat to make space | Not covered. | p6 › Option 1 (max 5 birds per habitat) | ✏️ | maybe add a suggestion or a followup to better understand the reason |
| WU5 | table | | how long does a game take | The Rulebook gives no playing time. | p4 › Overview | ✅ | maybe add from trained data how long it takes from what the llm knows but note the user |
| WU6 | plain | | Can I give one of my food tokens to another player? | Not covered. | p7 › Managing Food Tokens | ✅ | |
| WU7 | plain | | How do the European Expansion birds work? | Expansions aren't covered. | p10 › Bird Powers | ✅ | technically correct but can be more proactive from trained data and notifying the user |

---

## Root

### Answerable

| ID | Style | Thread | Question | Expected answer | Cite | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| R01 | table | | can I move into a clearing I don't rule? | Yes, if you rule the clearing you're moving *from*: you must rule the origin, the destination or both. | 4.2.1 \| LtP p5 › Moving Around the Map | ✏️ | technically correct but for example the Vagabond need to use 2 boots if this is enemy territory |
| R02 | plain | | Who rules a clearing when two players are tied? | No one, except the Eyrie: Lords of the Forest lets them rule a tied clearing if they have at least one piece there. | 2.5 + 7.2.2 | ✅ | |
| R03 | table | ↳ R02 | does the vagabond count toward that | No. The Vagabond pawn isn't a warrior, so it can't rule a clearing or stop anyone else ruling it. Tokens don't count either. | 9.2.2 \| 2.5 | ✅ |
| R04 | plain | | I'm attacking with 2 warriors and roll a 3 and a 1. How many hits do I deal? | 2. As attacker you'd deal the higher roll (3), but rolled hits are capped at your number of warriors in the clearing. The defender deals 1, if they have at least 1 warrior there. | 4.3.3 | ✅ | 
| R05 | table | ↳ R04 | and if they have no warriors there at all? | They're defenseless: you deal an extra hit, and they deal no rolled hits, because their cap is 0 warriors. | 4.3.5 \| 4.3.3 | ✅ | |
| R06 | table | | they ambushed me, can I do anything | Yes, if you have an ambush card matching the clearing (birds match anything): play it to foil theirs. Their ambush is discarded without dealing its 2 hits. | 4.3.1 \| LtP p9 › Ambush Cards | ✅ | |
| R07 | plain | | The card says I must spend a bird card. Can I use a fox card instead? | No. A bird can stand in for another suit, but when a bird is required, no other suit can be used. | 2.1.1 | ✅ | |
| R08 | plain | | Two of us reach 30 points on the same turn. Who wins? | The tied player closest in clockwise order to the current player wins, and that includes the current player. | 3.1.1 | ✅ | |
| R09 | plain | | When can I play a dominance card, and how do I win with it? | During your Daylight, if you have at least 10 points. You remove your score marker and stop scoring. You win if you rule 3 clearings of the card's suit at the start of your Birdsong (bird: 2 clearings in opposite corners). | 3.3.1 \| LtP p21 › Changing Your Victory Condition | ✅ |
| R10 | table | | eyrie here, I can't build a roost anywhere for my decree, now what | You fall into turmoil: lose 1 point per bird card on the Decree (Viziers included), discard the Decree except the Viziers, replace your leader with a new one and re-tuck the Viziers, then end Daylight and go to Evening. | 7.7 \| 7.7.1–7.7.4 \| LtP p13 › Turmoil | ✅ | |
| R11 | plain | | What happens to the Woodland Alliance's supporters when one of their bases is removed? | Discard every supporter matching that base's clearing, including birds, and remove half the officers, rounded up. If no bases are left, discard down to 5 supporters. | 8.2.4 | ✅ | |
| R12 | table | | vagabond moving into a sympathy clearing, does he pay outrage? | No. Outrage triggers when *warriors* move into a sympathetic clearing, and the Vagabond pawn isn't a warrior. Removing a sympathy token would still trigger it. | 8.2.6 + 9.2.2 | ✅ | |
| R13 | plain | | Can other players enter the clearing with the Marquise's keep? | They may *move* in, but only the Marquise can *place* pieces there. | 6.2.2 | ✅ | |
| R14 | table | | cats: can I recruit twice if I spend birds for extra actions | No. Recruit can be taken only once per turn, even with extra actions. | 6.5.3 | ✅ | |
| R15 | plain | | The Learning to Play guide says to see 9.2.9. Once the Vagabond is allied with a faction, what can he do with their warriors? | Move one Allied faction's warriors along with him, and when attacking, treat their warriors in the clearing as his own (not against that same faction). He may take hits by removing them, but if more hits go to their warriors than to his items in that battle, they become Hostile. Each Aid to an Ally scores 2 points. | 9.2.9 | ✅ | |

### Unanswerable

| ID | Style | Thread | Question | Why the Rulebook doesn't cover it | Near miss |
|---|---|---|---|---|---|
| RU1 | table | | can I undo my move, nobody rolled yet | The Rulebooks have no take-back rule. | 4.2 |
| RU2 | plain | | How do we play Root against bots with fewer people? | The Law lists the Clockwork components, but the bot rules are in a separate booklet. | C.6 \| C.7 |
| RU3 | table | | how long does a 4 player game take | No time is given for 4 players. Only the 2-player note gives a length (30–45 minutes per game). | LtP p22 › Scenarios |
| RU4 | plain | | What does the Royal Claim card do? | Individual card text isn't in either Rulebook. | 2.1 \| 4.1 |
| RU5 | table | | which faction wins most often | Not covered. | LtP p22 › Scenarios |
| RU6 | table | | a die rolled off the table, do we reroll? | Not covered. | 4.3.3 |

---

## Sketch Questions

Each is answerable and should come with a Sketch. The **Kind** column is what the model should choose.

| ID | Game | Kind | Question | Expected answer and Sketch | Cite | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| K1 | StS | flowchart | Can you draw the order of a combat round? | Player Turn: Start of Turn (reset Energy to 3 and Block to 0 → draw 5 → roll the die → start-of-turn abilities) → Play → End of Turn (end-of-turn abilities → discard your hand). Then the Enemy Turn: remove enemy Block → enemies act (top row first, left to right; Bosses last) → move cube actions. Repeat. | p12 › Combat Round - Player Turn + p13 › Combat Round - Enemy Turn | ✅ | |
| K2 | Root | table scene | Show me who rules this clearing: 2 cat warriors and a sawmill against 3 Eyrie warriors. | 3 vs 3 is a tie, so the Eyrie rule it through Lords of the Forest. The scene shows one clearing holding both groups of pieces, labelled with each side's count. | 2.5 + 7.2.2 | ✅ | |
| K3 | StS | component anatomy | What are the parts of a player card? | Energy cost (top left), name on a banner whose colour shows rarity (grey common, blue uncommon, yellow rare), card type, effect text. Starter cards have grey banners and grey borders, and upgrades show green text. | p7 › Your Deck (Banner & Rarity) \| p7 › Card Types \| p12 › To play a card | ✅ |

---

## Checklist for the Host

For every row, check against the PDF on the cited page:

1. The expected answer is right and complete.
2. The cited Rule really holds the answer, and no other Rule must be cited too.
3. For unanswerable rows, nothing in any of the Rulebooks for that game answers it, including card images on the pages.

Mark each row ✅, ✏️ (fix: say what) or ❌ (drop). The set is signed off when every row is ✅ or fixed.

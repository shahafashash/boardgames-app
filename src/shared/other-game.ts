// Whether a Question names another Game of the Library than the one it is asked about.
import { words } from "./words.ts";

type Named = { id: number; name: string };

/** A name's words as they are compared: lower case, so "Wingspan's" is not "Wingspan". */
const tokens = (text: string) => words(text).map((word) => word.toLowerCase());

/** Whether `inner` is a run of words somewhere in `outer`. */
const within = (inner: string[], outer: string[]) => outer.some((_, from) => inner.every((word, i) => outer[from + i] === word));

/** What a Game answers to: its name, and what comes before a colon ("Everdell" for "Everdell: Pearlbrook"). */
const names = ({ name }: Named) => [...new Set([name, name.split(/:|\s[–—-]\s/)[0]!])].map(tokens).filter((own) => own.join("").length >= 3);

/**
 * The other Game a Question is about, when it names one and not this one: the longest name found.
 * Games whose names run into this Game's ("Catan" and "Catan Seafarers") never count.
 */
export function namesOtherGame(question: string, games: Named[], current: Named): Named | undefined {
  const asked = tokens(question);
  const mine = names(current);
  if (mine.some((own) => within(own, asked))) return undefined;
  let best: { game: Named; length: number } | undefined;
  for (const game of games) {
    if (game.id === current.id) continue;
    for (const own of names(game)) {
      const same = mine.some((one) => within(one, own) || within(own, one));
      if (same || !within(own, asked) || own.length <= (best?.length ?? 0)) continue;
      best = { game, length: own.length };
    }
  }
  return best?.game;
}

// Playing a Tutorial: one Member leads the table through the first round, everyone ticks each
// step, and only the leader moves the table on. A flag on a step stays with the Tutorial for the
// next group. `state(gameId, me)` is what the live topic "play:<gameId>" says to one Member.
import type { DatabaseSync } from "node:sqlite";
import type { Member, RosterMember } from "../../shared/members.ts";
import {
  inFirstRound,
  TONIGHT_MS,
  type Cite,
  type Flag,
  type PlayingNow,
  type PlayProblem,
  type PlayState,
  type TutorialRound,
} from "../../shared/play.ts";
import type { Tutorial } from "../../shared/tutorials.ts";
import type { Migration } from "../db.ts";

export const playMigrations: Migration[] = [
  {
    id: "tutorial-play-1",
    // A round, its ticks and the flags go with the Tutorial they were made on.
    sql: `
      CREATE TABLE tutorial_plays (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
        tutorial_id INTEGER NOT NULL REFERENCES tutorials(id) ON DELETE CASCADE,
        leader_id INTEGER NOT NULL, leader_name TEXT NOT NULL,
        started_at INTEGER NOT NULL, ended_at INTEGER,
        lesson INTEGER NOT NULL, checking INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE tutorial_ticks (
        play_id INTEGER NOT NULL REFERENCES tutorial_plays(id) ON DELETE CASCADE,
        lesson INTEGER NOT NULL, step INTEGER NOT NULL, member_id INTEGER NOT NULL, member_name TEXT NOT NULL,
        PRIMARY KEY (play_id, lesson, step, member_id)
      );
      CREATE TABLE tutorial_flags (
        tutorial_id INTEGER NOT NULL REFERENCES tutorials(id) ON DELETE CASCADE,
        lesson INTEGER NOT NULL, step INTEGER NOT NULL, member_id INTEGER NOT NULL, member_name TEXT NOT NULL,
        PRIMARY KEY (tutorial_id, lesson, step, member_id)
      );
    `,
  },
];

export type Refusal = PlayProblem["problem"];

type Plays = {
  tutorials: {
    of: (gameId: number) => Tutorial | null;
    idOf: (gameId: number) => number | null;
  };
  /** Every Member with how many devices are signed in. */
  roster: () => Pick<RosterMember, "id" | "name" | "devices">[];
  nameOf: (gameId: number) => string | undefined;
  /** A Game's Rules with the heading and page each is cited by. */
  rulesOf: (gameId: number) => Cite[];
  changed: () => void;
};

type Row = {
  id: number;
  game_id: number;
  tutorial_id: number;
  leader_id: number;
  leader_name: string;
  started_at: number;
  ended_at: number | null;
  lesson: number;
  checking: number;
};

export function openPlay(
  db: DatabaseSync,
  now: () => Date,
  { tutorials, roster, nameOf, rulesOf, changed }: Plays,
) {
  /** A Tutorial's Rules never change while it stands, so they are looked up once. */
  const cited = new Map<number, Cite[]>();

  const tonight = (row: Row) => now().getTime() - row.started_at < TONIGHT_MS;
  const openRow = (): Row | undefined => {
    const row = db
      .prepare(
        "SELECT * FROM tutorial_plays WHERE ended_at IS NULL ORDER BY id DESC LIMIT 1",
      )
      .get() as Row | undefined;
    return row && tonight(row) ? row : undefined;
  };
  const byId = (id: number) =>
    db.prepare("SELECT * FROM tutorial_plays WHERE id = ?").get(id) as
      Row | undefined;
  const lastRow = (gameId: number) =>
    db
      .prepare(
        "SELECT * FROM tutorial_plays WHERE game_id = ? AND ended_at IS NOT NULL ORDER BY id DESC LIMIT 1",
      )
      .get(gameId) as Row | undefined;
  const iso = (at: number) => new Date(at).toISOString();

  /** The lessons of the first round, by index. */
  const roundOf = (tutorial: Tutorial) =>
    tutorial.lessons.flatMap((lesson, i) => (inFirstRound(lesson) ? [i] : []));

  /** The open round, with the Tutorial it is played from. Null once that has changed under it. */
  function open(id: number) {
    const row = byId(id);
    if (!row || row.ended_at !== null || !tonight(row)) return null;
    const tutorial = tutorials.of(row.game_id);
    return tutorial?.state === "ready" ? { row, tutorial } : null;
  }

  function view(row: Row, tutorial: Tutorial): TutorialRound {
    const ticks = db
      .prepare(
        "SELECT lesson, step, member_id, member_name FROM tutorial_ticks WHERE play_id = ? ORDER BY lesson, step, rowid",
      )
      .all(row.id);
    const table = new Map<number, Member>();
    for (const member of roster())
      if (member.devices > 0)
        table.set(member.id, { id: member.id, name: member.name });
    table.set(row.leader_id, { id: row.leader_id, name: row.leader_name });
    for (const tick of ticks)
      table.set(Number(tick.member_id), {
        id: Number(tick.member_id),
        name: String(tick.member_name),
      });
    const grouped = new Map<
      string,
      { lesson: number; step: number; by: number[] }
    >();
    for (const tick of ticks) {
      const key = `${tick.lesson}.${tick.step}`;
      const found = grouped.get(key) ?? {
        lesson: Number(tick.lesson),
        step: Number(tick.step),
        by: [],
      };
      found.by.push(Number(tick.member_id));
      grouped.set(key, found);
    }
    return {
      id: row.id,
      leader: { id: row.leader_id, name: row.leader_name },
      startedAt: iso(row.started_at),
      endedAt: row.ended_at === null ? null : iso(row.ended_at),
      at: { lesson: row.lesson, checking: row.checking === 1 },
      round: roundOf(tutorial),
      table: [...table.values()],
      ticks: [...grouped.values()],
    };
  }

  const flagsOf = (gameId: number, me: Member): Flag[] => {
    const tutorialId = tutorials.idOf(gameId);
    if (tutorialId === null) return [];
    const found = new Map<string, Flag>();
    for (const row of db
      .prepare(
        "SELECT lesson, step, member_id, member_name FROM tutorial_flags WHERE tutorial_id = ? ORDER BY lesson, step, rowid",
      )
      .all(tutorialId)) {
      const key = `${row.lesson}.${row.step}`;
      const flag = found.get(key) ?? {
        lesson: Number(row.lesson),
        step: Number(row.step),
        by: [],
        mine: false,
      };
      flag.by.push(String(row.member_name));
      if (Number(row.member_id) === me.id) flag.mine = true;
      found.set(key, flag);
    }
    return [...found.values()];
  };

  /** Changes the open round `id`, or says why not. `leader` is the Member when only they may. */
  function move(
    id: number,
    leader: Member | null,
    change: (row: Row, tutorial: Tutorial) => Refusal | null,
  ): Refusal | null {
    const found = open(id);
    if (!found) return "tutorial-gone";
    if (leader && leader.id !== found.row.leader_id) return "not-the-leader";
    const refused = change(found.row, found.tutorial);
    if (!refused) changed();
    return refused;
  }

  return {
    /** The round at the table, from the top: the leader's own open round of the Game is begun again. */
    start(gameId: number, leader: Member): Refusal | null {
      const tutorial = tutorials.of(gameId);
      const round = tutorial?.state === "ready" ? roundOf(tutorial) : [];
      if (!tutorial || !round.length) return "no-round";
      const row = openRow();
      if (row && !(row.game_id === gameId && row.leader_id === leader.id))
        return "tutorial-open";
      if (row)
        db.prepare("UPDATE tutorial_plays SET ended_at = ? WHERE id = ?").run(
          now().getTime(),
          row.id,
        );
      db.prepare(
        "INSERT INTO tutorial_plays (game_id, tutorial_id, leader_id, leader_name, started_at, lesson) VALUES (?, ?, ?, ?, ?, ?)",
      ).run(
        gameId,
        tutorials.idOf(gameId)!,
        leader.id,
        leader.name,
        now().getTime(),
        round[0]!,
      );
      changed();
      return null;
    },

    /** Ticks a step of the lesson the table is at, or takes the tick back. */
    tick(
      id: number,
      member: Member,
      { lesson, step }: { lesson: number; step: number },
      on: boolean,
    ): Refusal | null {
      return move(id, null, (row, tutorial) => {
        if (row.lesson !== lesson) return "tutorial-moved";
        if (!tutorial.lessons[lesson]?.steps[step]) return "no-such-step";
        if (on)
          db.prepare(
            "INSERT OR IGNORE INTO tutorial_ticks (play_id, lesson, step, member_id, member_name) VALUES (?, ?, ?, ?, ?)",
          ).run(id, lesson, step, member.id, member.name);
        else
          db.prepare(
            "DELETE FROM tutorial_ticks WHERE play_id = ? AND lesson = ? AND step = ? AND member_id = ?",
          ).run(id, lesson, step, member.id);
        return null;
      });
    },

    /**
     * The leader moves the table on from `from`, whether or not everyone has ticked: to the lesson's
     * check if it has one, then to the next lesson, then the round is over.
     */
    next(
      id: number,
      leader: Member,
      from: { lesson: number; checking: boolean },
    ): Refusal | null {
      return move(id, leader, (row, tutorial) => {
        if (
          row.lesson !== from.lesson ||
          (row.checking === 1) !== from.checking
        )
          return "tutorial-moved";
        if (!from.checking && tutorial.lessons[row.lesson]?.check) {
          db.prepare("UPDATE tutorial_plays SET checking = 1 WHERE id = ?").run(
            id,
          );
          return null;
        }
        const round = roundOf(tutorial);
        const after = round[round.indexOf(row.lesson) + 1];
        if (after === undefined)
          db.prepare("UPDATE tutorial_plays SET ended_at = ? WHERE id = ?").run(
            now().getTime(),
            id,
          );
        else
          db.prepare(
            "UPDATE tutorial_plays SET lesson = ?, checking = 0 WHERE id = ?",
          ).run(after, id);
        return null;
      });
    },

    /** The leader closes the round for everyone before it is done. */
    end(id: number, leader: Member): Refusal | null {
      return move(id, leader, () => {
        db.prepare("UPDATE tutorial_plays SET ended_at = ? WHERE id = ?").run(
          now().getTime(),
          id,
        );
        return null;
      });
    },

    /** Any Member flags a step as wrong, for this group and the next, or takes the flag back. */
    flag(
      gameId: number,
      member: Member,
      { lesson, step }: { lesson: number; step: number },
      on: boolean,
    ): Refusal | null {
      const tutorial = tutorials.of(gameId);
      const tutorialId = tutorials.idOf(gameId);
      if (
        !tutorial ||
        tutorialId === null ||
        !tutorial.lessons[lesson]?.steps[step]
      )
        return "no-such-step";
      if (on)
        db.prepare(
          "INSERT OR IGNORE INTO tutorial_flags (tutorial_id, lesson, step, member_id, member_name) VALUES (?, ?, ?, ?, ?)",
        ).run(tutorialId, lesson, step, member.id, member.name);
      else
        db.prepare(
          "DELETE FROM tutorial_flags WHERE tutorial_id = ? AND lesson = ? AND step = ? AND member_id = ?",
        ).run(tutorialId, lesson, step, member.id);
      changed();
      return null;
    },

    /** The live topic "play:<gameId>": the open round of the Game, else the last one played. */
    state(gameId: number, me: Member): PlayState {
      const tutorial = tutorials.of(gameId);
      const tutorialId = tutorials.idOf(gameId);
      if (!tutorial || tutorial.state !== "ready" || tutorialId === null)
        return { current: null, cites: {}, flags: [] };
      const row = openRow();
      const shown = row?.game_id === gameId ? row : lastRow(gameId);
      if (!cited.has(tutorialId)) {
        const ids = new Set([
          ...tutorial.lessons.flatMap((lesson) => [
            ...lesson.steps.flatMap((step) => step.cites),
            ...(lesson.check?.cites ?? []),
          ]),
          ...(tutorial.round?.phases.flatMap((phase) =>
            phase.steps.map((step) => step.rule),
          ) ?? []),
        ]);
        cited.set(
          tutorialId,
          rulesOf(gameId).filter((cite) => ids.has(cite.id)),
        );
      }
      const cites = Object.fromEntries(
        cited.get(tutorialId)!.map((cite) => [cite.id, cite]),
      );
      return {
        current:
          shown && shown.tutorial_id === tutorialId
            ? view(shown, tutorial)
            : null,
        cites,
        flags: flagsOf(gameId, me),
      };
    },

    /** The live topic "play": the round being played now, for a card on any screen. */
    now(): PlayingNow | null {
      const row = openRow();
      const tutorial = row && tutorials.of(row.game_id);
      if (!row || tutorial?.state !== "ready") return null;
      const round = roundOf(tutorial);
      return {
        id: row.id,
        gameId: row.game_id,
        game: nameOf(row.game_id) ?? "",
        leader: { id: row.leader_id, name: row.leader_name },
        lesson: tutorial.lessons[row.lesson]?.title ?? "",
        number: round.indexOf(row.lesson) + 1,
        of: round.length,
      };
    },
  };
}

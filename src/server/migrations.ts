/**
 * Storage schema, as an append-only list of SQL migrations.
 * Migration N runs once, when the file's `user_version` is N; never edit or
 * reorder one that has shipped, add a new one at the end instead.
 */
export const migrations: string[] = [
  // 1: Members and who is present on which Game Night.
  `
  CREATE TABLE member (
    id   INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE
  );
  CREATE TABLE presence (
    member_id  INTEGER NOT NULL REFERENCES member(id) ON DELETE CASCADE,
    game_night TEXT NOT NULL,
    PRIMARY KEY (member_id, game_night)
  );
  `,
  // 2: the Library's Games.
  `
  -- Optional details are NULL while "not set". A Game with no Modes has them "not set".
  CREATE TABLE game (
    id           INTEGER PRIMARY KEY,
    name         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    min_players  INTEGER NOT NULL,
    max_players  INTEGER NOT NULL,
    best_players INTEGER,
    play_time    INTEGER,
    complexity   INTEGER
  );
  CREATE TABLE game_mode (
    game_id INTEGER NOT NULL REFERENCES game(id) ON DELETE CASCADE,
    mode    TEXT NOT NULL CHECK (mode IN ('competitive', 'co-op', 'solo')),
    PRIMARY KEY (game_id, mode)
  );
  `,
  // 3: Expansions, each under one base Game. Details are NULL where the Expansion changes nothing.
  `
  CREATE TABLE expansion (
    id           INTEGER PRIMARY KEY,
    game_id      INTEGER NOT NULL REFERENCES game(id) ON DELETE CASCADE,
    name         TEXT NOT NULL COLLATE NOCASE,
    min_players  INTEGER,
    max_players  INTEGER,
    best_players INTEGER,
    play_time    INTEGER,
    complexity   INTEGER,
    UNIQUE (game_id, name)
  );
  CREATE TABLE expansion_mode (
    expansion_id INTEGER NOT NULL REFERENCES expansion(id) ON DELETE CASCADE,
    mode         TEXT NOT NULL CHECK (mode IN ('competitive', 'co-op', 'solo')),
    PRIMARY KEY (expansion_id, mode)
  );
  `,
  // 4: the open Pick (at most one) and its nominations. Deleted once the group is done with the winner.
  `
  CREATE TABLE pick (
    id         INTEGER PRIMARY KEY,
    game_night TEXT NOT NULL,
    starter_id INTEGER REFERENCES member(id) ON DELETE SET NULL,
    phase      TEXT NOT NULL CHECK (phase IN ('filtering', 'nominating', 'running', 'winner')),
    filters    TEXT NOT NULL,              -- JSON
    way        TEXT CHECK (way IN ('wheel', 'vote')),
    candidates TEXT,                       -- JSON: what the Wheel or Vote runs over, fixed at Start
    suggested  INTEGER NOT NULL DEFAULT 0, -- 1 if the app suggested them (nobody nominated)
    outcome    TEXT                        -- JSON: the winner and how it was decided
  );
  CREATE TABLE nomination (
    pick_id   INTEGER NOT NULL REFERENCES pick(id) ON DELETE CASCADE,
    game_id   INTEGER NOT NULL REFERENCES game(id) ON DELETE CASCADE,
    member_id INTEGER REFERENCES member(id) ON DELETE SET NULL,
    PRIMARY KEY (pick_id, game_id)
  );
  `,
  // 5: each Member's ranking in the open Pick's Vote, secret until it closes. Gone with the Pick.
  `
  CREATE TABLE ranking (
    pick_id   INTEGER NOT NULL REFERENCES pick(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES member(id) ON DELETE CASCADE,
    games     TEXT NOT NULL, -- JSON: game ids, first choice first (3/2/1 points)
    PRIMARY KEY (pick_id, member_id)
  );
  `,
];

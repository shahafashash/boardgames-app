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
  // 3: Rulebooks, their documents and Rules.
  `
  -- status: importing → review → accepted, or failed. Rules features need 'accepted'.
  CREATE TABLE rulebook (
    id      INTEGER PRIMARY KEY,
    game_id INTEGER NOT NULL UNIQUE REFERENCES game(id) ON DELETE CASCADE,
    status  TEXT NOT NULL CHECK (status IN ('importing', 'review', 'accepted', 'failed')),
    problem TEXT
  );
  -- One PDF of a Rulebook. pages is NULL until Docling has read it.
  -- The PDF and its page images live in files/rulebooks/<rulebook id>/<document id>/.
  CREATE TABLE rulebook_document (
    id          INTEGER PRIMARY KEY,
    rulebook_id INTEGER NOT NULL REFERENCES rulebook(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL,
    name        TEXT NOT NULL,
    pages       INTEGER
  );
  -- path: JSON array of headings; paragraphs: JSON array of { text, page, example? }.
  CREATE TABLE rule (
    id          INTEGER PRIMARY KEY,
    rulebook_id INTEGER NOT NULL REFERENCES rulebook(id) ON DELETE CASCADE,
    document_id INTEGER NOT NULL REFERENCES rulebook_document(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL,
    path        TEXT NOT NULL,
    kind        TEXT NOT NULL,
    paragraphs  TEXT NOT NULL
  );
  CREATE INDEX rule_by_rulebook ON rule (rulebook_id, position);
  `,
];

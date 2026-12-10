import "server-only";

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
  // 5: Rulebooks (of a Game or of an Expansion), their documents and Rules.
  `
  -- status: importing → review → accepted, or failed. Rules features need 'accepted'.
  CREATE TABLE rulebook (
    id           INTEGER PRIMARY KEY,
    game_id      INTEGER UNIQUE REFERENCES game(id) ON DELETE CASCADE,
    expansion_id INTEGER UNIQUE REFERENCES expansion(id) ON DELETE CASCADE,
    status       TEXT NOT NULL CHECK (status IN ('importing', 'review', 'accepted', 'failed')),
    problem      TEXT,
    CHECK ((game_id IS NULL) <> (expansion_id IS NULL))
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
  // 6: each Member's ranking in the open Pick's Vote, secret until it closes. Gone with the Pick.
  `
  CREATE TABLE ranking (
    pick_id   INTEGER NOT NULL REFERENCES pick(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES member(id) ON DELETE CASCADE,
    games     TEXT NOT NULL, -- JSON: game ids, first choice first (3/2/1 points)
    PRIMARY KEY (pick_id, member_id)
  );
  `,
  // 7: Adding and replacing Rulebook documents, errata links, and the record of
  // changed or removed Rules (for "may be out of date").
  `
  -- accepted: 1 once the outline has been accepted; rules features stay on through later re-imports.
  ALTER TABLE rulebook ADD COLUMN accepted INTEGER NOT NULL DEFAULT 0;
  UPDATE rulebook SET accepted = 1 WHERE status = 'accepted';
  -- A document waiting to be imported (pages IS NULL) that will replace this one.
  ALTER TABLE rulebook_document ADD COLUMN replaces INTEGER REFERENCES rulebook_document(id) ON DELETE SET NULL;
  -- An errata Rule's link to the Rule it corrects (the errata wins over it).
  ALTER TABLE rule ADD COLUMN corrects INTEGER REFERENCES rule(id) ON DELETE SET NULL;
  -- Each time a Rule's text changed (re-import, new or lost errata, review edits) or it was removed.
  -- rule_id is not a foreign key: removed Rules are recorded too.
  CREATE TABLE rule_change (
    id          INTEGER PRIMARY KEY,
    rulebook_id INTEGER NOT NULL REFERENCES rulebook(id) ON DELETE CASCADE,
    rule_id     INTEGER NOT NULL,
    change      TEXT NOT NULL CHECK (change IN ('changed', 'removed')),
    at          TEXT NOT NULL
  );
  CREATE INDEX rule_change_by_rule ON rule_change (rule_id, at);
  `,
  // 8: numbered clauses: a Rule's clause number, and links between Rules.
  `
  -- e.g. '9.2.9'; NULL for Rules of Rulebooks (or pages) without clause numbers.
  ALTER TABLE rule ADD COLUMN clause TEXT;
  -- kind 'reference': the Rule's text cites the target's clause number ("see 4.3.5.II").
  -- kind 'exception': the Rule (a faction or character Rule) changes the general target Rule.
  CREATE TABLE rule_link (
    rule_id   INTEGER NOT NULL REFERENCES rule(id) ON DELETE CASCADE,
    target_id INTEGER NOT NULL REFERENCES rule(id) ON DELETE CASCADE,
    kind      TEXT NOT NULL CHECK (kind IN ('reference', 'exception')),
    PRIMARY KEY (rule_id, target_id, kind)
  );
  CREATE INDEX rule_link_by_target ON rule_link (target_id);
  `,
  // 9: rule search: each Rule's embedding, computed once and kept until the text searched changes.
  `
  CREATE TABLE rule_embedding (
    rule_id INTEGER PRIMARY KEY REFERENCES rule(id) ON DELETE CASCADE,
    model   TEXT NOT NULL, -- e.g. 'qwen3-embedding:0.6b'
    text    TEXT NOT NULL, -- the text it was computed from; a Rule whose searched text changed is embedded again
    vector  BLOB NOT NULL  -- float32, L2-normalized
  );
  `,
  // 10: Questions asked about a Game and their answers (Threads, #31, build on them).
  `
  CREATE TABLE question (
    id          INTEGER PRIMARY KEY,
    game_id     INTEGER NOT NULL REFERENCES game(id) ON DELETE CASCADE,
    expansions  TEXT NOT NULL, -- JSON [{ id, name }]: the Expansions in play when it was asked
    member_id   INTEGER REFERENCES member(id) ON DELETE SET NULL,
    member_name TEXT NOT NULL, -- who asked, kept if the Member is removed
    text        TEXT NOT NULL,
    asked_at    TEXT NOT NULL,
    status      TEXT NOT NULL CHECK (status IN ('waiting', 'searching', 'answering', 'answered', 'failed')),
    problem     TEXT,          -- why it failed
    rules       TEXT,          -- JSON: the Rules supplied to the model, in prompt order (snapshots: id, label, citation, pages, from, errata)
    answer      TEXT,          -- JSON: the checked answer (cited = Rule ids, visual kept for the Sketch)
    timing      TEXT           -- JSON: milliseconds waited, searching, to first words, in all
  );
  CREATE INDEX question_by_game ON question (game_id, id);
  `,
  // 11: Threads: every Question opens a Thread or follows up in one.
  `
  CREATE TABLE thread (
    id         INTEGER PRIMARY KEY,
    game_id    INTEGER NOT NULL REFERENCES game(id) ON DELETE CASCADE,
    started_at TEXT NOT NULL
  );
  CREATE INDEX thread_by_game ON thread (game_id, id);
  ALTER TABLE question ADD COLUMN thread_id INTEGER REFERENCES thread(id) ON DELETE CASCADE;
  -- Questions asked before Threads each open their own.
  INSERT INTO thread (id, game_id, started_at) SELECT id, game_id, asked_at FROM question;
  UPDATE question SET thread_id = id;
  CREATE INDEX question_by_thread ON question (thread_id, id);
  `,
  // 12: wrong-answer flags: an answer a Member flagged as wrong (unflagging deletes the row).
  `
  CREATE TABLE answer_flag (
    question_id INTEGER PRIMARY KEY REFERENCES question(id) ON DELETE CASCADE,
    member_id   INTEGER REFERENCES member(id) ON DELETE SET NULL,
    member_name TEXT NOT NULL, -- who flagged it, kept if the Member is removed
    note        TEXT,          -- what is wrong, if they said
    flagged_at  TEXT NOT NULL
  );
  `,
  // 13: Sketches: the Sketch drawn for a Question's answer (JSON: kind, brief, status, problem, content, timing).
  `
  ALTER TABLE question ADD COLUMN sketch TEXT;
  `,
  // 14: how long a Rulebook's last import took (JSON: milliseconds to extract, build, link, embed).
  `
  ALTER TABLE rulebook ADD COLUMN timing TEXT;
  `,
  // 15: the Rule kind for the text under a heading is "heading" (it was "section", a word the glossary avoids).
  `
  UPDATE rule SET kind = 'heading' WHERE kind = 'section';
  `,
];

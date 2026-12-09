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
];

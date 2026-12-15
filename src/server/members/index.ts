// Members: joining, PINs and sign-ins.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { nameKey, tidyName, type Me, type Member } from "../../shared/members.ts";
import type { Migration } from "../db.ts";

export const SIGN_IN_LASTS_MS = 8 * 60 * 60 * 1000;

export const membersMigrations: Migration[] = [
  {
    id: "members-1",
    sql: `
      CREATE TABLE members (id INTEGER PRIMARY KEY, name TEXT NOT NULL, pin_salt BLOB NOT NULL, pin_hash BLOB NOT NULL);
      CREATE TABLE sign_ins (token_hash BLOB PRIMARY KEY, member_id INTEGER NOT NULL REFERENCES members(id), ends_at INTEGER NOT NULL);
    `,
  },
];

const hashPin = (pin: string, salt: Uint8Array) => scryptSync(pin, salt, 32);
const hashToken = (token: string) => createHash("sha256").update(token).digest();

export type SignedIn = Me & { token: string };

export function openMembers(db: DatabaseSync, now: () => Date) {
  const list = () => db.prepare("SELECT id, name FROM members ORDER BY id").all().map((row) => ({ ...row }) as Member);

  function start(member: Member): SignedIn {
    const token = randomBytes(32).toString("base64url");
    const endsAt = now().getTime() + SIGN_IN_LASTS_MS;
    db.prepare("INSERT INTO sign_ins (token_hash, member_id, ends_at) VALUES (?, ?, ?)").run(hashToken(token), member.id, endsAt);
    return { member, until: new Date(endsAt).toISOString(), token };
  }

  return {
    list,

    /** A new Member, signed in; or, when the name is taken, the Member who has it. */
    join(name: string, pin: string): SignedIn | { takenBy: Member } {
      const takenBy = list().find((member) => nameKey(member.name) === nameKey(name));
      if (takenBy) return { takenBy };
      const salt = randomBytes(16);
      const added = db.prepare("INSERT INTO members (name, pin_salt, pin_hash) VALUES (?, ?, ?)").run(tidyName(name), salt, hashPin(pin, salt));
      return start({ id: Number(added.lastInsertRowid), name: tidyName(name) });
    },

    /** Signs a Member in; null when that isn't their PIN. */
    signIn(memberId: number, pin: string): SignedIn | null {
      const row = db.prepare("SELECT id, name, pin_salt, pin_hash FROM members WHERE id = ?").get(memberId);
      if (!row || !timingSafeEqual(hashPin(pin, row.pin_salt as Uint8Array), row.pin_hash as Uint8Array)) return null;
      return start({ id: Number(row.id), name: String(row.name) });
    },

    /** Who a sign-in token belongs to, while the sign-in lasts. */
    whoIs(token: string): Me | null {
      const row = db
        .prepare("SELECT m.id, m.name, s.ends_at FROM sign_ins s JOIN members m ON m.id = s.member_id WHERE s.token_hash = ?")
        .get(hashToken(token));
      if (!row || Number(row.ends_at) <= now().getTime()) return null;
      return { member: { id: Number(row.id), name: String(row.name) }, until: new Date(Number(row.ends_at)).toISOString() };
    },
  };
}

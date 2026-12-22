// Members: joining, PINs, sign-ins and the reset of a forgotten PIN.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { iso } from "../../shared/iso.ts";
import { nameKey, tidyName, type ListedMember, type Me, type Member, type RosterMember } from "../../shared/members.ts";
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
  {
    id: "members-2",
    sql: `
      ALTER TABLE members ADD COLUMN joined_at INTEGER;
      ALTER TABLE members ADD COLUMN last_signed_in_at INTEGER;
    `,
  },
];

const hashPin = (pin: string, salt: Uint8Array) => scryptSync(pin, salt, 32);
const hashToken = (token: string) => createHash("sha256").update(token).digest();
// A reset leaves the Member with no hash at all, until they choose a new PIN.
const isReset = (hash: unknown) => (hash as Uint8Array).length === 0;
const isoOrNull = (time: unknown) => (time === null ? null : iso(time));

export type SignedIn = Me & { token: string };

export function openMembers(db: DatabaseSync, now: () => Date) {
  const list = (): ListedMember[] =>
    db
      .prepare("SELECT id, name, pin_hash FROM members ORDER BY id")
      .all()
      .map((row) => ({ id: Number(row.id), name: String(row.name), ...(isReset(row.pin_hash) && { newPin: true }) }));

  const find = (memberId: number) => db.prepare("SELECT id, name, pin_salt, pin_hash FROM members WHERE id = ?").get(memberId);

  function setPin(memberId: number, pin: string) {
    const salt = randomBytes(16);
    db.prepare("UPDATE members SET pin_salt = ?, pin_hash = ? WHERE id = ?").run(salt, hashPin(pin, salt), memberId);
  }

  function start(member: Member): SignedIn {
    const token = randomBytes(32).toString("base64url");
    const endsAt = now().getTime() + SIGN_IN_LASTS_MS;
    db.prepare("UPDATE members SET last_signed_in_at = ? WHERE id = ?").run(now().getTime(), member.id);
    db.prepare("INSERT INTO sign_ins (token_hash, member_id, ends_at) VALUES (?, ?, ?)").run(hashToken(token), member.id, endsAt);
    return { member, until: iso(endsAt), token };
  }

  return {
    list,

    /** A new Member, signed in; or, when the name is taken, the Member who has it. */
    join(name: string, pin: string): SignedIn | { takenBy: Member } {
      const takenBy = list().find((member) => nameKey(member.name) === nameKey(name));
      if (takenBy) return { takenBy };
      const salt = randomBytes(16);
      const added = db
        .prepare("INSERT INTO members (name, pin_salt, pin_hash, joined_at) VALUES (?, ?, ?, ?)")
        .run(tidyName(name), salt, hashPin(pin, salt), now().getTime());
      return start({ id: Number(added.lastInsertRowid), name: tidyName(name) });
    },

    /** Signs a Member in; "reset" when they must choose a new PIN first; null when that isn't their PIN. */
    signIn(memberId: number, pin: string): SignedIn | "reset" | null {
      const row = find(memberId);
      if (!row) return null;
      if (isReset(row.pin_hash)) return "reset";
      if (!timingSafeEqual(hashPin(pin, row.pin_salt as Uint8Array), row.pin_hash as Uint8Array)) return null;
      return start({ id: Number(row.id), name: String(row.name) });
    },

    signOut(token: string) {
      db.prepare("DELETE FROM sign_ins WHERE token_hash = ?").run(hashToken(token));
    },

    /** Forgets a Member's PIN, leaving them signed in where they are. False when there is no such Member. */
    resetPin(memberId: number) {
      return db.prepare("UPDATE members SET pin_hash = zeroblob(0) WHERE id = ?").run(memberId).changes > 0;
    },

    /** The new PIN after a reset, which signs the Member in; null when none is due. */
    choosePin(memberId: number, pin: string): SignedIn | null {
      const row = find(memberId);
      if (!row || !isReset(row.pin_hash)) return null;
      setPin(memberId, pin);
      return start({ id: Number(row.id), name: String(row.name) });
    },

    /** Every Member as Members & PINs shows them. */
    roster(): RosterMember[] {
      return db
        .prepare(
          `SELECT m.id, m.name, m.pin_hash, m.joined_at, m.last_signed_in_at, COUNT(s.ends_at) AS devices, MAX(s.ends_at) AS until
           FROM members m LEFT JOIN sign_ins s ON s.member_id = m.id AND s.ends_at > ?
           GROUP BY m.id ORDER BY m.id`,
        )
        .all(now().getTime())
        .map((row) => ({
          id: Number(row.id),
          name: String(row.name),
          joinedAt: isoOrNull(row.joined_at),
          lastSignedInAt: isoOrNull(row.last_signed_in_at),
          devices: Number(row.devices),
          until: isoOrNull(row.until),
          newPin: isReset(row.pin_hash),
        }));
    },

    /** Who a sign-in token belongs to, while the sign-in lasts. */
    whoIs(token: string): Me | null {
      const row = db
        .prepare("SELECT m.id, m.name, s.ends_at FROM sign_ins s JOIN members m ON m.id = s.member_id WHERE s.token_hash = ?")
        .get(hashToken(token));
      if (!row || Number(row.ends_at) <= now().getTime()) return null;
      return { member: { id: Number(row.id), name: String(row.name) }, until: iso(Number(row.ends_at)) };
    },
  };
}

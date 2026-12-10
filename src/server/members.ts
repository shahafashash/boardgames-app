import "server-only";
import { ApiError } from "./http";
import { runtime } from "./runtime";

/** A Member as phones see it: present means they picked their name on their own phone tonight. */
export type Member = { id: number; name: string; present: boolean };

/**
 * The Game Night a moment belongs to, as its date (YYYY-MM-DD, the Host's
 * local time). An evening that runs past midnight is still the same Game
 * Night: the night changes over at 06:00.
 */
export function gameNightAt(moment: Date): string {
  const shifted = new Date(moment.getTime() - 6 * 60 * 60 * 1000);
  const y = shifted.getFullYear();
  const m = String(shifted.getMonth() + 1).padStart(2, "0");
  const d = String(shifted.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function tonight(): string {
  return gameNightAt(runtime().now());
}

export function listMembers(): Member[] {
  const rows = runtime()
    .storage.prepare(
      `SELECT m.id, m.name, p.member_id IS NOT NULL AS present
       FROM member m LEFT JOIN presence p ON p.member_id = m.id AND p.game_night = ?
       ORDER BY m.name COLLATE NOCASE`,
    )
    .all(tonight()) as { id: number; name: string; present: number }[];
  return rows.map((r) => ({ id: r.id, name: r.name, present: r.present === 1 }));
}

export function findMember(id: number): Member | undefined {
  return listMembers().find((m) => m.id === id);
}

function requireMember(id: number): Member {
  const member = findMember(id);
  if (!member) throw new ApiError(404, "No such Member");
  return member;
}

function cleanName(name: unknown): string {
  const trimmed = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
  if (!trimmed) throw new ApiError(400, "A name is required");
  if (trimmed.length > 40) throw new ApiError(400, "Names are at most 40 characters");
  return trimmed;
}

function nameTaken(name: string, exceptId?: number): boolean {
  const row = runtime()
    .storage.prepare("SELECT id FROM member WHERE name = ? AND id IS NOT ?")
    .get(name, exceptId ?? null);
  return row !== undefined;
}

/** A new friend becomes a Member straight away; no approval. */
export function addMember(name: unknown): Member {
  const clean = cleanName(name);
  if (nameTaken(clean)) throw new ApiError(409, `${clean} is already a Member; pick that name instead`);
  const { lastInsertRowid } = runtime().storage.prepare("INSERT INTO member (name) VALUES (?)").run(clean);
  return requireMember(Number(lastInsertRowid));
}

/**
 * The Member picked their own name on their own phone: they are present
 * tonight. The only way to become present; nobody can mark someone else.
 */
export function pickedTheirName(id: number): Member {
  requireMember(id);
  runtime()
    .storage.prepare("INSERT OR IGNORE INTO presence (member_id, game_night) VALUES (?, ?)")
    .run(id, tonight());
  return requireMember(id);
}

export function renameMember(id: number, name: unknown): Member {
  requireMember(id);
  const clean = cleanName(name);
  if (nameTaken(clean, id)) throw new ApiError(409, `${clean} is already a Member`);
  runtime().storage.prepare("UPDATE member SET name = ? WHERE id = ?").run(clean, id);
  return requireMember(id);
}

export function removeMember(id: number): void {
  requireMember(id);
  runtime().storage.prepare("DELETE FROM member WHERE id = ?").run(id);
}

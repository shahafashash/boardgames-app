/** A stored time (milliseconds since 1970, as a number or as SQLite hands it back) as an ISO string. */
export const iso = (time: unknown): string => new Date(Number(time)).toISOString();

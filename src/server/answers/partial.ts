// Reads the fields of an answer while its JSON is still being written.

/** What one string field holds so far, and whether it has been closed. */
export function field(written: string, name: string): { text: string; closed: boolean } | null {
  const start = new RegExp(`"${name}"\\s*:\\s*"`).exec(written);
  if (!start) return null;
  const rest = written.slice(start.index + start[0].length);
  // Up to the closing quote, or to the last escape that is whole.
  const body = /^(?:[^"\\]|\\["\\/bfnrt]|\\u[0-9a-fA-F]{4})*/.exec(rest)![0];
  try {
    return { text: JSON.parse(`"${body.replace(/[\n\r\t]/g, " ")}"`) as string, closed: rest[body.length] === '"' };
  } catch {
    return null;
  }
}

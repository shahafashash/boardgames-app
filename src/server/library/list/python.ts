// The dump writes its list columns as Python prints them: ['a', "b's", {'@value': '1'}].

const ESCAPES: Record<string, string> = { n: "\n", t: "\t", r: "\r" };

/** The value printed, or null when it can't be read. */
export function readPython(text: string): unknown {
  const token = /\s*(?:([[\]{},:])|'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|([^\s[\]{},:'"]+))/y;
  const unreadable = new Error();
  const next = () => {
    const found = token.exec(text);
    if (!found) throw unreadable;
    const [, mark, single, double, bare] = found;
    if (mark) return { mark };
    const string = single ?? double;
    if (string === undefined) return { value: bare === "None" ? null : bare };
    return {
      value: string.replace(/\\(?:x([0-9a-f]{2})|u([0-9a-f]{4})|U([0-9a-f]{8})|(.))/g, (_, x, u, U, other) =>
        other === undefined ? String.fromCodePoint(Number.parseInt(x ?? u ?? U, 16)) : (ESCAPES[other] ?? other),
      ),
    };
  };
  type Token = ReturnType<typeof next>;
  const value = (first: Token): unknown => {
    if (first.mark === "[") return items("]", value);
    if (first.mark === "{") {
      return Object.fromEntries(
        items("}", (key) => {
          if (next().mark !== ":") throw unreadable;
          return [value(key), value(next())];
        }) as [string, unknown][],
      );
    }
    if (first.mark) throw unreadable;
    return first.value;
  };
  const items = (end: string, read: (first: Token) => unknown) => {
    const all: unknown[] = [];
    let first = next();
    while (first.mark !== end) {
      all.push(read(first));
      const after = next();
      if (after.mark === end) break;
      if (after.mark !== ",") throw unreadable;
      first = next();
    }
    return all;
  };
  try {
    return value(next());
  } catch {
    return null;
  }
}

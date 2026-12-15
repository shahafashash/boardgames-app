/** Reads CSV as it arrives, a row at a time. Quoted cells may hold commas, quotes and line breaks. */
export async function* csvRows(chunks: AsyncIterable<string>): AsyncGenerator<string[]> {
  const special = /[",\n]/g;
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  // A quote just closed: another one straight after it is a quote in the cell.
  let closed = false;
  const endCell = () => {
    row.push(cell);
    cell = "";
  };
  for await (const chunk of chunks) {
    let from = 0;
    special.lastIndex = 0;
    for (let found = special.exec(chunk); found; found = special.exec(chunk)) {
      const at = found.index;
      const mark = found[0];
      if (at > from) closed = false;
      cell += chunk.slice(from, at);
      from = at + 1;
      if (mark === '"') {
        if (closed) cell += '"';
        quoted = !quoted;
        closed = !quoted;
        continue;
      }
      closed = false;
      if (quoted) cell += mark;
      else if (mark === ",") endCell();
      else {
        if (cell.endsWith("\r")) cell = cell.slice(0, -1);
        endCell();
        yield row;
        row = [];
      }
    }
    if (chunk.length > from) closed = false;
    cell += chunk.slice(from);
  }
  if (cell || row.length) {
    endCell();
    yield row;
  }
}

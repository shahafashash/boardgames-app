// The forms an answer's body can take beyond plain text, and the boxes of a "Depends".
import type { Answer, FoundRule } from "@/shared/chats";

const ruled = "border-[#8f241c] text-[#8f241c]";
const rule = "border-page-muted/35";

function Steps({ steps }: { steps: string[] }) {
  return (
    <ol className="mt-3 space-y-2">
      {steps.map((step, i) => (
        <li key={i} className="flex gap-3">
          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-[1.5px] font-sc text-[15px] font-bold ${ruled}`} aria-hidden>
            {i + 1}
          </span>
          <span className="break-words pt-0.5 font-serif text-[17px] leading-snug">{step}</span>
        </li>
      ))}
    </ol>
  );
}

/** A worked sum: the last two lines are what it comes to. */
function Sum({ sum }: { sum: Answer["sum"] }) {
  return (
    <div role="list" aria-label="The working" className={`mt-3 rounded-sm border px-3 py-2 ${rule}`}>
      {sum.map(({ line, value }, i) => (
        <div role="listitem" key={i} className={`flex items-baseline gap-3 py-1 ${i ? "border-t border-dashed border-page-muted/35" : ""}`}>
          <span className={`min-w-0 flex-1 break-words font-serif text-[17px] ${value ? "" : "italic text-page-muted"}`}>{line}</span>
          {value && <span className={`shrink-0 font-sc text-[18px] font-bold ${i >= sum.length - 2 ? "text-[#8f241c]" : ""}`}>= {value}</span>}
        </div>
      ))}
    </div>
  );
}

export function Table({ table }: { table: NonNullable<Answer["table"]> }) {
  return (
    <table className="mt-3 w-full border-collapse font-serif text-[17px]">
      <thead>
        <tr>
          {table.cols.map((col, i) => (
            <th key={i} scope="col" className="border-b-[1.5px] border-[#8f241c] py-1.5 pr-3 text-left font-sc text-[14px] tracking-wider text-page-muted">
              {col}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j} className={`break-words border-b py-1.5 pr-3 ${rule}`}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The base game struck through beside the Expansion's Rule, which applies now. */
function Sides({ sides, found, mark }: { sides: NonNullable<Answer["sides"]>; found: FoundRule[]; mark: (rule: FoundRule) => string }) {
  const where = (id: number | null) => {
    const from = found.find((one) => one.id === id);
    return from ? `${mark(from)} · ${from.book.name}` : null;
  };
  const both = [
    { label: "Base game", side: sides.base, now: false },
    { label: "Expansion · applies now", side: sides.expansion, now: true },
  ];
  return (
    <div className="mt-3 grid gap-2 @lg:grid-cols-2">
      {both.map(({ label, side, now }) => (
        <div key={label} className={`rounded-sm px-3 py-2 ${now ? "border-[1.5px] border-[#8f241c]" : "border border-dashed border-page-muted/35 opacity-75"}`}>
          <div className={`font-sc text-[13px] font-bold tracking-wider ${now ? "text-[#8f241c]" : "text-page-muted"}`}>{label}</div>
          <div className={`break-words font-serif text-[16px] italic leading-snug ${now ? "" : "line-through decoration-1"}`}>{side.text}</div>
          {where(side.rule) && <div className="mt-1 font-sans text-[12px] text-page-muted">{where(side.rule)}</div>}
        </div>
      ))}
    </div>
  );
}

/** One box per case of a "Depends". */
function Cases({ cases }: { cases: Answer["cases"] }) {
  return (
    <ul aria-label="The cases" className="mt-3 space-y-2">
      {cases.map(({ when, then }, i) => (
        <li key={i} className="rounded-sm border-l-[3px] border-[#8f241c] bg-black/[.035] px-3 py-2">
          <div className="break-words font-sc text-[15px] font-bold tracking-wide text-[#8f241c]">{when}</div>
          <div className="break-words font-serif text-[17px] leading-snug">{then}</div>
        </li>
      ))}
    </ul>
  );
}

export function Forms({ answer, found, mark }: { answer: Answer; found: FoundRule[]; mark: (rule: FoundRule) => string }) {
  return (
    <>
      {answer.body === "steps" && <Steps steps={answer.steps} />}
      {answer.body === "sum" && <Sum sum={answer.sum} />}
      {answer.body === "table" && answer.table && <Table table={answer.table} />}
      {answer.body === "base_vs_expansion" && answer.sides && <Sides sides={answer.sides} found={found} mark={mark} />}
      {answer.cases.length > 0 && <Cases cases={answer.cases} />}
    </>
  );
}

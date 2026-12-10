"use client";

// A Game's or Expansion's Rulebook: attach PDFs, watch the import, review the Rule outline
// (fix heading paths, merge, split, delete) or accept the app's guess, then
// browse the Rules and open their page images.
// Plain, functional screen: the phone design is still open (At-the-table UI).

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { call, upload, type Rule, type Rulebook } from "@/client/api";
import { useDialog } from "@/client/Dialog";
import { pageImageLink } from "@/client/page-image";

/** `api`: the Game's or Expansion's API path, e.g. "/api/games/3" or "/api/expansions/5". */
export function RulebookScreen({ api, back, title }: { api: string; back: string; title: string }) {
  const [rulebook, setRulebook] = useState<Rulebook | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const ask = useDialog();

  const load = useCallback(async () => {
    try {
      setRulebook((await call<{ rulebook: Rulebook | null }>("GET", `${api}/rulebook`)).rulebook);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  // Docling takes a minute or two per PDF: check back until the import is done.
  useEffect(() => {
    if (rulebook?.status !== "importing") return;
    const timer = setTimeout(load, 3000);
    return () => clearTimeout(timer);
  }, [rulebook, load]);

  const act = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const attach = (form: HTMLFormElement) =>
    act(async () => {
      const input = form.elements.namedItem("documents") as HTMLInputElement;
      await upload(`${api}/rulebook`, "documents", [...(input.files ?? [])]);
    });

  const addDocuments = (form: HTMLFormElement) =>
    act(async () => {
      const input = form.elements.namedItem("documents") as HTMLInputElement;
      await upload(`${api}/rulebook/documents`, "documents", [...(input.files ?? [])]);
    });
  const replace = (documentId: number, input: HTMLInputElement) => {
    const file = input.files?.[0];
    if (file) void act(() => upload(`/api/rulebook-documents/${documentId}`, "documents", [file], "PUT"));
  };

  const pathField = (label: string, rule: Rule) => ({ name: "path", label, value: rule.path.join(" › "), required: true });
  const rename = async (rule: Rule) => {
    const typed = await ask({ title: "Fix path", fields: [pathField("Heading path (separate headings with ›)", rule)], confirm: "Save" });
    if (typed !== null) void act(() => call("PATCH", `/api/rules/${rule.id}`, { path: typed.path.split("›") }));
  };
  const split = async (rule: Rule) => {
    const typed = await ask({
      title: "Split",
      fields: [
        { name: "at", label: `Split before which paragraph? (2–${rule.paragraphs.length})`, type: "number", min: 2, max: rule.paragraphs.length, required: true },
        pathField("Heading path of the new Rule", rule),
      ],
      confirm: "Split",
    });
    if (typed !== null) void act(() => call("POST", `/api/rules/${rule.id}/split`, { at: Number(typed.at) - 1, path: typed.path.split("›") }));
  };

  if (rulebook === undefined) return <p>Loading…</p>;

  return (
    <main>
      <p>
        <Link href={back}>← Back</Link>
      </p>
      <h1>{title}</h1>
      {error && <p role="alert">{error}</p>}

      {(rulebook === null || rulebook.status === "failed") && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void attach(e.currentTarget);
          }}
        >
          {rulebook?.problem && <p role="alert">The import failed: {rulebook.problem}</p>}
          <p>Attach the Rulebook as one or more PDFs (rules, FAQ, errata, reference sheet).</p>
          <input type="file" name="documents" accept="application/pdf,.pdf" multiple required />{" "}
          <button type="submit">Attach</button>
        </form>
      )}

      {rulebook?.status === "importing" && <p>Importing {rulebook.documents.map((d) => d.name).join(", ")}… this takes a minute or two per PDF.</p>}

      {(rulebook?.status === "review" || rulebook?.status === "accepted") && (
        <section>
          <h2>Documents</h2>
          {rulebook.problem && <p role="alert">The last import failed: {rulebook.problem}</p>}
          {rulebook.timing && (
            <p>
              <small>
                Last import: reading the PDFs {seconds(rulebook.timing.extract)}, building Rules {seconds(rulebook.timing.build)}, linking{" "}
                {seconds(rulebook.timing.link)}, embedding for search {rulebook.timing.embed === null ? "not done yet" : seconds(rulebook.timing.embed)}
              </small>
            </p>
          )}
          <ul>
            {rulebook.documents.map((d) => (
              <li key={d.id}>
                {d.name}{" "}
                <label>
                  Replace with: <input type="file" accept="application/pdf,.pdf" onChange={(e) => replace(d.id, e.currentTarget)} />
                </label>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void addDocuments(e.currentTarget);
            }}
          >
            <input type="file" name="documents" accept="application/pdf,.pdf" multiple required />{" "}
            <button type="submit">Add documents (e.g. errata, FAQ)</button>
          </form>
        </section>
      )}

      {rulebook?.status === "review" && (
        <>
          <p>Check the outline: fix heading paths, merge, split or delete Rules. Then accept it to turn on the rules features.</p>
          <p>
            <button onClick={() => act(() => call("POST", `${api}/rulebook/accept`))}>Accept outline</button>
          </p>
          <RenameHeading rules={rulebook.rules} onRename={(heading, to) => act(() => call("PATCH", `${api}/rulebook/headings`, { heading, to }))} />
        </>
      )}

      {rulebook && rulebook.rules.length > 0 && (
        <ol>
          {rulebook.rules.map((rule) => (
            <li key={rule.id} id={`rule-${rule.id}`}>
              <details>
                <summary>
                  {rule.citation}
                  {rule.kind !== "heading" && rule.kind !== "clause" && ` (${rule.kind})`}
                  {rule.errata.length > 0 && " (corrected by errata)"}
                </summary>
                {rule.errata.map((e) => (
                  <p key={e.id} style={{ whiteSpace: "pre-wrap" }}>
                    <strong>Errata ({e.citation}), wins over the text below:</strong> {e.text}
                  </p>
                ))}
                {rule.kind === "errata" && <p>{rule.corrects ? `Corrects ${rule.corrects.citation}` : "The Rule it corrects was not found."}</p>}
                {rule.paragraphs.map((p, i) => (
                  <p key={i} style={{ whiteSpace: "pre-wrap", fontStyle: p.example ? "italic" : undefined }}>
                    {rulebook.status === "review" && <small>[{i + 1}] </small>}
                    {p.text}
                  </p>
                ))}
                <RuleLinks rule={rule} rules={rulebook.rules} />
                <p>
                  {rule.pages.map((p) => (
                    <a key={p.page} href={pageImageLink(p)} target="_blank" rel="noreferrer">
                      Page {p.page}{" "}
                    </a>
                  ))}
                </p>
                {rulebook.status === "review" && (
                  <p>
                    <button onClick={() => rename(rule)}>Fix path</button>{" "}
                    <button onClick={() => act(() => call("POST", `/api/rules/${rule.id}/merge`))}>Merge into previous</button>{" "}
                    <button onClick={() => split(rule)}>Split</button>{" "}
                    <button onClick={() => act(() => call("DELETE", `/api/rules/${rule.id}`))}>Delete</button>
                  </p>
                )}
              </details>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}

/**
 * Rename a heading in every Rule's path at once (e.g. a garbled title above
 * every Rule), or remove it by leaving the new name empty.
 */
function RenameHeading({ rules, onRename }: { rules: Rule[]; onRename: (heading: string, to: string) => Promise<void> }) {
  const counts = new Map<string, number>();
  for (const rule of rules) for (const h of new Set(rule.path)) counts.set(h, (counts.get(h) ?? 0) + 1);
  const headings = [...counts].sort((a, b) => b[1] - a[1]);
  const [heading, setHeading] = useState("");
  const [to, setTo] = useState("");
  if (headings.length === 0) return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (heading)
          void onRename(heading, to).then(() => {
            setHeading("");
            setTo("");
          });
      }}
    >
      <label>
        Rename a heading everywhere:{" "}
        <select
          style={{ maxWidth: "100%" }}
          value={heading}
          onChange={(e) => {
            setHeading(e.currentTarget.value);
            setTo(e.currentTarget.value);
          }}
        >
          <option value="">Choose a heading…</option>
          {headings.map(([h, n]) => (
            <option key={h} value={h}>
              {h} ({n} {n === 1 ? "Rule" : "Rules"})
            </option>
          ))}
        </select>
      </label>{" "}
      <label>
        to <input value={to} onChange={(e) => setTo(e.currentTarget.value)} placeholder="empty removes it" disabled={!heading} />
      </label>{" "}
      <button type="submit" disabled={!heading}>
        Rename everywhere
      </button>
    </form>
  );
}

/** Links to the Rules this one cites, is cited by, changes or is changed by. */
function RuleLinks({ rule, rules }: { rule: Rule; rules: Rule[] }) {
  const lines: [string, number[]][] = [
    ["Changes", rule.links.changes],
    ["Changed by", rule.links.changedBy],
    ["See", rule.links.references],
    ["Cited by", rule.links.referencedBy],
  ];
  const name = (id: number) => {
    const target = rules.find((r) => r.id === id);
    return target ? (target.clause ?? target.label) : String(id);
  };
  return (
    <>
      {lines
        .filter(([, ids]) => ids.length > 0)
        .map(([title, ids]) => (
          <p key={title}>
            {title}:{" "}
            {ids.map((id) => (
              <a key={id} href={`#rule-${id}`}>
                {name(id)}{" "}
              </a>
            ))}
          </p>
        ))}
    </>
  );
}

/** "0.4 s", "52 s". */
function seconds(ms: number): string {
  return ms < 10_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms / 1000)} s`;
}

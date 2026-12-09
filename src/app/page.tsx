"use client";

// Plain, functional screen: the phone design is still open (At-the-table UI).

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Member = { id: number; name: string; present: boolean };

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`);
  return data as T;
}

export default function Home() {
  const [me, setMe] = useState<Member | null | undefined>(undefined);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [mine, all] = await Promise.all([
      call<{ member: Member | null }>("GET", "/api/me"),
      call<{ members: Member[] }>("GET", "/api/members"),
    ]);
    setMe(mine.member);
    setMembers(all.members);
  }, []);

  useEffect(() => {
    refresh().catch((e: Error) => setError(e.message));
  }, [refresh]);

  const act = (work: () => Promise<unknown>) => async () => {
    setError(null);
    try {
      await work();
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (me === undefined) return <p>Loading…</p>;

  return (
    <main>
      <h1>Game Night</h1>
      {error && <p role="alert">{error}</p>}
      {me ? (
        <Tonight me={me} members={members} act={act} />
      ) : (
        <PickName members={members} act={act} />
      )}
    </main>
  );
}

type Act = (work: () => Promise<unknown>) => () => Promise<void>;

function PickName({ members, act }: { members: Member[]; act: Act }) {
  const [name, setName] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    act(() => call("POST", "/api/me", { name }))();
  };
  return (
    <>
      <h2>Who are you?</h2>
      <ul>
        {members.map((m) => (
          <li key={m.id}>
            <button onClick={act(() => call("POST", "/api/me", { memberId: m.id }))}>{m.name}</button>
          </li>
        ))}
      </ul>
      <form onSubmit={submit}>
        <label>
          New here? Your name: <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>{" "}
        <button type="submit">Join</button>
      </form>
    </>
  );
}

function Tonight({ me, members, act }: { me: Member; members: Member[]; act: Act }) {
  return (
    <>
      <p>
        You are <strong>{me.name}</strong>.{" "}
        <button onClick={act(() => call("DELETE", "/api/me"))}>Not you?</button>
      </p>
      <h2>Members</h2>
      <ul>
        {members.map((m) => (
          <li key={m.id}>
            {m.name} {m.present ? "(present)" : ""}{" "}
            {!m.present && (
              <button onClick={act(() => call("POST", `/api/members/${m.id}/presence`))}>Mark present</button>
            )}{" "}
            <button
              onClick={act(async () => {
                const name = window.prompt(`Rename ${m.name} to:`, m.name);
                if (name) await call("PATCH", `/api/members/${m.id}`, { name });
              })}
            >
              Rename
            </button>{" "}
            <button
              onClick={act(async () => {
                if (window.confirm(`Remove ${m.name} from the Members?`)) await call("DELETE", `/api/members/${m.id}`);
              })}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

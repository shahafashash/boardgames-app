// How a phone talks to the laptop. A rejected promise means the laptop couldn't be reached.
export async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<{ status: number; body: T }> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as T };
}

export const CANT_REACH = "Can't reach the laptop. Are you on the house Wi-Fi?";

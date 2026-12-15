export const SIGNED_OUT = "gamenight:signed-out";

// How a phone talks to the laptop. A rejected promise means the laptop couldn't be reached.
export async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<{ status: number; body: T }> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const answer = { status: response.status, body: (await response.json()) as T };
  // The sign-in ended under a screen that was in use: <SignedIn> asks for the PIN again.
  if (answer.status === 401 && (answer.body as { problem?: string }).problem === "signed-out") window.dispatchEvent(new Event(SIGNED_OUT));
  return answer;
}

export const CANT_REACH = "Can't reach the laptop. Are you on the house Wi-Fi?";

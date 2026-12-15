// What phones and the laptop both need to know about Members.

export type Member = { id: number; name: string };

/** As the sign-in screen lists them. `newPin`: their PIN was reset, and they choose the next one. */
export type ListedMember = Member & { newPin?: boolean };

/** As Members & PINs shows them. Times are ISO; `devices` and `until` count sign-ins that haven't ended. */
export type RosterMember = Member & {
  joinedAt: string | null;
  lastSignedInAt: string | null;
  devices: number;
  until: string | null;
  newPin: boolean;
};

/** `until` is when this sign-in ends, as an ISO time. */
export type Me = { member: Member; until: string };

export const NAME_MAX = 20;

/** A name as it is kept: trimmed, with single spaces. */
export const tidyName = (name: string) => name.trim().replace(/\s+/g, " ");

/** Two names with the same key are the same name. */
export const nameKey = (name: string) => tidyName(name).normalize("NFKC").toLowerCase();

export const isName = (name: string) => tidyName(name).length > 0 && tidyName(name).length <= NAME_MAX;
export const isPin = (pin: string) => /^\d{4}$/.test(pin);

/** Why the laptop turned something away. */
export type Problem =
  | { problem: "name-taken"; name: string }
  | { problem: "wrong-pin" }
  | { problem: "signed-out" }
  | { problem: "pin-reset" }
  | { problem: "pin-chosen" }
  | { problem: "not-the-laptop" }
  | { problem: "not-understood" };

/** A no with a reason the person can act on. Pages and the API are bundled apart, so it is known by its mark and not by its class. */
export class Refused extends Error {
  readonly refused = true;
  constructor(message: string, public status = 400) { super(message); }
  static [Symbol.hasInstance](e: unknown) { return !!e && typeof e === "object" && (e as { refused?: unknown }).refused === true; }
}

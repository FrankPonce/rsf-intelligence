/** A request the app turns down, in words the reader can act on. */
export class Refused extends Error { constructor(message: string, public status = 400) { super(message); } }

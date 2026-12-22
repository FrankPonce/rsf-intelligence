import { describe, expect, it } from "vitest";
import { twinOf } from "@/db/intel";

const org = (id: string, name: string, website: string | null = null, cohort = "institution") => ({ id, name, website, cohort });
describe("which record a find belongs to", () => {
  const is = (name: string, site: string | null, ps: ReturnType<typeof org>[]) => twinOf({ name, site }, ps)?.id ?? null;
  it("goes by the name before the web address", () => expect(is("Summit Supply", "https://shared.org/b", [org("alder", "Alder Fund", "https://shared.org/a"), org("summit", "Summit Supply", "https://shared.org/b")])).toBe("summit"));
  it("ignores an address several records share, and uses one that is theirs alone", () => { const ps = [org("a", "Alder Fund", "https://shared.org"), org("b", "Birch Fund", "https://shared.org"), org("c", "Cedar Works", "https://cedar.com")]; expect(is("Dogwood Trust", "https://shared.org", ps)).toBeNull(); expect(is("The Cedar Giving Program", "https://www.cedar.com/giving", ps)).toBe("c"); });
  it("does not take a place for a name", () => { expect(is("The San Francisco Foundation", "https://sff.org", [org("team", "San Francisco Giants", "https://mlb.com")])).toBeNull(); expect(is("Driscoll's", null, [org("d", "Driscoll's Charitable Giving")])).toBe("d"); });
});

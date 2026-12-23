export const day = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
/** Times are shown as in Santa Cruz, so they read the same for everyone and wherever the page is built. */
export const at = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Los_Angeles" });
export const todayAtHome = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

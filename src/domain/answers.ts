/** What each answer to a question changes, said before anybody presses save. No I/O. */
export type Choice = { value: string; label: string; then: string; open?: boolean };
export function choices(kind: string, org: string): Choice[] {
  if (kind === "gate") return [{ value: "pass", label: "Yes", then: `This rule counts as met for ${org}. When none are left open, RSF is ready to ask them.` }, { value: "fail", label: "No", then: `${org} is marked closed to RSF for now, so the app stops suggesting that RSF apply.` }, { value: "unresolved", label: "Not sure", then: `The question stays on the list and ${org} stays where it is.`, open: true }];
  if (kind === "route") return [{ value: "confirmed", label: "Yes", then: `The introduction to ${org} counts as real, and it shows as confirmed on the map.` }, { value: "declined", label: "No", then: `The app stops counting on that introduction. RSF would write to ${org} directly.` }];
  if (kind === "event") return [{ value: "yes", label: "Yes", then: "Sponsor requests for the next tournament can quote its date and packages." }, { value: "no", label: "Not yet", then: "Sponsor requests go on without a price until the date and packages are set." }];
  return [{ value: "yes", label: "Yes", then: `${org} counts as a past supporter. RSF can thank them and open a renewal.` }, { value: "no", label: "No", then: `RSF would introduce itself to ${org} instead of calling it a renewal.` }, { value: "unsure", label: "Not sure", then: `Nobody writes to ${org} as a past supporter until somebody at RSF knows.`, open: true }];
}

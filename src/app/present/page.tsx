import { Present, type Slide } from "@/components/present"; import { getProspects } from "@/db/queries";
// Leadership view: no contact details, staff notes or route guesses on screen.
export default async function Page() {
  const five = (await getProspects()).filter((p) => p.rank).sort((a, b) => a.rank! - b.rank!);
  const slides: Slide[] = [{ title: "Who to approach next", lines: ["Recommendations for RSF leadership"] }, { title: "First, second, third", ordered: true, lines: five.slice(0, 3).map((p) => p.name + ". " + p.need + ".") },
    ...five.map((p) => ({ title: p.name, lines: [`Could support: ${p.need}`, p.action?.ask ? `Ask: ${p.action.ask}` : "Ask not set yet", `Size: ${p.size.text}`, ...(p.rankReason ? [p.rankReason] : []), ...p.gates.filter((g) => g.state !== "pass").map((g) => `${g.state === "fail" ? "Not met" : "Ask first"}: ${g.rule}`)] })),
    { title: "What we need from you", lines: ["An owner and date for the first three", "Answers to the few questions only RSF can settle", "Which RSF outcomes we may share outside"] }];
  return <Present slides={slides} record={!process.env.RSF_HOSTED} />;
}

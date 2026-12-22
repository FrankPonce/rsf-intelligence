import { redirect } from "next/navigation";
import Overview from "./overview/page";
export const dynamic = "force-dynamic";
/** RSF opens the viewing copy on finished work. Whoever runs the research opens on what is next. */
export default function Home() { if (process.env.RSF_HOSTED) redirect("/start"); return <Overview />; }

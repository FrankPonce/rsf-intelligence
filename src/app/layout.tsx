import "@fontsource-variable/inter";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800-italic.css";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { DATASET, LOOK, PUBLIC } from "@/db/client";
import { getCounts } from "@/db/queries";
import { cookies } from "next/headers";
import { HOSTED } from "./guard";
import { entered } from "@/proxy";
import { startClock } from "@/research/engine";
import { Sidebar } from "@/components/sidebar";

export const metadata: Metadata = { title: "RSF Intelligence", description: "Who RSF should approach next, and why", robots: "noindex" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0b0b0c" };
export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: React.ReactNode }) {
  // The passcode page shares this layout, so nothing is read from the database until someone is in.
  if (HOSTED && !PUBLIC && !entered((await cookies()).get("rsf")?.value)) return <html lang="en"><body suppressHydrationWarning>{children}</body></html>;
  const counts = await getCounts(); startClock();
  return (
    <html lang="en">{/* Browser extensions add classes to body before React loads; that is not an app error. */}<body className={LOOK ? "viewing" : undefined} suppressHydrationWarning>
      <div className="shell"><Sidebar counts={counts} demo={DATASET === "demo"} hosted={HOSTED} look={LOOK} /><main className="main">{children}</main></div>
    </body></html>
  );
}

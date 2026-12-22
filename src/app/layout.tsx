import "@fontsource-variable/inter";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800-italic.css";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import type { Metadata } from "next";
import { DATASET } from "@/db/client";
import { getCounts } from "@/db/queries";
import { Sidebar } from "@/components/sidebar";

export const metadata: Metadata = { title: "RSF Intelligence", description: "Who RSF should approach next, and why", robots: "noindex" };
export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const counts = await getCounts();
  return (
    <html lang="en">{/* Browser extensions add classes to body before React loads; that is not an app error. */}<body suppressHydrationWarning>
      <div className="shell"><Sidebar counts={counts} demo={DATASET === "demo"} /><main className="main">{children}</main></div>
    </body></html>
  );
}

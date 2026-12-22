import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "exceljs", "docx", "pdfkit", "unpdf", "sharp"],
  distDir: process.env.RSF_DIST ? process.env.RSF_DIST : process.env.RSF_HOSTED ? ".next" : process.env.RSF_DATASET === "demo" ? ".next-demo" : ".next",
  // The hosted copy reads these at run time. Everything private stays out of the bundle except the saved database itself.
  outputFileTracingIncludes: { "/**": [process.env.RSF_PUBLIC ? "./hosted/demo.tar.gz" : "./hosted/db.tar.gz", "./assets/fonts/*.ttf", "./public/brand/*", "./public/photos/*", "./contracts/**", "./node_modules/@electric-sql/pglite/dist/*.{js,wasm,data}"] },
  outputFileTracingExcludes: { "/**": ["./data/**", "./build-pack/**", "./.cache/**", "./.git/**", "./.next/cache/**", "./.next/dev/**", "./.next-demo/**", "./tests/**", "./fixtures/**", "./.env*", "./node_modules/typescript/**", "./node_modules/vitest/**", "./node_modules/@esbuild/**", "./node_modules/@rolldown/**", "./node_modules/@next/swc*/**"] },
  // Menu pages load ahead and stay for a few minutes, so switching is instant. Any save clears them (useSend refreshes).
  experimental: { staleTimes: { dynamic: 120, static: 300 } },
  devIndicators: false,
  agentRules: false,
  allowedDevOrigins: ["localhost", "127.0.0.1"],
};
export default config;

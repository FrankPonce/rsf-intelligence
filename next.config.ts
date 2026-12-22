import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "exceljs", "docx", "pdfkit", "unpdf", "sharp"],
  distDir: process.env.RSF_DIST ? process.env.RSF_DIST : process.env.RSF_HOSTED ? ".next" : process.env.RSF_DATASET === "demo" ? ".next-demo" : ".next",
  // The hosted copy reads these at run time. Everything private stays out of the bundle except the saved database itself.
  outputFileTracingIncludes: { "/**": ["./hosted/db.tar.gz", "./assets/fonts/*.ttf", "./public/brand/*", "./public/photos/*", "./contracts/**", "./node_modules/@electric-sql/pglite/dist/*.{js,wasm,data}"] },
  outputFileTracingExcludes: { "/**": ["./data/**", "./build-pack/**", "./.cache/**", "./.git/**", "./.next/cache/**", "./.next/dev/**", "./.next-demo/**", "./tests/**", "./fixtures/**", "./.env*", "./node_modules/typescript/**", "./node_modules/vitest/**", "./node_modules/@esbuild/**", "./node_modules/@rolldown/**", "./node_modules/@next/swc*/**"] },
  devIndicators: false,
  agentRules: false,
  allowedDevOrigins: ["localhost", "127.0.0.1"],
};
export default config;

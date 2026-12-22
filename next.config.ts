import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "exceljs", "docx", "pptxgenjs", "pdfkit", "unpdf", "sharp"],
  distDir: process.env.RSF_DATASET === "demo" ? ".next-demo" : ".next",
  devIndicators: false,
  agentRules: false,
  allowedDevOrigins: ["localhost", "127.0.0.1"],
};
export default config;

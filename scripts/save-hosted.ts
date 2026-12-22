// Saves the database a hosted copy opens. `npm run hosted:save` saves the private one: stop the app first, one program at a time can use it.
// `npm run hosted:demo` saves the open portfolio copy, built from the fictional records only.
import fs from "node:fs";
const open = process.argv.includes("demo"); if (open) { process.env.RSF_DATASET = "demo"; process.env.RSF_DB_DIR = "memory://"; }
(async () => {
  const { DATASET, db } = await import("../src/db/client"), q = await db(), file = open ? "hosted/demo.tar.gz" : "hosted/db.tar.gz"; if (open) { if (DATASET !== "demo") throw new Error("Refusing to save anything but the demo."); await (await import("../src/db/runs")).takeIn(); console.log(`Drew ${await (await import("./demo-portraits")).drawPortraits(q)} portraits`); console.log("Filled", await (await import("./demo-desk")).fillDesk(q)); }
  const blob = await q.dumpDataDir("gzip"); fs.mkdirSync("hosted", { recursive: true }); fs.writeFileSync(file, Buffer.from(await blob.arrayBuffer()));
  console.log(`Saved ${file}, ${(blob.size / 1048576).toFixed(1)} MB`); await q.close(); process.exit(0);
})();

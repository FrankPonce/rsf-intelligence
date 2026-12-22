// Saves the private database as the file the hosted viewing copy opens. Stop the app first: one program at a time can use it.
import fs from "node:fs";
(async () => {
  const { db } = await import("../src/db/client"), q = await db(), blob = await q.dumpDataDir("gzip");
  fs.mkdirSync("hosted", { recursive: true }); fs.writeFileSync("hosted/db.tar.gz", Buffer.from(await blob.arrayBuffer()));
  console.log(`Saved hosted/db.tar.gz, ${(blob.size / 1048576).toFixed(1)} MB`); await q.close(); process.exit(0);
})();

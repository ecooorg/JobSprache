// Restores a backup folder and verifies the row counts.
// Usage: node scripts/data-restore.mjs <backup-dir> <target>
//   memory          a throw-away SQLite database in memory (nightly check of the files)
//   temporary-d1    a new D1 database that is deleted afterwards (full rehearsal)
//   <database-id>   an existing, empty D1 database (real recovery)
import { restore } from "./backup-lib.mjs";

const [dir, target] = process.argv.slice(2);
if (!dir || !target) throw new Error("usage: data-restore.mjs <backup-dir> memory|temporary-d1|<database-id>");

async function inMemory() {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(":memory:");
  return restore(async (sql) => {
    if (/^\s*SELECT/i.test(sql)) return db.prepare(sql).all();
    db.exec(sql);
    return [];
  }, dir);
}

async function inD1() {
  const d1 = await import("./cloudflare-d1.mjs");
  if (target !== "temporary-d1") return restore(d1.query(target), dir);
  const id = await d1.createDatabase(`jobsprache-restore-rehearsal-${Date.now()}`);
  try {
    return await restore(d1.query(id), dir);
  } finally {
    await d1.deleteDatabase(id);
  }
}

const result = await (target === "memory" ? inMemory() : inD1());
console.log(`Restore verified (${target === "memory" || target === "temporary-d1" ? target : "D1"}): ${result.tables} tables, ${result.rows} rows.`);

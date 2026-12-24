// Copies every D1 table into a folder of the private data repository.
// Usage: node scripts/data-backup.mjs <backup-dir>
import { backup } from "./backup-lib.mjs";
import { DATABASE_ID, query } from "./cloudflare-d1.mjs";

const [dir] = process.argv.slice(2);
if (!dir) throw new Error("usage: data-backup.mjs <backup-dir>");
const { tables } = await backup(query(DATABASE_ID), dir);
console.log(Object.entries(tables).map(([name, t]) => `${name}: ${t.rows}`).join("\n"));

// Export and restore of the D1 database. `run(sql)` executes one SQL request and returns its rows.
// Nothing here prints data: the workflow logs of this public repository show counts only.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Secrets never go to GitHub: session tokens of login tickets and in-flight claims, and password hashes.
// After a restore the learner accounts and progress are back; the Owner gives out new passwords.
export const EXCLUDED_TABLES = ["analysis_claims", "auth_attempts", "learner_passwords", "live_tickets"];
const PAGE = 500;
export const ROWS_PER_FILE = 50_000; // keeps every file far below GitHub's size limit
const BATCH_CHARS = 50_000;

const TABLES =
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' ORDER BY name";
const SCHEMA =
  "SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' ORDER BY type = 'table' DESC, name";

const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const quote = (name) => `"${name.replaceAll('"', '""')}"`;

export function literal(value) {
  if (value === null) return "NULL";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string" && !value.includes("\0")) return `'${value.replaceAll("'", "''")}'`;
  throw new Error("unsupported value type in the database");
}

/**
 * @returns {Promise<{ tables: Record<string, { rows: number, files: string[] }>, files: Record<string, string> }>}
 */
export async function backup(run, dir) {
  const manifestFile = join(dir, "manifest.json");
  const previous = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")) : null;
  mkdirSync(join(dir, "d1"), { recursive: true });
  const files = {};
  const save = (name, text) => {
    writeFileSync(join(dir, name), text);
    files[name] = sha256(text);
  };
  save("d1/_schema.sql", `${(await run(SCHEMA)).map((s) => `${s.sql};`).join("\n")}\n`);
  const tables = {};
  for (const { name } of await run(TABLES)) {
    if (EXCLUDED_TABLES.includes(name)) continue;
    const table = { rows: 0, files: [] };
    let part = [];
    const flush = () => {
      const file = `d1/${name}.${String(table.files.length).padStart(3, "0")}.jsonl`;
      save(file, part.map((row) => `${JSON.stringify(row)}\n`).join(""));
      table.files.push(file);
      part = [];
    };
    // Paged by rowid, so rows added or removed meanwhile cannot shift a page.
    for (let last = 0; ; ) {
      const rows = await run(`SELECT rowid AS _rowid, * FROM ${quote(name)} WHERE rowid > ${Number(last)} ORDER BY rowid LIMIT ${PAGE}`);
      for (const { _rowid, ...row } of rows) {
        last = _rowid;
        part.push(row);
        table.rows++;
        if (part.length === ROWS_PER_FILE) flush();
      }
      if (rows.length < PAGE) break;
    }
    if (part.length) flush();
    tables[name] = table;
  }
  // The app never deletes events. Fewer of them means an emptied or wrong database: keep the good copy.
  if ((tables.events?.rows ?? 0) < (previous?.tables.events?.rows ?? 0)) {
    throw new Error("the database has fewer events than the last backup, nothing was committed");
  }
  const manifest = { generatedAt: new Date().toISOString(), excludedTables: EXCLUDED_TABLES, tables, files };
  writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 1)}\n`);
  return manifest;
}

// Restores into an empty database and compares every table with the manifest.
export async function restore(run, dir) {
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
  const read = (name) => {
    const text = readFileSync(join(dir, name), "utf8");
    if (sha256(text) !== manifest.files[name]) throw new Error(`${name} does not match its checksum`);
    return text;
  };
  if ((await run(TABLES)).length) throw new Error("the target database is not empty");
  for (const statement of read("d1/_schema.sql").split(/;\n/)) if (statement.trim()) await run(statement);
  let total = 0;
  for (const [name, table] of Object.entries(manifest.tables)) {
    let batch = "";
    for (const file of table.files) {
      for (const line of read(file).split("\n")) {
        if (!line) continue;
        const row = JSON.parse(line);
        const columns = Object.keys(row).map(quote).join(", ");
        const insert = `INSERT INTO ${quote(name)} (${columns}) VALUES (${Object.values(row).map(literal).join(", ")});\n`;
        if (batch && batch.length + insert.length > BATCH_CHARS) {
          await run(batch);
          batch = "";
        }
        batch += insert;
      }
    }
    if (batch) await run(batch);
    const [{ n }] = await run(`SELECT COUNT(*) AS n FROM ${quote(name)}`);
    if (Number(n) !== table.rows) throw new Error(`table ${name}: expected ${table.rows} rows, restored ${n}`);
    total += table.rows;
  }
  return { tables: Object.keys(manifest.tables).length, rows: total };
}

import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { backup, literal, restore } from "../scripts/backup-lib.mjs";

const migrations = new URL("../migrations/", import.meta.url);
const executor = (db: DatabaseSync) => async (sql: string) => {
  if (/^\s*SELECT/i.test(sql)) return db.prepare(sql).all() as Record<string, unknown>[];
  db.exec(sql);
  return [];
};

function source() {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(migrations).sort()) db.exec(readFileSync(new URL(file, migrations), "utf8"));
  const event = db.prepare("INSERT INTO events (level, kind, message, value_ms, version) VALUES ('info', 'k', ?, ?, '1')");
  for (let i = 0; i < 1201; i++) event.run(`it's; line\n${i} Ünïcode`, i % 2 ? i : null);
  db.exec("INSERT INTO live_tickets (token_hash, expires_at) VALUES ('secret-hash', '2030-01-01')");
  db.exec("INSERT INTO learner_passwords (learner, hash) VALUES (101, 'secret-hash-of-password')");
  return db;
}

describe("database backup", () => {
  it("restores every row and leaves session tokens and password hashes out", async () => {
    const dir = mkdtempSync(join(tmpdir(), "backup-"));
    const db = source();
    const manifest = await backup(executor(db), dir);
    expect(manifest.tables.events.rows).toBe(1201);
    expect(manifest.tables.live_tickets).toBeUndefined();
    expect(manifest.tables.learner_passwords).toBeUndefined();
    for (const file of Object.keys(manifest.files).filter((f) => f.endsWith(".jsonl"))) {
      expect(readFileSync(join(dir, file), "utf8")).not.toContain("secret-hash");
    }
    const copy = new DatabaseSync(":memory:");
    expect((await restore(executor(copy), dir)).rows).toBe(1201);
    const all = "SELECT * FROM events ORDER BY id";
    expect(copy.prepare(all).all()).toEqual(db.prepare(all).all());
    await expect(restore(executor(copy), dir)).rejects.toThrow("not empty");
  });

  it("does not overwrite a good copy with an emptied database", async () => {
    const dir = mkdtempSync(join(tmpdir(), "backup-"));
    const db = source();
    await backup(executor(db), dir);
    db.exec("DELETE FROM events");
    await expect(backup(executor(db), dir)).rejects.toThrow("fewer events");
  });

  it("refuses a damaged file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "backup-"));
    await backup(executor(source()), dir);
    writeFileSync(join(dir, "d1/events.000.jsonl"), "");
    await expect(restore(executor(new DatabaseSync(":memory:")), dir)).rejects.toThrow("checksum");
  });

  it("escapes values", () => {
    expect([literal(null), literal(1.5), literal("a'b")]).toEqual(["NULL", "1.5", "'a''b'"]);
    expect(() => literal({})).toThrow();
  });
});

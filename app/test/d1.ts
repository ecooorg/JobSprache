// Minimal D1 adapter over node:sqlite, so tests run the real migrations and SQL.
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

export function testDb() {
  const sqlite = new DatabaseSync(":memory:");
  for (const file of readdirSync("migrations").sort()) sqlite.exec(readFileSync(`migrations/${file}`, "utf8"));
  const statement = (sql: string, args: SQLInputValue[] = []) => ({
    bind: (...next: SQLInputValue[]) => statement(sql, next),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }),
  });
  let batchQueue: Promise<unknown> = Promise.resolve();
  const batch = (all: { run: () => Promise<unknown> }[]) => {
    const current = batchQueue.then(async () => {
      sqlite.exec("BEGIN");
      try {
        const results = [];
        for (const one of all) results.push(await one.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    });
    batchQueue = current.then(() => undefined, () => undefined);
    return current;
  };
  return { sqlite, db: { prepare: (sql: string) => statement(sql), batch } as unknown as D1Database };
}

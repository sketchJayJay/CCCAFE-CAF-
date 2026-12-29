import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
export function openLedger(filename, migrations) {
  if (filename !== ":memory:") mkdirSync(dirname(filename), { recursive: true });
  const raw = new DatabaseSync(filename);
  raw.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;");
  raw.exec("CREATE TABLE IF NOT EXISTS schema_versions(name TEXT PRIMARY KEY NOT NULL)");
  const version = raw.prepare("SELECT 1 FROM schema_versions WHERE name=?");
  function transaction(fn) {
    raw.exec("BEGIN IMMEDIATE");
    try {
      const value = fn();
      raw.exec("COMMIT");
      return value;
    } catch (error) {
      raw.exec("ROLLBACK");
      throw error;
    }
  }
  for (const name of readdirSync(migrations)
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    transaction(() => {
      if (version.get(name)) return;
      raw.exec(readFileSync(resolve(migrations, name), "utf8"));
      raw.prepare("INSERT INTO schema_versions VALUES(?)").run(name);
    });
  }
  function prepare(sql, params = []) {
    const stmt = raw.prepare(sql);
    function run() {
      const r = stmt.run(...params);
      return { results: [], meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } };
    }
    return {
      bind: (...values) => prepare(sql, values),
      first: () => stmt.get(...params),
      run,
      execute: () => (stmt.columns().length ? { results: stmt.all(...params), meta: {} } : run()),
    };
  }
  return { raw, prepare, batch: (list) => transaction(() => list.map((s) => s.execute())) };
}

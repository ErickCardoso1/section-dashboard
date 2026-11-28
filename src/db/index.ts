import "server-only";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";
import fs from "node:fs";
import * as schema from "./schema";

export const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "date");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

function openDatabase(): BetterSQLite3Database<typeof schema> {
  const file = path.resolve(/*turbopackIgnore: true*/ process.env.DB_FILE_NAME ?? "./data/painel.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle({ client: sqlite, schema });

  migrate(db, { migrationsFolder: path.resolve(/*turbopackIgnore: true*/ process.cwd(), "drizzle") });
  sqlite
    .prepare("INSERT OR IGNORE INTO chief (id, name, rank, status) VALUES (1, '', 'Chefe', 'present')")
    .run();
  return db;
}

// Reaproveita a conexão entre recarregamentos do modo dev
const g = globalThis as unknown as { __dashboardDb?: ReturnType<typeof openDatabase> };
const connection = () => g.__dashboardDb ?? (g.__dashboardDb = openDatabase());

/**
 * O banco só abre (e migra) no primeiro uso de verdade. Assim o `next build`,
 * que carrega as rotas em vários processos ao mesmo tempo, não toca no banco.
 */
export const db = new Proxy({} as ReturnType<typeof openDatabase>, {
  get(_target, prop) {
    const real = connection();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

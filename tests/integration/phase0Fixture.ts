
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { postgis } from "@electric-sql/pglite-postgis";

const migrations = new URL("../../supabase/migrations/", import.meta.url);

export async function createPhase0Fixture(through?: string) {
  const db = new PGlite({ extensions: { postgis, uuid_ossp, pgcrypto } });
  try {
    // Model the Auth and API roles the migrations use. The production Auth
    // service and HTTP gateway are exercised separately from this fixture.
    await db.exec(await readFile(new URL("./phase0Bootstrap.sql", import.meta.url), "utf8"));
    for (const migration of (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort()) {
      if (through && migration.slice(0, 4) > through) break;
      try {
        await db.exec(await readFile(new URL(migration, migrations), "utf8"));
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(`Migration ${migration}: ${detail}`, { cause: error });
      }
    }
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

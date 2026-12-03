
import { readFile, writeFile } from "node:fs/promises";
import { findLanguage, introspect, resolveOptions } from "@supabase/typegen";
import { createPhase0Fixture } from "../tests/integration/phase0Fixture.ts";

const db = await createPhase0Fixture();
try {
  const language = findLanguage("typescript");
  if (!language?.inProcess) throw new Error("Supabase TypeScript generator is unavailable.");
  const schema = await introspect(db, { includedSchemas: ["public"] });
  const options = resolveOptions(language.name, language.options, {
    "detect-one-to-one-relationships": true,
    "default-schema": "public",
  });
  const types = await language.generate(schema, options, { cwd: process.cwd(), env: process.env });
  if (!types.includes("export type Database") || !types.includes("recover_donor_coordination")) {
    throw new Error("Supabase type generation did not include the migrated application schema.");
  }

  const target = new URL("../src/types/database.ts", import.meta.url);
  const generated = "// Generated from the disposable migrated schema. Run npm run db:types.\n" + types.trimEnd() + "\n";
  if (process.argv.includes("--check")) {
    const committed = await readFile(target, "utf8");
    if (committed.replaceAll("\r\n", "\n") !== generated) {
      throw new Error("Database types are stale. Run npm run db:types.");
    }
  } else {
    await writeFile(target, generated);
  }
} finally {
  await db.close();
}

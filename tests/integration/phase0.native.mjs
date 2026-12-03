
import { execFile } from "node:child_process";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const dockerMode = process.argv.includes("--docker");
const database = "bloodconnect_phase0_test";
if (!dockerMode && (process.env.PGHOST !== "127.0.0.1" || process.env.PGDATABASE !== database)) {
  throw new Error("Use an empty disposable local database named bloodconnect_phase0_test on 127.0.0.1.");
}

const run = promisify(execFile);
const env = { ...process.env, PGOPTIONS: "-c search_path=public,extensions -c statement_timeout=20000" };
delete env.PGSERVICE;
delete env.PGSERVICEFILE;
delete env.PGHOSTADDR;
const options = { env, timeout: 30_000, windowsHide: true };
const container = "bloodconnect-phase0-native";
const flags = ["-X", "-Atq", "-v", "ON_ERROR_STOP=1"];
function dockerPsql(dbName, args, input) {
  return new Promise((resolve, reject) => {
    const child = execFile("docker", [
      "exec", "-i", "--env", `PGOPTIONS=${env.PGOPTIONS}`, container,
      "psql", "-U", "postgres", "-d", dbName, ...flags, ...args,
    ], options, (error, stdout, stderr) => error ? reject(error) : resolve({ stdout, stderr }));
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}
async function psql(...args) {
  if (!dockerMode) return run("psql", [...flags, ...args], options);
  const file = args.indexOf("-f");
  if (file === -1) return dockerPsql(database, args);
  const sql = await readFile(args[file + 1], "utf8");
  return dockerPsql(database, ["-1", "-f", "-"], sql);
}
const asService = "set request.jwt.claim.role = 'service_role'; set role service_role;";
async function query(sql) {
  return (await psql("-c", asService + sql)).stdout.trim();
}

const migrationPath = new URL("../../supabase/migrations/", import.meta.url);
if (dockerMode) {
  const image = await run("docker", ["inspect", "--format", "{{.Config.Image}}", container], options);
  if (image.stdout.trim() !== "postgis/postgis:17-3.5") {
    throw new Error("Unexpected native fixture container image.");
  }
  await dockerPsql("postgres", ["-c", "create database bloodconnect_phase0_test template template0"]);
}
await psql("-1", "-f", fileURLToPath(new URL("./phase0Bootstrap.sql", import.meta.url)));
for (const migration of (await readdir(migrationPath)).filter((name) => name.endsWith(".sql")).sort()) {
  await psql("-1", "-f", fileURLToPath(new URL(migration, migrationPath)));
}

const requester = "00000000-0000-4000-8000-000000000001";
const donorA = "00000000-0000-4000-8000-000000000002";
const donorB = "00000000-0000-4000-8000-000000000003";
const request = "00000000-0000-4000-8000-000000000004";
const matchA = "00000000-0000-4000-8000-000000000005";
const matchB = "00000000-0000-4000-8000-000000000006";

await psql("-c", `
  set request.jwt.claim.role = 'service_role';
  insert into auth.users (id) values ('${requester}'), ('${donorA}'), ('${donorB}');
  insert into donor_profiles (user_id, blood_group) values ('${donorA}', 'O_NEG'), ('${donorB}', 'O_NEG');
  insert into donor_availability (donor_id, is_available) select id, true from donor_profiles;
  insert into blood_requests (id, requester_id, blood_group, quantity_units, urgency, location, contact_name, contact_phone)
  values ('${request}', '${requester}', 'A_POS', 1, 'HIGH',
    extensions.st_setsrid(extensions.st_makepoint(90.4, 23.8), 4326)::extensions.geography,
    'Fixture', '+8801000000000');
  update blood_requests set status = 'MATCHING' where id = '${request}';
  insert into blood_request_matches (id, blood_request_id, donor_id, status)
  select case when user_id = '${donorA}' then '${matchA}'::uuid else '${matchB}'::uuid end,
    '${request}', id, 'MATCHED' from donor_profiles;
`);

const accepts = await Promise.allSettled([
  query(`begin; select accept_blood_request_match('${matchA}', '${donorA}'); select pg_sleep(1); commit;`),
  query(`begin; select accept_blood_request_match('${matchB}', '${donorB}'); select pg_sleep(1); commit;`),
]);
assert.equal(accepts.filter((result) => result.status === "fulfilled").length, 1);
const lost = accepts.find((result) => result.status === "rejected");
assert.match(String(lost?.reason), /BC_REQUEST_NOT_MATCHING/);
assert.equal(await query(`select count(*) from blood_request_matches where blood_request_id='${request}' and status='ACCEPTED';`), "1");
console.log("PASS concurrent acceptance commits one winner");

const [winner, donor] = (await query(`
  select m.id, d.user_id from blood_request_matches m join donor_profiles d on d.id=m.donor_id
  where m.blood_request_id='${request}' and m.status='ACCEPTED';
`)).split("|");
await query(`select mark_donor_on_the_way('${winner}', '${donor}');`);
await psql("-c", `
  alter table blood_requests disable trigger user;
  update blood_requests set updated_at=statement_timestamp() - interval '61 minutes' where id='${request}';
  alter table blood_requests enable trigger user;
`);

await Promise.all([
  query(`begin; select confirm_coordinated_donation('${request}', '${requester}', '${winner}'); select pg_sleep(1); commit;`),
  query("select * from process_donor_coordination_inactivity();"),
]);
assert.equal(await query(`select status from blood_requests where id='${request}';`), "COMPLETED");
assert.equal(await query(`select count(*) from donations where blood_request_id='${request}';`), "1");
assert.equal(await query(`select recover_donor_coordination('${winner}', 'CONFIRM_NO_DONATION', '${requester}');`), "UNCHANGED");
console.log("PASS concurrent completion and on-the-way inactivity preserve one donation");

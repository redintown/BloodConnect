
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(process.env.RUN_DB_INTEGRATION, "1", "Enable the disposable integration suite explicitly");
assert(url, "Configure the disposable Supabase URL");
const { protocol, hostname } = new URL(url);
assert(protocol === "http:" && ["127.0.0.1", "localhost"].includes(hostname), "Use a disposable loopback Supabase project");
assert(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY, "Supply disposable fixture keys");
const auth = { persistSession: false, autoRefreshToken: false };
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth });

async function result(query) {
  const { data, error } = await query;
  assert.ifError(error);
  return data;
}

async function account() {
  const email = `legacy-${randomUUID()}@example.com`;
  const password = randomUUID();
  const { user } = await result(admin.auth.admin.createUser({ email, password, email_confirm: true }));
  const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth });
  const { session } = await result(client.auth.signInWithPassword({ email, password }));
  return { id: user.id, client, session };
}

async function donor(bloodGroup) {
  const user = await account();
  const profile = await result(admin.from("donor_profiles").insert({
    user_id: user.id, blood_group: bloodGroup,
  }).select("id").single());
  await result(admin.from("donor_availability").insert({ donor_id: profile.id, is_available: true }));
  return { profile: profile.id, user: user.id };
}

const requester = await account();
const donorA = await donor("O_NEG");
const donorB = await donor("A_POS");
const incompatible = await donor("AB_POS");

async function request(donors) {
  const id = await result(requester.client.rpc("create_own_blood_request", {
    p_blood_group: "A_POS", p_quantity_units: 1, p_urgency: "HIGH", p_lat: 23.8, p_lng: 90.4,
    p_contact_name: "Legacy Fixture", p_contact_phone: "+8801000000000", p_hospital_name_freeform: "Fixture Hospital",
  }));
  await result(admin.from("blood_requests").update({ status: "MATCHING" }).eq("id", id));
  const matches = [];
  for (const entry of donors) {
    const inserted = await result(admin.from("blood_request_matches").insert({
      blood_request_id: id, donor_id: entry.profile, status: "MATCHED",
    }).select("id").single());
    matches.push(inserted.id);
  }
  return { id, matches };
}

const unique = await request([donorA, donorB]);
const race = await request([donorA, donorB]);
const mismatch = await request([incompatible]);
const completed = await request([donorA]);

await result(admin.rpc("accept_blood_request_match", { p_match_id: completed.matches[0], p_donor_user_id: donorA.user }));
await result(admin.rpc("mark_donor_on_the_way", { p_match_id: completed.matches[0], p_donor_user_id: donorA.user }));
await result(admin.rpc("confirm_coordinated_donation", {
  p_match_id: completed.matches[0], p_request_id: completed.id, p_requester_id: requester.id,
}));

const hospital = await account();
const approver = await account();
await result(admin.from("user_roles").insert({ user_id: approver.id, role: "ADMIN" }));
const organization = await result(hospital.client.rpc("submit_own_organization_application", {
  p_role: "HOSPITAL", p_name: "Legacy Hospital", p_phone: "+8801000000000",
  p_address: "Fixture Address", p_lat: 23.8, p_lng: 90.4,
}));
await result(admin.from("hospitals").update({ verification_status: "VERIFIED", verified_by: approver.id }).eq("id", organization));

const fixtures = {
  BC_IT_UNIQUE_REQUEST_ID: unique.id,
  BC_IT_UNIQUE_MATCH_A_ID: unique.matches[0],
  BC_IT_UNIQUE_MATCH_B_ID: unique.matches[1],
  BC_IT_MATCH_A_ID: race.matches[0],
  BC_IT_MATCH_B_ID: race.matches[1],
  BC_IT_DONOR_USER_A: donorA.user,
  BC_IT_DONOR_USER_B: donorB.user,
  BC_IT_INCOMPAT_MATCH_ID: mismatch.matches[0],
  BC_IT_INCOMPAT_DONOR_USER: incompatible.user,
  BC_IT_INVENTORY_OWNER_JWT: hospital.session.access_token,
  BC_IT_COMPLETED_REQUEST_ID: completed.id,
  BC_IT_COMPLETED_REQUESTER_ID: requester.id,
};

const vitest = fileURLToPath(new URL("../../node_modules/vitest/vitest.mjs", import.meta.url));
const run = spawnSync(process.execPath, [
  vitest, "run", "--config", "vitest.integration.config.ts", ...process.argv.slice(2),
], { env: { ...process.env, ...fixtures }, stdio: "inherit" });
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;

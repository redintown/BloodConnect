
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createPhase0Fixture } from "./phase0Fixture";

let db: PGlite;

beforeAll(async () => { db = await createPhase0Fixture(); }, 60_000);
beforeEach(async () => { await db.exec("begin"); });
afterEach(async () => { await db.exec("rollback"); });
afterAll(async () => { await db?.close(); });

async function first<T extends object>(sql: string, parameters: unknown[] = []): Promise<T> {
  const row = (await db.query<T>(sql, parameters)).rows[0];
  if (!row) throw new Error("Expected a database row");
  return row;
}

async function actor(role: "postgres" | "anon" | "authenticated" | "service_role", id = "") {
  await db.exec(`set local role ${role}`);
  await db.query("select set_config('request.jwt.claim.role', $1, true), set_config('request.jwt.claim.sub', $2, true)", [role, id]);
}

async function signup(initialRole?: string) {
  await actor("postgres");
  const id = randomUUID();
  await db.query("insert into auth.users values ($1, $2)", [
    id, JSON.stringify({ full_name: "Fixture User", initial_role: initialRole, onboarding_intent: initialRole }),
  ]);
  return id;
}

async function roles(id: string) {
  return (await db.query<{ role: string }>("select role from user_roles where user_id = $1 order by role", [id]))
    .rows.map((role) => role.role);
}

async function newRequest(requester: string, emergency = false, ageHours = 0) {
  await actor("service_role");
  return (await first<{ id: string }>(`
    insert into blood_requests
      (requester_id, blood_group, quantity_units, urgency, hospital_name_freeform, location,
       contact_name, contact_phone, created_at, is_emergency)
    values ($1, 'A_POS', 1, 'HIGH', 'Fixture Hospital',
      extensions.st_setsrid(extensions.st_makepoint(90.4, 23.8), 4326)::extensions.geography,
      'Fixture Contact', '+8801000000000', statement_timestamp() - make_interval(hours => $2), $3)
    returning id
  `, [requester, ageHours, emergency])).id;
}

async function newDonor(userId: string, lastDateDaysAgo: number | null = null) {
  await actor("service_role");
  const donorId = (await first<{ id: string }>(`
    insert into donor_profiles (user_id, blood_group, last_donation_date, location)
    values ($1, 'O_NEG', (statement_timestamp() at time zone 'UTC')::date - $2::int,
      extensions.st_setsrid(extensions.st_makepoint(90.4, 23.8), 4326)::extensions.geography)
    returning id
  `, [userId, lastDateDaysAgo])).id;
  await db.query("insert into donor_availability (donor_id, is_available, emergency_response_enabled) values ($1, true, true)", [donorId]);
  return donorId;
}

async function addMatch(requestId: string, donorId: string) {
  return (await first<{ id: string }>(`
    insert into blood_request_matches (blood_request_id, donor_id, status)
    values ($1, $2, 'MATCHED') returning id
  `, [requestId, donorId])).id;
}

async function coordination(onTheWay = false, ageHours = 0) {
  const requester = await signup();
  const donor = await signup("DONOR");
  const donorId = await newDonor(donor);
  const requestId = await newRequest(requester, false, ageHours);
  await db.query("update blood_requests set status = 'MATCHING' where id = $1", [requestId]);
  const matchId = await addMatch(requestId, donorId);
  await db.query("select accept_blood_request_match($1, $2)", [matchId, donor]);
  if (onTheWay) await db.query("select mark_donor_on_the_way($1, $2)", [matchId, donor]);
  return { requester, donor, donorId, requestId, matchId };
}

async function status(requestId: string) {
  return (await first<{ status: string }>("select status from blood_requests where id = $1", [requestId])).status;
}

async function recover(matchId: string, mode: string, id: string) {
  return (await first<{ outcome: string }>("select recover_donor_coordination($1, $2, $3) as outcome", [matchId, mode, id])).outcome;
}

const inactivity = () => first<{ reopened: number; expired: number; reviewed: number }>(
  "select * from process_donor_coordination_inactivity()"
);

describe("account bootstrap and role grants", () => {
  it.each([undefined, "ADMIN", "HOSPITAL", "BLOOD_BANK", "DONOR"])(
    "assigns only REQUESTER for signup metadata %s", async (requestedRole) => {
      const id = await signup(requestedRole);
      await actor("authenticated", id);
      expect(await roles(id)).toEqual(["REQUESTER"]);
      expect(await first("select full_name from profiles where id = $1", [id])).toEqual({ full_name: "Fixture User" });
    }
  );

  it("allows an authenticated caller to enable their own donor role idempotently", async () => {
    const id = await signup();
    await actor("authenticated", id);
    await db.exec("select enable_own_donor_role()");
    await db.exec("select enable_own_donor_role()");
    expect(await roles(id)).toEqual(["REQUESTER", "DONOR"]);
  });

  it("denies anonymous donor enrollment", async () => {
    await actor("anon");
    await expect(db.exec("select enable_own_donor_role()")).rejects.toMatchObject({ code: "42501" });
  });

  it.each([
    "insert into user_roles (user_id, role) values ($1, 'ADMIN')",
    "update user_roles set role = 'HOSPITAL' where user_id = $1",
    "delete from user_roles where user_id = $1",
  ])("rejects unauthorized role mutation %s", async (mutation) => {
    const id = await signup();
    await actor("authenticated", id);
    await expect(db.query(mutation, [id])).rejects.toMatchObject({ code: "42501" });
  });

  it.each([
    ["HOSPITAL", "hospitals", "own_hospital_location"],
    ["BLOOD_BANK", "blood_banks", "own_blood_bank_location"],
  ])("grants %s only after an administrator verifies its application", async (role, table, ownLocation) => {
    const applicant = await signup();
    const administrator = await signup();
    await actor("service_role");
    await db.query("insert into user_roles (user_id, role) values ($1, 'ADMIN')", [administrator]);
    await actor("authenticated", applicant);

    const apply = () => first<{ id: string }>(`
      select submit_own_organization_application($1, 'Fixture Organization', '+8801000000000',
        'Fixture address', 23.8, 90.4) as id
    `, [role]);
    const { id } = await apply();
    expect(await first(`select verification_status from ${table} where id = $1`, [id])).toEqual({ verification_status: "PENDING" });
    expect(await roles(applicant)).toEqual(["REQUESTER"]);

    await db.exec("savepoint role_check");
    await expect(db.exec(`select * from ${ownLocation}()`)).rejects.toThrow("BC_UNAUTHORIZED");
    await db.exec("rollback to role_check");

    await actor("service_role");
    await db.query(`update ${table} set verification_status = 'REJECTED', rejection_reason = 'Fixture rejection' where id = $1`, [id]);
    await actor("authenticated", applicant);
    expect((await apply()).id).toBe(id);
    await actor("service_role");
    await db.query(`update ${table} set verification_status = 'VERIFIED', verified_by = $2 where id = $1`, [id, administrator]);
    await actor("authenticated", applicant);
    expect(await roles(applicant)).toContain(role);
    expect(await first(`select * from ${ownLocation}()`)).toMatchObject({ latitude: 23.8, longitude: 90.4 });
  });

  it("preserves access for an existing organization role", async () => {
    const owner = await signup();
    await actor("service_role");
    await db.query("insert into user_roles (user_id, role) values ($1, 'HOSPITAL')", [owner]);
    await db.query(`
      insert into hospitals (user_id, name, phone, address, location, verification_status)
      values ($1, 'Existing Hospital', '+8801000000000', 'Fixture address',
        extensions.st_setsrid(extensions.st_makepoint(90.4, 23.8), 4326)::extensions.geography, 'VERIFIED')
    `, [owner]);
    await actor("authenticated", owner);
    expect(await roles(owner)).toContain("HOSPITAL");
    expect(await first("select * from own_hospital_location()")).toMatchObject({ latitude: 23.8, longitude: 90.4 });
  });
});

describe("live donation interval", () => {
  it("evaluates before, at, after and null dates in both candidate queries", async () => {
    const requester = await signup();
    const fresh = await signup();
    const boundary = await signup();
    const after = await signup();
    const none = await signup();
    const beforeId = await newDonor(fresh, 55);
    const boundaryId = await newDonor(boundary, 56);
    const afterId = await newDonor(after, 57);
    const noneId = await newDonor(none);
    // Emulate a cached flag written before the interval elapsed.
    await actor("postgres");
    await db.exec("alter table donor_profiles disable trigger user");
    await db.query("update donor_profiles set is_eligible = false where id in ($1, $2)", [boundaryId, afterId]);
    await db.exec("alter table donor_profiles enable trigger user");
    await actor("service_role");
    const expected = [boundaryId, afterId, noneId].sort();
    for (const rpc of ["find_nearby_match_candidates", "find_emergency_response_candidates"]) {
      const rows = (await db.query<{ donor_id: string }>(`select donor_id from ${rpc}(23.8, 90.4, $1, 5000)`, [requester])).rows;
      expect(rows.map((row) => row.donor_id).sort()).toEqual(expected);
    }
    expect(await first("select is_eligible from donor_profiles where id = $1", [beforeId])).toEqual({ is_eligible: false });
    expect(await first("select is_eligible from donor_profiles where id = $1", [boundaryId])).toEqual({ is_eligible: false });
  });

  it("re-checks the interval and rejection status at acceptance", async () => {
    const { donor, donorId, requestId, matchId } = await coordination();
    await recover(matchId, "WITHDRAW", donor);
    const other = await signup();
    const otherId = await newDonor(other, 55);
    const otherMatch = await addMatch(requestId, otherId);
    await db.exec("savepoint early_accept");
    await expect(db.query("select accept_blood_request_match($1, $2)", [otherMatch, other])).rejects.toThrow("BC_INELIGIBLE");
    await db.exec("rollback to early_accept");
    await db.query(`update donor_profiles set last_donation_date = null, verification_status = 'REJECTED' where id in ($1, $2)`, [donorId, otherId]);
    await expect(db.query("select accept_blood_request_match($1, $2)", [otherMatch, other])).rejects.toThrow("BC_INELIGIBLE");
  });
});

describe("approved request expiry and coordination recovery", () => {
  it("derives standard and emergency deadlines from creation and preserves explicit deadlines", async () => {
    const requester = await signup();
    const standard = await newRequest(requester);
    const emergency = await newRequest(requester, true);
    const hoursUntilExpiry = (id: string) => first<{ hours: number }>(`
      select (extract(epoch from expires_at - created_at)/3600)::int as hours from blood_requests where id = $1
    `, [id]);
    expect(await hoursUntilExpiry(standard)).toEqual({ hours: 24 });
    expect(await hoursUntilExpiry(emergency)).toEqual({ hours: 4 });

    await actor("authenticated", requester);
    await db.query(`update blood_requests set required_by = created_at + interval '2 hours', expires_at = null where id = $1`, [standard]);
    expect(await hoursUntilExpiry(standard)).toEqual({ hours: 2 });
  });

  it("expires overdue unmatched/no-match requests exactly once, invalidates outreach and protects terminal rows", async () => {
    const requester = await signup();
    const overdue = await newRequest(requester, true);
    const cancelled = await newRequest(requester, true, 5);
    const donor = await signup();
    const donorId = await newDonor(donor);
    await db.query("update blood_requests set status='NO_MATCH_FOUND' where id=$1", [overdue]);
    const matchId = await addMatch(overdue, donorId);
    await db.query("update blood_requests set required_by = statement_timestamp() - interval '1 second' where id=$1", [overdue]);
    await db.query("update blood_requests set status='CANCELLED' where id=$1", [cancelled]);
    expect(await first("select expire_due_blood_requests() as total")).toEqual({ total: 1 });
    expect(await first("select expire_due_blood_requests() as total")).toEqual({ total: 0 });
    expect(await status(overdue)).toBe("EXPIRED");
    expect(await status(cancelled)).toBe("CANCELLED");
    expect(await first("select status from blood_request_matches where id = $1", [matchId])).toEqual({ status: "EXPIRED" });
  });

  it("accepts a replacement after voluntary withdrawal and denies the previous contact", async () => {
    const { requester, donor, requestId, matchId } = await coordination();
    expect(await first("select contact_phone from get_active_donor_coordination_contact($1, $2)", [matchId, donor]))
      .toEqual({ contact_phone: "+8801000000000" });
    expect(await recover(matchId, "WITHDRAW", donor)).toBe("MATCHING");
    expect(await recover(matchId, "WITHDRAW", donor)).toBe("UNCHANGED");
    expect((await db.query("select * from get_active_donor_coordination_contact($1, $2)", [matchId, donor])).rows).toEqual([]);
    expect(await first("select count(*)::int as count from notifications where recipient_id=$1 and match_id=$2", [requester, matchId])).toEqual({ count: 1 });

    const newUser = await signup();
    const newDonorId = await newDonor(newUser);
    const replacement = await addMatch(requestId, newDonorId);
    await db.query("select accept_blood_request_match($1, $2)", [replacement, newUser]);
    await db.query("select mark_donor_on_the_way($1, $2)", [replacement, newUser]);
    expect(await status(requestId)).toBe("DONOR_ON_THE_WAY");
    await expect(db.query("select confirm_coordinated_donation($1, $2, $3)", [requestId, requester, matchId]))
      .rejects.toThrow("BC_INVALID_STATUS");
  });

  it("releases an inactive accepted donor once using the original acceptance timestamp", async () => {
    const { requestId, matchId } = await coordination();
    expect(await inactivity()).toEqual({ reopened: 0, expired: 0, reviewed: 0 });
    await db.query("update blood_request_matches set responded_at = statement_timestamp() - interval '31 minutes' where id = $1", [matchId]);
    expect(await inactivity()).toEqual({ reopened: 1, expired: 0, reviewed: 0 });
    expect(await inactivity()).toEqual({ reopened: 0, expired: 0, reviewed: 0 });
    expect(await status(requestId)).toBe("MATCHING");
  });

  it("alerts for on-the-way inactivity and waits for the requester to confirm before reopening", async () => {
    const { requestId, matchId, requester, donor } = await coordination(true);
    expect(await inactivity()).toEqual({ reopened: 0, expired: 0, reviewed: 0 });
    // Temporarily suspend the timestamp-maintenance trigger to seed elapsed time.
    await actor("postgres");
    await db.exec("alter table blood_requests disable trigger user");
    await db.query("update blood_requests set updated_at = statement_timestamp() - interval '61 minutes' where id=$1", [requestId]);
    await db.exec("alter table blood_requests enable trigger user");
    await actor("service_role");
    expect(await inactivity()).toEqual({ reopened: 0, expired: 0, reviewed: 1 });
    expect(await inactivity()).toEqual({ reopened: 0, expired: 0, reviewed: 0 });
    expect(await recover(matchId, "WITHDRAW", donor)).toBe("UNCHANGED");
    expect(await status(requestId)).toBe("DONOR_ON_THE_WAY");
    expect(await recover(matchId, "CONFIRM_NO_DONATION", requester)).toBe("MATCHING");
  });

  it("keeps explicit on-the-way withdrawal under review and protects a completed request", async () => {
    const { requester, donor, requestId, matchId } = await coordination(true);
    expect(await recover(matchId, "WITHDRAW", donor)).toBe("REVIEW");
    expect(await recover(matchId, "WITHDRAW", donor)).toBe("UNCHANGED");
    await db.query("select confirm_coordinated_donation($1, $2, $3)", [requestId, requester, matchId]);
    expect(await recover(matchId, "CONFIRM_NO_DONATION", requester)).toBe("UNCHANGED");
    expect(await status(requestId)).toBe("COMPLETED");
    expect((await db.query("select * from get_active_donor_coordination_contact($1, $2)", [matchId, donor])).rows).toEqual([]);
  });

  it("lets a requester cancel after reopening and closes pending donor outreach", async () => {
    const { requester, donor, requestId, matchId } = await coordination();
    await recover(matchId, "WITHDRAW", donor);
    const newUser = await signup();
    const pending = await addMatch(requestId, await newDonor(newUser));
    await actor("authenticated", requester);
    await db.query("update blood_requests set status = 'CANCELLED' where id = $1", [requestId]);
    expect(await status(requestId)).toBe("CANCELLED");
    expect(await first("select status from blood_request_matches where id=$1", [pending])).toEqual({ status: "EXPIRED" });
  });
});

describe("cron lease and escalation idempotence", () => {
  it("rejects overlapping leases and prevents a stale holder from releasing a newer lease", async () => {
    await actor("service_role");
    const a = randomUUID();
    const b = randomUUID();
    const acquire = (id: string) => first("select acquire_escalation_cron_lease($1) as acquired", [id]);
    await expect(acquire(a)).resolves.toEqual({ acquired: true });
    await expect(acquire(b)).resolves.toEqual({ acquired: false });
    await db.query("select release_escalation_cron_lease($1)", [a]);
    await expect(acquire(b)).resolves.toEqual({ acquired: true });
    await db.query("select release_escalation_cron_lease($1)", [a]);
    await expect(acquire(a)).resolves.toEqual({ acquired: false });
  });

  it("publishes one event per stage and sends one notification per kind on retry", async () => {
    const requester = await signup();
    const requestId = await newRequest(requester, true);
    await db.query("update blood_requests set status='MATCHING' where id=$1", [requestId]);
    const publish = (prior: string | null = null) => db.query<{ id: string }>(
      "select id from publish_emergency_escalation($1, 'NO_RESPONSE', false, 50000, '{}'::jsonb, $2)", [requestId, prior]
    );
    const initial = (await publish()).rows[0];
    expect(initial).toBeDefined();
    expect((await publish()).rows).toHaveLength(0);
    expect((await publish(initial?.id)).rows).toHaveLength(1);
    expect((await publish(initial?.id)).rows).toHaveLength(0);
    expect(await first("select count(*)::int as count from emergency_events where status='OPEN' and blood_request_id=$1", [requestId])).toEqual({ count: 1 });
    expect(await first("select count(*)::int as count from notifications where recipient_id=$1 and blood_request_id=$2", [requester, requestId])).toEqual({ count: 2 });
    await db.query(`
      update emergency_events set status='RESOLVED', triggered_at=statement_timestamp() + interval '1 second',
        metadata = metadata || '{"closeReason":"ADMIN_RESOLVED"}'
      where blood_request_id=$1 and status='OPEN'
    `, [requestId]);
    expect((await publish()).rows).toHaveLength(0);
  });
});

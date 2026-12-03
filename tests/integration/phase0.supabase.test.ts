
import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { liveSupabaseEnabled, localSupabaseClient } from "./localSupabaseFixture";

const live = liveSupabaseEnabled ? describe : describe.skip;

live("Phase 0 live Supabase Auth and REST", () => {
  const accounts: string[] = [];

  afterEach(async () => {
    const admin = localSupabaseClient("service");
    for (const id of accounts.splice(0)) {
      const { error } = await admin.auth.admin.deleteUser(id);
      expect(error).toBeNull();
    }
  });

  async function signup(initialRole?: string) {
    const client = localSupabaseClient("anon");
    const { data, error } = await client.auth.signUp({
      email: `phase0-${randomUUID()}@example.com`,
      password: `Fixture-${randomUUID()}`,
      options: { data: { initial_role: initialRole, onboarding_intent: initialRole } },
    });
    if (data.user) accounts.push(data.user.id);
    expect(error).toBeNull();
    if (!data.user || !data.session) throw new Error("The disposable Auth fixture must disable email confirmation.");
    return { client, id: data.user.id };
  }

  it.each([undefined, "ADMIN", "HOSPITAL", "BLOOD_BANK"])("signs up with Requester for intent %s", async (intent) => {
    const { client, id } = await signup(intent);
    const { data, error } = await client.from("user_roles").select("role").eq("user_id", id);
    expect(error).toBeNull();
    expect(data).toEqual([{ role: "REQUESTER" }]);
    const denied = await client.from("user_roles").insert({ user_id: id, role: "ADMIN" });
    expect(denied.error?.code).toBe("42501");
  });

  it("enrolls a donor through their own authenticated session", async () => {
    const { client, id } = await signup("DONOR");
    const { error } = await client.rpc("enable_own_donor_role");
    expect(error).toBeNull();
    const { data } = await client.from("user_roles").select("role").eq("user_id", id);
    expect(data).toEqual(expect.arrayContaining([{ role: "REQUESTER" }, { role: "DONOR" }]));
    expect(data).toHaveLength(2);
  });

  it("opens organization access only after an administrator verifies a pending profile", async () => {
    const { client, id } = await signup("HOSPITAL");
    const administrator = await signup();
    const admin = localSupabaseClient("service");
    expect((await admin.from("user_roles").insert({ user_id: administrator.id, role: "ADMIN" })).error).toBeNull();

    const { data: application, error } = await client.rpc("submit_own_organization_application", {
      p_role: "HOSPITAL", p_name: "Fixture Hospital", p_phone: "+8801000000000",
      p_address: "Fixture Address", p_lat: 23.8, p_lng: 90.4,
    });
    expect(error).toBeNull();
    if (!application) throw new Error("Missing fixture application ID.");
    expect((await client.rpc("own_hospital_location")).error?.message).toContain("BC_UNAUTHORIZED");
    expect((await admin.from("hospitals").update({
      verification_status: "VERIFIED", verified_by: administrator.id,
    }).eq("id", application)).error).toBeNull();

    const { data: roles } = await client.from("user_roles").select("role").eq("user_id", id);
    expect(roles).toContainEqual({ role: "HOSPITAL" });
    expect((await client.rpc("own_hospital_location")).data).toEqual([{ latitude: 23.8, longitude: 90.4 }]);
    expect((await admin.from("hospitals").delete().eq("id", application)).error).toBeNull();
  });

  it("persists the approved default request deadline through PostgREST", async () => {
    const { client } = await signup();
    const { data: requestId, error } = await client.rpc("create_own_blood_request", {
      p_blood_group: "A_POS", p_quantity_units: 1, p_urgency: "HIGH", p_lat: 23.8, p_lng: 90.4,
      p_contact_name: "Fixture Contact", p_contact_phone: "+8801000000000",
      p_hospital_name_freeform: "Fixture Hospital", p_is_emergency: true,
    });
    expect(error).toBeNull();
    if (!requestId) throw new Error("Missing fixture request ID.");
    const { data } = await client.from("blood_requests").select("created_at,expires_at").eq("id", requestId).single();
    if (!data?.expires_at) throw new Error("Missing computed request deadline.");
    expect(Date.parse(data.expires_at) - Date.parse(data.created_at)).toBe(4 * 3600 * 1000);
  });
});

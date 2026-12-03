
import { describe, expect, it } from "vitest";
import { liveSupabaseEnabled, localSupabaseClient } from "./localSupabaseFixture";

const live = liveSupabaseEnabled ? describe : describe.skip;
const {
  BC_IT_UNIQUE_REQUEST_ID: uniqueRequestId,
  BC_IT_UNIQUE_MATCH_A_ID: uniqueMatchA,
  BC_IT_UNIQUE_MATCH_B_ID: uniqueMatchB,
  BC_IT_MATCH_A_ID: matchA,
  BC_IT_MATCH_B_ID: matchB,
  BC_IT_DONOR_USER_A: userA,
  BC_IT_DONOR_USER_B: userB,
  BC_IT_INCOMPAT_MATCH_ID: incompatibleMatch,
  BC_IT_INCOMPAT_DONOR_USER: incompatibleDonor,
  BC_IT_INVENTORY_OWNER_JWT: inventoryJwt,
  BC_IT_COMPLETED_REQUEST_ID: completedRequest,
  BC_IT_COMPLETED_REQUESTER_ID: completedRequester,
} = process.env;

const publicSearchArgs = {
  p_blood_group: "O_POS",
  p_lat: 23.81,
  p_lng: 90.41,
  p_radius_km: 10,
  p_organization_type: "ALL",
} as const;

live("Phase 10B live Supabase integration", () => {
  it("denies anonymous user_roles inserts", async () => {
    const { error } = await localSupabaseClient("anon").from("user_roles").insert({
      user_id: "00000000-0000-4000-8000-000000000001",
      role: "DONOR",
    });
    expect(error?.code).toBe("42501");
  });

  it("denies direct anonymous calls to the public search RPC", async () => {
    const { error } = await localSupabaseClient("anon").rpc("search_public_blood_availability", publicSearchArgs);
    expect(error).toBeTruthy();
  });

  it("allows the service role to execute the public search RPC", async () => {
    const { error } = await localSupabaseClient("service").rpc("search_public_blood_availability", publicSearchArgs);
    expect(error).toBeNull();
  });

  it.skipIf(!uniqueRequestId || !uniqueMatchA || !uniqueMatchB)(
    "enforces one accepted match per request at the database level",
    async () => {
      const admin = localSupabaseClient("service");
      const first = await admin.from("blood_request_matches")
        .update({ status: "ACCEPTED" }).eq("id", uniqueMatchA!).eq("blood_request_id", uniqueRequestId!)
        .select("id").single();
      expect(first.error).toBeNull();
      const second = await admin.from("blood_request_matches")
        .update({ status: "ACCEPTED" }).eq("id", uniqueMatchB!).eq("blood_request_id", uniqueRequestId!);
      expect(second.error?.code).toBe("23505");
    }
  );

  it.skipIf(!matchA || !matchB || !userA || !userB)("commits one winner in a dual-accept race", async () => {
    const admin = localSupabaseClient("service");
    const results = await Promise.all([
      admin.rpc("accept_blood_request_match", { p_match_id: matchA!, p_donor_user_id: userA! }),
      admin.rpc("accept_blood_request_match", { p_match_id: matchB!, p_donor_user_id: userB! }),
    ]);
    expect(results.filter((result) => !result.error)).toHaveLength(1);
    expect(results.filter((result) => result.error)).toHaveLength(1);
  });

  it.skipIf(!incompatibleMatch || !incompatibleDonor)("denies an incompatible accept", async () => {
    const { error } = await localSupabaseClient("service").rpc("accept_blood_request_match", {
      p_match_id: incompatibleMatch!, p_donor_user_id: incompatibleDonor!,
    });
    expect(error?.message).toContain("BC_INCOMPATIBLE");
  });

  it.skipIf(!inventoryJwt)("refuses to decrease a fixture hospital's empty A+ inventory", async () => {
    const { error } = await localSupabaseClient("anon", inventoryJwt).rpc("adjust_own_inventory", {
      p_organization_type: "HOSPITAL", p_blood_group: "A_POS", p_delta: -1,
    });
    expect(error?.message).toContain("BC_INSUFFICIENT");
  });

  it.skipIf(!completedRequest || !completedRequester)("prevents completing the same donation twice", async () => {
    const admin = localSupabaseClient("service");
    const { error } = await admin.rpc("confirm_donation_received", {
      p_request_id: completedRequest!, p_requester_id: completedRequester!,
    });
    expect(error?.message).toContain("BC_INVALID_STATUS");
    const { count, error: countError } = await admin.from("donations").select("id", { count: "exact", head: true })
      .eq("blood_request_id", completedRequest!);
    expect(countError).toBeNull();
    expect(count).toBe(1);
  });
});

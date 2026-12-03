import "server-only";
import { z } from "zod";
import { AppError } from "@/lib/errors/AppError";
import { requireAuth, requireRole } from "@/services/authService";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { bloodRequestService } from "@/services/bloodRequestService";
import { mapDonorResponseRpcError } from "@/lib/matches/responseRules";
import { toCoarseDistanceBandKm } from "@/lib/matching/distancePrivacy";
import type { BloodGroup } from "@/lib/constants/bloodGroups";
import type {
  BloodRequestStatus,
  DonorResponseStatus,
  RequestUrgency,
} from "@/lib/constants/requestStatus";
import type { AcceptedMatchContact, DonorInboxMatch } from "@/types/domain";

/**
 * Phase 5 donor response workflow. Consumes Phase 4 MATCHED rows.
 * Does not run matching and does not send notifications.
 */

export interface MatchResponseService {
  listMatchesForDonor(userId: string): Promise<DonorInboxMatch[]>;
  acceptMatch(matchId: string, userId: string): Promise<void>;
  declineMatch(matchId: string, userId: string): Promise<void>;
  markOnTheWay(matchId: string, userId: string): Promise<void>;
  getAcceptedMatchContact(matchId: string, viewerUserId: string): Promise<AcceptedMatchContact>;
}

export async function recoverDonorMatch(matchId: string, mode: "WITHDRAW" | "CONFIRM_NO_DONATION") {
  if (!z.string().uuid().safeParse(matchId).success) throw AppError.validation("Invalid match.");
  const actor = mode === "WITHDRAW" ? await requireRole("DONOR") : await requireAuth();
  const { data, error } = await createAdminClient().rpc("recover_donor_coordination", {
    p_match_id: matchId,
    p_actor_id: actor.id,
    p_mode: mode,
  });
  if (error) throw mapDonorResponseRpcError(error);
  if (data === "UNCHANGED" && mode === "CONFIRM_NO_DONATION") {
    throw AppError.conflict("This donor match is no longer awaiting review.");
  }
}

export async function listCoordinationReviewRequests(requestIds: string[]): Promise<string[]> {
  if (requestIds.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("blood_request_matches")
    .select("blood_request_id")
    .in("blood_request_id", requestIds)
    .eq("status", "ACCEPTED")
    .not("coordination_review_at", "is", null);
  if (error) throw AppError.server(error);
  return (data ?? []).map((match) => match.blood_request_id);
}

async function resolveOwnDonorId(userId: string): Promise<string> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("donor_profiles")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw AppError.server(error);
  if (!data) throw AppError.notFound("Complete your donor profile before responding to requests.");
  return (data as { id: string }).id;
}

export const matchResponseService: MatchResponseService = {
  async listMatchesForDonor(userId) {
    const user = await requireRole("DONOR");
    if (user.id !== userId) throw AppError.unauthorized("Unauthorized");

    const donorId = await resolveOwnDonorId(userId);
    const admin = createAdminClient();

    const { data: matches, error } = await admin
      .from("blood_request_matches")
      .select("id, blood_request_id, donor_id, score, distance_meters, status, notified_at, responded_at, created_at")
      .eq("donor_id", donorId)
      .order("created_at", { ascending: false });

    if (error) throw AppError.server(error);

    const rows =
      (matches as
        | {
            id: string;
            blood_request_id: string;
            donor_id: string;
            score: number | null;
            distance_meters: number | null;
            status: DonorResponseStatus;
            notified_at: string | null;
            responded_at: string | null;
            created_at: string;
          }[]
        | null) ?? [];

    if (rows.length === 0) return [];

    const requestIds = [...new Set(rows.map((row) => row.blood_request_id))];
    const { data: requests, error: requestError } = await admin
      .from("blood_requests")
      .select(
        "id, blood_group, quantity_units, urgency, required_by, hospital_name_freeform, status, is_emergency"
      )
      .in("id", requestIds);

    if (requestError) throw AppError.server(requestError);

    type RequestJoin = {
      id: string;
      blood_group: BloodGroup;
      quantity_units: number;
      urgency: RequestUrgency;
      required_by: string | null;
      hospital_name_freeform: string | null;
      status: BloodRequestStatus;
      is_emergency: boolean | null;
    };

    const requestMap = new Map(((requests as RequestJoin[] | null) ?? []).map((r) => [r.id, r]));

    const { data: emergencyNotes, error: noteError } = await admin
      .from("notifications")
      .select("id, blood_request_id, match_id")
      .eq("recipient_id", userId)
      .eq("kind", "EMERGENCY_RESPONSE")
      .eq("channel", "IN_APP")
      .in("blood_request_id", requestIds);

    if (noteError) throw AppError.server(noteError);

    const emergencyByMatch = new Map(
      (
        (emergencyNotes as
          | { id: string; blood_request_id: string; match_id: string | null }[]
          | null) ?? []
      )
        .filter((n) => n.match_id)
        .map((n) => [n.match_id as string, n.id])
    );

    const inbox: DonorInboxMatch[] = [];
    for (const row of rows) {
      const request = requestMap.get(row.blood_request_id);
      if (!request) continue;
      inbox.push({
        matchId: row.id,
        bloodRequestId: row.blood_request_id,
        donorId: row.donor_id,
        matchStatus: row.status,
        score: row.score != null ? Number(row.score) : null,
        distanceBandKm:
          row.distance_meters != null ? toCoarseDistanceBandKm(Number(row.distance_meters)) : null,
        respondedAt: row.responded_at,
        emergencyNotificationId: emergencyByMatch.get(row.id) ?? null,
        request: {
          bloodGroup: request.blood_group,
          quantityUnits: request.quantity_units,
          urgency: request.urgency,
          requiredBy: request.required_by,
          hospitalNameFreeform: request.hospital_name_freeform,
          status: request.status,
          isEmergency: Boolean(request.is_emergency),
        },
      });
    }

    return inbox;
  },

  async acceptMatch(matchId, userId) {
    const user = await requireRole("DONOR");
    if (user.id !== userId) throw AppError.unauthorized("Unauthorized");
    await bloodRequestService.markDonorAccepted(matchId, userId);

  },

  async declineMatch(matchId, userId) {
    const user = await requireRole("DONOR");
    if (user.id !== userId) throw AppError.unauthorized("Unauthorized");

    const admin = createAdminClient();
    const { error } = await admin.rpc("decline_blood_request_match", {
      p_match_id: matchId,
      p_donor_user_id: userId,
    });

    if (error) throw mapDonorResponseRpcError(error);
  },

  async markOnTheWay(matchId, userId) {
    const user = await requireRole("DONOR");
    if (user.id !== userId) throw AppError.unauthorized("Unauthorized");
    await bloodRequestService.markDonorOnTheWay(matchId, userId);
  },

  async getAcceptedMatchContact(matchId, viewerUserId) {
    const user = await requireAuth();
    if (user.id !== viewerUserId) throw AppError.unauthorized("Unauthorized");

    const { data, error } = await createAdminClient().rpc("get_active_donor_coordination_contact", {
      p_match_id: matchId,
      p_viewer_id: viewerUserId,
    }).maybeSingle();
    if (error) throw AppError.server(error);
    if (!data) throw AppError.unauthorized("Contact is available during active donor coordination.");

    const contact: AcceptedMatchContact = {
      matchId,
      bloodRequestId: data.request_id,
      requestStatus: data.request_status,
      matchStatus: "ACCEPTED",
      reviewRequired: data.review_required,
    };

    if (data.viewer_is_requester) {
      contact.donor = {
        name: data.donor_name ?? "Donor",
        phone: data.donor_phone,
        bloodGroup: data.donor_blood_group,
        distanceKm: data.distance_meters == null ? null : toCoarseDistanceBandKm(data.distance_meters),
      };
    } else {
      contact.request = {
        contactName: data.contact_name,
        contactPhone: data.contact_phone,
        hospitalNameFreeform: data.hospital_name,
        bloodGroup: data.blood_group,
        quantityUnits: data.quantity_units,
        urgency: data.urgency,
        requiredBy: data.required_by,
        notes: data.notes,
      };
    }
    return contact;
  },
};


import "server-only";

import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/AppError";
import { requireAuth } from "@/services/authService";
import type { HospitalProfileInput } from "@/schemas/hospital.schema";

export async function submitOwnOrganizationApplication(
  role: "HOSPITAL" | "BLOOD_BANK",
  details: HospitalProfileInput
): Promise<void> {
  await requireAuth();
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_own_organization_application", {
    p_role: role,
    p_name: details.name,
    p_phone: details.contactPhone,
    p_address: details.address,
    p_lat: details.location.latitude,
    p_lng: details.location.longitude,
  });
  if (error?.code === "P0004") {
    throw AppError.conflict("This organization application is already pending or verified.");
  }
  if (error) throw AppError.server(error);
}

export async function getOwnOrganizationApplications(userId: string) {
  const supabase = await createClient();
  const [hospital, bloodBank] = await Promise.all([
    supabase.from("hospitals").select("verification_status,rejection_reason").eq("user_id", userId).maybeSingle(),
    supabase.from("blood_banks").select("verification_status,rejection_reason").eq("user_id", userId).maybeSingle(),
  ]);
  if (hospital.error || bloodBank.error) throw AppError.server(hospital.error ?? bloodBank.error);
  return { hospital: hospital.data, bloodBank: bloodBank.data };
}

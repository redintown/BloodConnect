
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { hospitalProfileSchema } from "@/schemas/hospital.schema";
import { AppError } from "@/lib/errors/AppError";
import { enableDonorOnboarding } from "@/services/authService";
import { submitOwnOrganizationApplication } from "@/services/organizationApplicationService";

export async function startDonorOnboarding() {
  await enableDonorOnboarding();
  redirect("/donor/profile");
}

export async function submitOrganizationApplication(
  _previous: { message: string; ok: boolean },
  form: FormData
): Promise<{ message: string; ok: boolean }> {
  const role = z.enum(["HOSPITAL", "BLOOD_BANK"]).safeParse(form.get("organization"));
  const latitude = form.get("latitude");
  const longitude = form.get("longitude");
  const details = hospitalProfileSchema.safeParse({
    name: form.get("name"),
    address: form.get("address"),
    contactPhone: form.get("phone"),
    location: {
      latitude: typeof latitude === "string" && latitude.trim() ? Number(latitude) : NaN,
      longitude: typeof longitude === "string" && longitude.trim() ? Number(longitude) : NaN,
    },
  });
  if (!role.success || !details.success) {
    return { ok: false, message: "Check the organization details and choose a location." };
  }

  try {
    await submitOwnOrganizationApplication(role.data, details.data);
  } catch (error) {
    return {
      ok: false,
      message: error instanceof AppError ? error.userMessage : "The application could not be submitted.",
    };
  }
  return { ok: true, message: "Application submitted. Organization access opens after an administrator approves it." };
}

import { createHash, randomUUID, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { escalationService } from "@/services/escalationService";
import { createAdminClient } from "@/lib/supabase/server";

/**
 * Cron-ready escalation processor.
 * Auth: Authorization: Bearer <CRON_SECRET> or x-cron-secret header.
 *
 * Vercel Cron invokes this path on a schedule (see vercel.json) via GET with
 * Authorization: Bearer $CRON_SECRET when CRON_SECRET is configured.
 * External schedulers should prefer POST. Unauthenticated calls are rejected.
 */

/** Vercel / Next.js route segment config — ignored on platforms that don't support it. */
export const maxDuration = 60;
export const dynamic = "force-dynamic";

function secretsEqual(provided: string, expected: string): boolean {
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

async function handleEscalationCron(request: NextRequest): Promise<NextResponse> {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  }

  const auth = request.headers.get("authorization");
  const headerSecret = request.headers.get("x-cron-secret");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice("Bearer ".length) : null;
  const provided = bearer || headerSecret;

  if (!provided || !secretsEqual(provided, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const executionId = randomUUID();
  const started = Date.now();
  const fields = { event: "escalation_cron", executionId };
  let release: (() => Promise<void>) | undefined;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("acquire_escalation_cron_lease", { p_holder: executionId });
    if (error) throw error;
    if (!data) {
      console.info(JSON.stringify({ ...fields, outcome: "overlap_skipped" }));
      return NextResponse.json({ ok: true, skipped: "overlap" });
    }
    release = async () => {
      const { error: releaseError } = await admin.rpc("release_escalation_cron_lease", { p_holder: executionId });
      if (releaseError) throw releaseError;
    };
    const result = await escalationService.processDueEscalations(executionId, started + 45_000);
    const ok = result.failed === 0;
    console.info(JSON.stringify({
      ...fields,
      outcome: ok ? "success" : "partial_failure",
      durationMs: Date.now() - started,
      ...result,
    }));
    return NextResponse.json({ ok, ...result }, { status: ok ? 200 : 500 });
  } catch {
    console.error(JSON.stringify({ ...fields, outcome: "failed", durationMs: Date.now() - started }));
    return NextResponse.json({ error: "Escalation processing failed" }, { status: 500 });
  } finally {
    try {
      await release?.();
    } catch {
      console.error(JSON.stringify({ ...fields, outcome: "lease_release_failed" }));
    }
  }
}

export async function POST(request: NextRequest) {
  return handleEscalationCron(request);
}

/** Authenticated GET for Vercel Cron; same authorization as POST. */
export async function GET(request: NextRequest) {
  return handleEscalationCron(request);
}

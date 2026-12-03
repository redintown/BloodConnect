
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), process: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ rpc: mocks.rpc }) }));
vi.mock("@/services/escalationService", () => ({ escalationService: { processDueEscalations: mocks.process } }));

import { GET, POST } from "@/app/api/cron/escalate/route";

const secret = "test-only-cron-secret";
const request = (headers?: HeadersInit) => new NextRequest("http://localhost/api/cron/escalate", { headers });

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", secret);
  mocks.rpc.mockReset().mockResolvedValue({ data: true, error: null });
  mocks.process.mockReset().mockResolvedValue({ processed: 3, escalated: 1, reconciled: 0, failed: 0 });
});

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("cron route", () => {
  it("returns 503 without a configured secret", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await GET(request())).status).toBe(503);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it.each([{}, { authorization: "Bearer wrong-test-cron-secret" }, { "x-cron-secret": "bad" }])(
    "rejects absent or invalid authorization without touching the database", async (headers) => {
      expect((await GET(request(headers as HeadersInit))).status).toBe(401);
      expect(mocks.rpc).not.toHaveBeenCalled();
      expect(mocks.process).not.toHaveBeenCalled();
    }
  );

  it.each([GET, POST])("processes authorized invocations under a lease", async (method) => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const response = await method(request({ authorization: `Bearer ${secret}` }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, processed: 3 });
    const acquire = mocks.rpc.mock.calls[0];
    expect(acquire?.[0]).toBe("acquire_escalation_cron_lease");
    expect(mocks.process).toHaveBeenCalledWith(acquire?.[1].p_holder, expect.any(Number));
    expect(mocks.rpc).toHaveBeenLastCalledWith("release_escalation_cron_lease", acquire?.[1]);
    expect(info.mock.calls.flat().join(" ")).not.toContain(secret);
  });

  it("skips overlap and leaves the other invocation's lease in place", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    const response = await POST(request({ "x-cron-secret": secret }));
    expect(await response.json()).toEqual({ ok: true, skipped: "overlap" });
    expect(mocks.process).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("returns failure for a partial batch and releases the lease", async () => {
    mocks.process.mockResolvedValue({ processed: 3, escalated: 1, reconciled: 0, failed: 1 });
    const response = await GET(request({ authorization: `Bearer ${secret}` }));
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ ok: false, failed: 1 });
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
  });

  it("releases the lease on processor failure and omits exception contents", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.process.mockRejectedValue(new Error("private fixture payload"));
    const response = await GET(request({ authorization: `Bearer ${secret}` }));
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("private fixture payload");
    expect(log.mock.calls.flat().join(" ")).not.toContain("private fixture payload");
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
  });
});

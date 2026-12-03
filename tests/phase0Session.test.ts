
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, options: unknown) => {
    refresh(options);
    return { auth: { getUser: async () => ({ data: { user: null } }) } };
  },
}));

import { updateSession } from "@/lib/supabase/middleware";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

it("keeps all refreshed session cookies on both the downstream request and response", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fixture-anon");
  const request = new NextRequest("http://localhost/requests", {
    headers: { cookie: "existing=present" },
  });
  refresh.mockImplementation(({ cookies }) => {
    expect(cookies.getAll()).toEqual([{ name: "existing", value: "present" }]);
    cookies.setAll([
      { name: "sb-fixture.0", value: "first", options: { path: "/" } },
      { name: "sb-fixture.1", value: "second", options: { path: "/" } },
    ], { "Cache-Control": "private, no-store" });
  });
  const response = await updateSession(request);
  expect(request.cookies.get("sb-fixture.0")?.value).toBe("first");
  expect(request.cookies.get("sb-fixture.1")?.value).toBe("second");
  expect(response.cookies.get("sb-fixture.0")?.value).toBe("first");
  expect(response.cookies.get("sb-fixture.1")?.value).toBe("second");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});

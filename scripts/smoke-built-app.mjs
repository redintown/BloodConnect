
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const fixture = resolve(process.argv[2] ?? ".");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const port = 33561;
const origin = `http://127.0.0.1:${port}`;
const cronSecret = randomUUID();
assert(url && new URL(url).hostname === "127.0.0.1", "Use a disposable loopback Supabase URL");
assert(anonKey && serviceKey, "Supply the disposable Supabase keys in process environment");
for (const name of [".env", ".env.local", ".env.production", ".env.production.local"]) {
  assert(!existsSync(join(fixture, name)), "Use an isolated build without environment files");
}
assert(existsSync(join(fixture, ".next", "BUILD_ID")), "Build the isolated fixture before running smoke tests");

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const users = [];

async function signInFixture() {
  const email = `phase0g-${randomUUID()}@example.com`;
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  assert.ifError(error);
  assert(data.user);
  users.push(data.user.id);
  const cookies = new Map();
  const client = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
      setAll: (values) => { for (const { name, value } of values) cookies.set(name, value); },
    },
  });
  const signedIn = await client.auth.signInWithPassword({ email, password });
  assert.ifError(signedIn.error);
  assert(cookies.size > 0, "Sign-in did not produce SSR cookies");
  return {
    client,
    headers: { Cookie: [...cookies].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; ") },
  };
}

async function withBuiltServer(secret, verify) {
  const child = spawn(process.execPath, [
    join(fixture, "node_modules", "next", "dist", "bin", "next"),
    "start", "--hostname", "127.0.0.1", "--port", String(port),
  ], {
    cwd: fixture,
    env: { ...process.env, CRON_SECRET: secret, NEXT_TELEMETRY_DISABLED: "1" },
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const stopped = once(child, "exit");
  let logs = "";
  child.stdout.on("data", (chunk) => { logs += chunk.toString(); });
  child.stderr.on("data", (chunk) => { logs += chunk.toString(); });
  const visit = (path, options) => fetch(origin + path, {
    signal: AbortSignal.timeout(10_000), redirect: "manual", ...options,
  });
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        await visit("/api/cron/escalate");
        break;
      } catch {
        if (child.exitCode !== null || attempt === 19) throw new Error("Built fixture server did not start");
        await setTimeout(250);
      }
    }
    await verify(visit);
  } catch (error) {
    console.error(logs);
    throw error;
  } finally {
    child.kill();
    await stopped;
  }
}

async function expectRedirect(response, pathname) {
  if (response.status === 307) {
    assert.equal(new URL(response.headers.get("location"), origin).pathname, pathname);
  } else {
    // App Router can encode redirects in a streamed success response.
    assert.equal(response.status, 200);
    assert((await response.text()).includes(`;${pathname};307;`), "Missing streamed redirect");
  }
}

try {
  await withBuiltServer("", async (visit) => {
    assert.equal((await visit("/api/cron/escalate")).status, 503);
    console.log("PASS built cron returns 503 without its secret");
  });
  const requester = await signInFixture();
  const other = await signInFixture();
  const { data: requestId, error } = await requester.client.rpc("create_own_blood_request", {
    p_blood_group: "A_POS", p_quantity_units: 1, p_urgency: "HIGH", p_lat: 23.8, p_lng: 90.4,
    p_contact_name: "Smoke Fixture Contact", p_contact_phone: "+8801000000000",
    p_hospital_name_freeform: "Smoke Fixture Hospital",
  });
  assert.ifError(error);
  assert(requestId);

  await withBuiltServer(cronSecret, async (visit) => {
    const cronPath = "/api/cron/escalate";
    assert.equal((await visit(cronPath, { headers: { Authorization: "Bearer invalid" } })).status, 401);
    for (const method of ["GET", "POST"]) {
      const response = await visit(cronPath, { method, headers: { Authorization: `Bearer ${cronSecret}` } });
      assert.equal(response.status, 200);
      const result = await response.json();
      assert.equal(result.ok, true);
      assert.equal(result.failed, 0);
    }
    console.log("PASS built cron returns 401 for invalid credentials and 200 for authorized GET and POST");

    assert.equal((await visit("/login")).status, 200);
    await expectRedirect(await visit("/account-onboarding"), "/login");
    const requestPath = `/requests/${requestId}`;
    await expectRedirect(await visit(`/login?next=${encodeURIComponent(requestPath)}`, {
      headers: requester.headers,
    }), requestPath);
    const detail = await visit(requestPath, { headers: requester.headers });
    assert.equal(detail.status, 200);
    assert.match(await detail.text(), /Smoke Fixture Hospital/);
    const denied = await visit(requestPath, { headers: other.headers });
    const deniedBody = await denied.text();
    assert(denied.status === 404 || (denied.status === 200 && deniedBody.includes("NEXT_HTTP_ERROR_FALLBACK;404")));
    assert.doesNotMatch(deniedBody, /Smoke Fixture Contact/);
    console.log("PASS built proxy, onboarding protection, login redirect, async request parameters and request ownership");
  });
} finally {
  for (const id of users) {
    const { error } = await admin.auth.admin.deleteUser(id);
    assert.ifError(error);
  }
}

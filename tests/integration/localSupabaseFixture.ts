
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export const liveSupabaseEnabled = process.env.RUN_DB_INTEGRATION === "1";

function parameters() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!liveSupabaseEnabled || !url || !anonKey || !serviceKey) {
    throw new Error("Configure the disposable local Supabase URL and fixture keys before enabling integration tests.");
  }
  const { protocol, hostname } = new URL(url);
  if (protocol !== "http:" || !["127.0.0.1", "localhost"].includes(hostname)) {
    throw new Error("Integration tests require a loopback Supabase fixture.");
  }
  return { url, anonKey, serviceKey };
}

export function localSupabaseClient(kind: "anon" | "service", jwt?: string) {
  const { url, anonKey, serviceKey } = parameters();
  return createClient<Database>(url, kind === "anon" ? anonKey : serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: jwt ? { headers: { Authorization: `Bearer ${jwt}` } } : undefined,
  });
}

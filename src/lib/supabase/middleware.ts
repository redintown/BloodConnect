import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/config/env";
import type { Database } from "@/types/database";

/**
 * Refreshes the Supabase auth session on every request so server components
 * always see an up-to-date cookie. This is the ONLY place session refresh
 * logic should live — routes must not duplicate it.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request: { headers: request.headers } });

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL(),
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          const updated = NextResponse.next({ request: { headers: request.headers } });
          for (const cookie of response.cookies.getAll()) updated.cookies.set(cookie);
          for (const { name, value, options } of cookiesToSet) updated.cookies.set(name, value, options);
          for (const [name, value] of Object.entries(headers ?? {})) updated.headers.set(name, value);
          response = updated;
        },
      },
    }
  );

  // Touching getUser() is what actually triggers the refresh.
  await supabase.auth.getUser();

  return response;
}

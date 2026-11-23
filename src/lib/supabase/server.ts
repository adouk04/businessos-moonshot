import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getSupabaseEnv } from "./env";

/**
 * User-scoped Supabase client for Server Components, Server Actions and Route
 * Handlers. It runs with the signed-in user's JWT, so Postgres RLS applies.
 * Do NOT use a service-role client in request paths.
 */
export async function createClient() {
  // All user-scoped DB access is per-request. Saying so explicitly stops
  // prerendering here, before supabase-js reads the clock (Date.now()) for
  // token expiry, which Next 16 otherwise reports as a blocking prerender.
  await connection();
  const { url, anonKey } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component, which cannot set cookies. Safe to
          // ignore: proxy.ts refreshes the session on every request.
        }
      },
    },
  });
}

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export function supabaseServer(request?: Request) {
  const authorization = request?.headers.get("authorization");
  if (authorization?.startsWith("Bearer ")) {
    return createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: { headers: { Authorization: authorization } },
        auth: { persistSession: false, autoRefreshToken: false },
      }
    );
  }

  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        // THIS IS THE FIX: Explicitly defining the type of 'all'
        setAll: (all: { name: string; value: string; options: any }[]) => {
          try { 
            all.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); 
          } catch { 
            // Server component no-op
          }
        },
      },
    }
  );
}

/** Service-role client — server-only, bypasses RLS. Use for CSV import. */
export function supabaseAdmin() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { 
      cookies: { 
        getAll: () => [], 
        setAll: (all: { name: string; value: string; options: any }[]) => {} 
      } 
    }
  );
}
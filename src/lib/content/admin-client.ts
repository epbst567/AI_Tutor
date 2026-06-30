import { createClient } from "@supabase/supabase-js";

export function createIngestionAdminClient() {
  if (typeof window !== "undefined") throw new Error("Ingestion admin client cannot run in a browser");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) throw new Error("Supabase ingestion environment is not configured");

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}


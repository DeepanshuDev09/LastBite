import { createClient } from "@supabase/supabase-js";

const url = (import.meta.env.SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL)?.trim();
const anonKey = (import.meta.env.SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY)?.trim();

if (Boolean(url) !== Boolean(anonKey)) {
  throw new Error("Set both SUPABASE_URL and SUPABASE_ANON_KEY in .env.local.");
}

if (anonKey?.startsWith("sb_secret_")) {
  throw new Error("SUPABASE_ANON_KEY must be the public anon/publishable key, never a secret key.");
}

if (anonKey?.startsWith("eyJ")) {
  try {
    const payload = JSON.parse(atob(anonKey.split(".")[1]));
    if (payload.role === "service_role") {
      throw new Error("SUPABASE_ANON_KEY must contain the public anon key, never the service role key.");
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("service role")) throw error;
  }
}

export const isSupabaseConfigured = Boolean(url && anonKey);
export const supabase = isSupabaseConfigured ? createClient(url, anonKey) : null;

export interface SupabaseEnvLike {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
}

export function readSupabaseEnv(): SupabaseEnvLike {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const procEnv = typeof process !== "undefined" && process.env ? process.env : {};
  return {
    VITE_SUPABASE_URL: metaEnv["VITE_SUPABASE_URL"],
    VITE_SUPABASE_PUBLISHABLE_KEY: metaEnv["VITE_SUPABASE_PUBLISHABLE_KEY"],
    SUPABASE_URL: procEnv["SUPABASE_URL"],
    SUPABASE_PUBLISHABLE_KEY: procEnv["SUPABASE_PUBLISHABLE_KEY"],
  };
}

export function isSupabaseConfigured(env: SupabaseEnvLike = readSupabaseEnv()): boolean {
  const url = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || "").trim();
  const key = (env.VITE_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY || "").trim();
  return Boolean(url && key);
}

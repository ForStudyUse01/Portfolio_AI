/** Central environment access. Only NEXT_PUBLIC_* values ever reach the browser. */

export const publicEnv = {
  appUrl: (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
};

export const isSupabaseConfigured = () => !!(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey);

export function githubConfig() {
  const config = {
    appId: process.env.GITHUB_APP_ID ?? "",
    slug: process.env.GITHUB_APP_SLUG ?? "",
    clientId: process.env.GITHUB_APP_CLIENT_ID ?? "",
    clientSecret: process.env.GITHUB_APP_CLIENT_SECRET ?? "",
    privateKey: (process.env.GITHUB_APP_PRIVATE_KEY ?? "").replace(/\\n/g, "\n"),
    webhookSecret: process.env.GITHUB_APP_WEBHOOK_SECRET ?? "",
    stateSecret: process.env.APP_STATE_SECRET ?? "",
  };
  const missing = Object.entries({
    GITHUB_APP_ID: config.appId,
    GITHUB_APP_SLUG: config.slug,
    GITHUB_APP_CLIENT_ID: config.clientId,
    GITHUB_APP_CLIENT_SECRET: config.clientSecret,
    GITHUB_APP_PRIVATE_KEY: config.privateKey,
    APP_STATE_SECRET: config.stateSecret,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  })
    .filter(([, v]) => !v)
    .map(([k]) => k);
  return { ...config, missing, configured: missing.length === 0 };
}

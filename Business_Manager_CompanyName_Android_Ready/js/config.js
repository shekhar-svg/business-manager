// Configure this file with your NEW SaaS Supabase project only.
// Never put a Supabase service_role key in browser code.
window.BM_CONFIG = {
  SUPABASE_URL: "https://qxgbewkouphaeenyvdhk.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_suA3xD1-SFuoa53SIqAbZw_tB4DI8IR"
};
window.bmSupabase = null;
if (window.supabase && window.BM_CONFIG.SUPABASE_URL.startsWith("https://") &&
    !window.BM_CONFIG.SUPABASE_URL.includes("YOUR-NEW") &&
    window.BM_CONFIG.SUPABASE_ANON_KEY &&
    !window.BM_CONFIG.SUPABASE_ANON_KEY.includes("YOUR_NEW")) {
  window.bmSupabase = window.supabase.createClient(
    window.BM_CONFIG.SUPABASE_URL,
    window.BM_CONFIG.SUPABASE_ANON_KEY
  );
}

/* Supabase connection. Leave both empty to keep data only in this browser.
   Fill in from Supabase > Project Settings > API:
   - supabaseUrl:     "Project URL", e.g. https://abcdxyz.supabase.co
   - supabaseAnonKey: the "anon" / "publishable" key (NOT the service_role / secret key).
   The anon key is meant to be public: what each person can see and change is enforced by the
   access rules in supabase/schema.sql. */
window.PB_CONFIG = {
  // The public address of the app; invite links use it even when you open the app on localhost.
  publicUrl: 'https://tuna-pickleball-app.vercel.app',
  supabaseUrl: 'https://tvgcccqxixiebdssjhom.supabase.co',
  supabaseAnonKey: 'sb_publishable_aPbMBXvvN1pNz5nHI2zK7w_YXk24b08',
};

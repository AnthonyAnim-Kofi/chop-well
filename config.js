// Fill these in to turn on accounts and syncing. Both values are meant to be public: the database rules
// in supabase/schema.sql are what keep each person's plan private. Never put a "secret" or "service_role" key here.
export const CLOUD = {
  url: '',   // Project URL, like https://abcdefgh.supabase.co
  key: '',   // Publishable (anon) key
  push: '',  // Public push key, for alarms that arrive while the app is closed
};

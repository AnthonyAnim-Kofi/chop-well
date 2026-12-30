// Fill these in to turn on accounts and syncing. Both values are meant to be public: the database rules
// in supabase/schema.sql are what keep each person's plan private. Never put a "secret" or "service_role" key here.
export const CLOUD = {
  url: 'https://uvizffrrjrxiogrypacb.supabase.co',
  key: 'sb_publishable_jKZ4EpBMP8S1i3HQjJCa5A_V6K-etS1',
  push: 'BIuaI7Qulry8qnRljtC8HTWGe9wsSNj7LFgcZGQBf-J4vXdajxzMrggkFIn303pYSt-11_D7I6XY9jaN9O3gzIs', // for alarms that arrive while the app is closed
  email: false, // true once Supabase can email everyone: turns Forgot password back on
};

// Where the Android app can be downloaded. Leave empty to hide the button.
export const ANDROID_APP = 'https://github.com/AnthonyAnim-Kofi/chop-well/releases/latest/download/HealthPlus.apk';

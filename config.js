// =====================================================================
//  SETTINGS: everything you might want to change lives in this file.
//  After changing something: save, then commit and push.
//  (The meetup date itself is set inside the app, not here.)
// =====================================================================

const CONFIG = {

  // ---------------- Places for "Set next meetup" ----------------
  // Each place needs a name (what you see) and its time zone, so the
  // countdown hits zero at the right moment. To add a place, copy a line.
  // Time zone names: https://en.wikipedia.org/wiki/List_of_tz_database_time_zones
  places: [
    { name: "Paris",       timeZone: "Europe/Paris" },
    { name: "Boston",      timeZone: "America/New_York" },
    { name: "Mexico City", timeZone: "America/Mexico_City" },
  ],

  // ---------------- Supabase (the online database) ----------------
  // Both values come from your Supabase project: Project Settings -> API.
  // The "publishable" key is safe to put here: it only lets the app ASK
  // Supabase for things. Supabase's rules decide who actually gets in.
  // NEVER put the "secret" key here: this file is public.
  supabaseUrl: "https://erxojguutrmqpsnsbgdt.supabase.co",
  supabaseKey: "sb_publishable_E7mCcYFz5Ugiqf5dIcbEdA_WnD8WcS0",

  // Who wrote each note. Each account has a random ID (from Supabase:
  // Authentication -> Users). This turns the ID into a name.
  people: {
    "5f1511fa-3207-499b-aa90-26df4f851238": "Samo",
    "67c27491-c654-429f-82d7-bf7027bbd1cd": "Kawa",
  },

  // Daily reminders: the PUBLIC half of the notification keys (safe here).
  // The secret half lives only in Supabase (Edge Functions -> Secrets).
  pushPublicKey: "BKNtx4RPVEvEQZjHb53Kl12o5Gtqge8U03RMtPnnu9mQkinTgVxkShbvJoYfYPLMb4jsm93Z_Td8MBx74E9J0t0",

};

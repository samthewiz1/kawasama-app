// =====================================================================
//  SETTINGS: everything you might want to change lives in this file.
//  After changing something: save, then commit and push.
// =====================================================================

const CONFIG = {

  // ---------------- Countdown ----------------
  // Type the date and time as you'd read it on a clock in timeZone.
  //  - month: 1 = January ... 12 = December
  //  - hour uses the 24-hour clock: 9 = 9 AM, 12 = noon, 15 = 3 PM, 0 = midnight
  target: {
    year: 2026,
    month: 12,
    day: 19,
    hour: 12,
    minute: 30,
  },
  // Where the meeting happens. Both phones count down to the same moment,
  // wherever each of you is. Examples: "Europe/Paris", "America/New_York",
  // "America/Mexico_City"
  timeZone: "Europe/Paris",

  // ---------------- Notes (Supabase) ----------------
  // Both values come from your Supabase project: Project Settings -> API.
  // The "publishable" key is safe to put here: it only lets the app ASK
  // Supabase for things. Supabase's rules decide who actually gets in.
  // NEVER put the "secret" key here: this file is public.
  // While these are empty, the notes section stays hidden.
  supabaseUrl: "",
  supabaseKey: "",

  // Who wrote each note. Each account has a random ID (from Supabase:
  // Authentication -> Users). This turns the ID into a name.
  people: {
    // "paste-an-id-here": "Samir",
    // "paste-an-id-here": "Karla",
  },

};

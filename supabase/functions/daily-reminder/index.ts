// =====================================================================
//  DAILY REMINDER: the sending program. It runs AT SUPABASE, not on
//  your phones, so it can send notifications while the app is closed.
//
//  Two ways to call it:
//   - { "mode": "test" }      from the app's "Send me a test" button:
//                             sends a test to the signed-in person's phones.
//   - { "mode": "reminder" }  from the hourly schedule (step 2): sends a
//                             reminder to anyone for whom it's 5 PM and who
//                             hasn't taken today's photo yet.
//
//  It uses one secret, VAPID_PRIVATE_KEY, kept in Supabase's secret
//  settings. It's never written here, so this file is safe on GitHub.
// =====================================================================

import { createClient } from "npm:@supabase/supabase-js@2";

// (Emoji are written as codes like \u{1F389}, so copying this file can never garble them)
const REMINDER_HOUR = 17; // 5 PM, on each person's own clock
const SITE = "https://samir-karla-countdown.netlify.app";

// The PUBLIC half of the notification keys (the same one is in config.js)
const VAPID_PUBLIC_KEY =
  "BKNtx4RPVEvEQZjHb53Kl12o5Gtqge8U03RMtPnnu9mQkinTgVxkShbvJoYfYPLMb4jsm93Z_Td8MBx74E9J0t0";

// Full database access, for the program only. Supabase gives its own programs
// this key automatically; it never leaves Supabase. Newer projects provide it
// as SUPABASE_SECRET_KEYS, older ones as SUPABASE_SERVICE_ROLE_KEY: use whichever exists.
function databaseKey() {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    if (keys.default) return keys.default;
  } catch { /* not there: use the older one */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
}
const db = createClient(Deno.env.get("SUPABASE_URL")!, databaseKey());

// The app calls this from a web page, so the answer must say "web pages may read this"
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const { mode } = await req.json().catch(() => ({}));

  // ---------- "Send me a test" ----------
  if (mode === "test") {
    // Only for a signed-in person: check who's asking
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data, error: whoError } = await db.auth.getUser(token);
    if (!data || !data.user) {
      return reply({ error: "Not signed in" + (whoError && token ? ` (${whoError.message})` : "") }, 401);
    }

    const { data: phones, error } = await db.from("push_subscriptions").select("*").eq("user_id", data.user.id);
    if (error) return reply({ sent: 0, reason: `Couldn't read phones: ${error.message}` });
    if (!phones || !phones.length) return reply({ sent: 0, reason: "No phone saved for you yet. Tap Turn on daily reminders again." });

    // Try every phone, and report what Apple said if it didn't work
    let sent = 0;
    const problems: string[] = [];
    for (const phone of phones) {
      const result = await notify(phone, { title: "Kawasama", body: "\u{1F389} Notifications work! You'll get a reminder at 5 PM if you haven't taken your photo." });
      if (result.ok) sent++;
      else problems.push(result.problem);
    }
    return reply({ sent, reason: problems.join("; ") });
  }

  // ---------- The daily reminder (run every hour by the schedule) ----------
  if (mode === "reminder") {
    const now = new Date();
    const { data: phones } = await db.from("push_subscriptions").select("*");
    let sent = 0;
    for (const phone of phones || []) {
      const { day, hour } = localDayAndHour(phone.time_zone, now);
      if (hour !== REMINDER_HOUR || phone.last_reminded_day === day) continue; // not 5 PM there, or already done today

      // Mark it first, so even if this runs twice, nobody gets two reminders
      await db.from("push_subscriptions").update({ last_reminded_day: day }).eq("endpoint", phone.endpoint);

      // Already took today's photo? Then no reminder.
      const { data: photos } = await db.from("daily_photos").select("day").eq("user_id", phone.user_id).eq("day", day);
      if (photos && photos.length) continue;

      if ((await notify(phone, { title: "Kawasama", body: "\u{1F4F7} Don't forget today's Kawasama photo!" })).ok) sent++;
    }
    return reply({ sent });
  }

  return reply({ error: "Unknown mode" }, 400);
});

// "2026-12-15" and 17, for the date and hour right now in a time zone
function localDayAndHour(timeZone: string, now: Date) {
  const parts: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(now)) parts[p.type] = p.value;
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

// =====================================================================
//  SENDING ONE NOTIFICATION
//  Web notifications follow a public standard (RFC 8291 and RFC 8292):
//  the message is locked so only that phone can read it, and signed with
//  the secret key so Apple knows it really comes from this app.
// =====================================================================

// Returns { ok: true }, or { ok: false, problem: "what went wrong" }
async function notify(phone: any, message: { title: string; body: string }) {
  try {
    return await sendOne(phone, message);
  } catch (problem) {
    console.error("Sending failed:", problem);
    return { ok: false, problem: `Program error: ${problem instanceof Error ? problem.message : problem}` };
  }
}

async function sendOne(phone: any, message: { title: string; body: string }) {
  const body = await encryptMessage(
    fromBase64Url(phone.p256dh),
    fromBase64Url(phone.auth),
    new TextEncoder().encode(JSON.stringify(message)),
  );
  const response = await fetch(phone.endpoint, {
    method: "POST",
    headers: {
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(12 * 60 * 60), // if the phone is off, keep trying for up to 12 hours
      Urgency: "normal",
      Authorization: await signature(phone.endpoint),
    },
    body,
  });
  // 404/410 means that phone's address no longer works (app removed, etc.): forget it
  if (response.status === 404 || response.status === 410) {
    await db.from("push_subscriptions").delete().eq("endpoint", phone.endpoint);
  }
  if (response.ok) return { ok: true, problem: "" };
  const said = (await response.text()).slice(0, 200);
  console.error("Apple said:", response.status, said);
  return { ok: false, problem: `Apple said ${response.status} ${said}` };
}

// ---------- The signature: "this really comes from Kawasama" (RFC 8292) ----------
async function signature(endpoint: string) {
  const publicKey = fromBase64Url(VAPID_PUBLIC_KEY);
  const key = await crypto.subtle.importKey(
    "jwk",
    {
      kty: "EC", crv: "P-256",
      x: toBase64Url(publicKey.slice(1, 33)), y: toBase64Url(publicKey.slice(33, 65)),
      d: Deno.env.get("VAPID_PRIVATE_KEY")!,
    },
    { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"],
  );
  const header = toBase64Url(new TextEncoder().encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = toBase64Url(new TextEncoder().encode(JSON.stringify({
    aud: new URL(endpoint).origin,                     // who it's for (Apple's server)
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60, // valid for 12 hours
    sub: SITE,                                         // who it's from
  })));
  const signed = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${header}.${claims}`));
  return `vapid t=${header}.${claims}.${toBase64Url(new Uint8Array(signed))}, k=${VAPID_PUBLIC_KEY}`;
}

// ---------- The lock: only that phone can read the message (RFC 8291) ----------
// (testing can pass in a fixed key pair and salt; normally they're random each time)
export async function encryptMessage(
  phonePublicKey: Uint8Array, authSecret: Uint8Array, plaintext: Uint8Array,
  fixed?: { keyPair: CryptoKeyPair; salt: Uint8Array },
) {
  const keyPair = fixed ? fixed.keyPair
    : await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const salt = fixed ? fixed.salt : crypto.getRandomValues(new Uint8Array(16));
  const ourPublicKey = new Uint8Array(await crypto.subtle.exportKey("raw", keyPair.publicKey));

  const phoneKey = await crypto.subtle.importKey("raw", phonePublicKey, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const sharedSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: phoneKey }, keyPair.privateKey, 256));

  const text = (s: string) => new TextEncoder().encode(s);
  const ikm = await hkdf(authSecret, sharedSecret, join(text("WebPush: info\0"), phonePublicKey, ourPublicKey), 32);
  const contentKey = await hkdf(salt, ikm, text("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, text("Content-Encoding: nonce\0"), 12);

  const aesKey = await crypto.subtle.importKey("raw", contentKey, "AES-GCM", false, ["encrypt"]);
  const locked = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce }, aesKey, join(plaintext, new Uint8Array([2])), // 2 = "end of message"
  ));

  // Header: salt, record size (4096), our public key, then the locked message
  const recordSize = new Uint8Array([0, 0, 16, 0]);
  return join(salt, recordSize, new Uint8Array([ourPublicKey.length]), ourPublicKey, locked);
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

// ---------- Small helpers ----------
function join(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

function fromBase64Url(s: string) {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

function toBase64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

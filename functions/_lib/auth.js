// Simple signed-cookie session auth for the admin dashboard.
// Not a full auth system - fine for a single admin user. If you need
// multiple admin accounts later, swap this for real user records in D1.

function toBase64Url(bytes) {
  let str = btoa(String.fromCharCode(...new Uint8Array(bytes)));
  return str.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return toBase64Url(sig);
}

// Creates a signed session token: base64(payloadJSON).signature
export async function createSessionToken(env, payload) {
  const body = JSON.stringify(payload);
  const encodedBody = toBase64Url(new TextEncoder().encode(body));
  const sig = await hmac(env.SESSION_SECRET, encodedBody);
  return `${encodedBody}.${sig}`;
}

export async function verifySessionToken(env, token) {
  if (!token || !token.includes(".")) return null;
  const [encodedBody, sig] = token.split(".");
  const expectedSig = await hmac(env.SESSION_SECRET, encodedBody);
  if (sig !== expectedSig) return null;
  try {
    const json = atob(encodedBody.replace(/-/g, "+").replace(/_/g, "/"));
    const payload = JSON.parse(json);
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function getCookie(request, name) {
  const cookieHeader = request.headers.get("Cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export async function requireAdmin(request, env) {
  const token = getCookie(request, "admin_session");
  const payload = await verifySessionToken(env, token);
  if (!payload || !payload.admin) return null;
  return payload;
}

export function randomCode(length = 8) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I confusion
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

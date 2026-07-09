import { createSessionToken } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}));
  const password = (body.password || "").toString();

  if (!env.ADMIN_PASSWORD) {
    return Response.json(
      { error: "Server not configured: ADMIN_PASSWORD secret is missing." },
      { status: 500 }
    );
  }

  if (password !== env.ADMIN_PASSWORD) {
    return Response.json({ error: "Incorrect password." }, { status: 401 });
  }

  const token = await createSessionToken(env, {
    admin: true,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  });

  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": `admin_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200`,
    },
  });
}

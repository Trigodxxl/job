export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const email = (url.searchParams.get("email") || "").trim().toLowerCase();
  const code = (url.searchParams.get("code") || "").trim().toUpperCase();

  if (!email || !code) {
    return Response.json({ error: "Email and reference code are required." }, { status: 400 });
  }

  const row = await env.DB.prepare(
    `SELECT name, job_applied, status, visa_stage, stage_note, created_at, updated_at
     FROM applications WHERE email = ? AND reference_code = ?`
  )
    .bind(email, code)
    .first();

  if (!row) {
    return Response.json(
      { error: "No application found for that email and reference code." },
      { status: 404 }
    );
  }

  return Response.json({ ok: true, application: row });
}

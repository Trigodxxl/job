import { requireAdmin } from "../../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  const admin = await requireAdmin(request, env);
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { results } = await env.DB.prepare(
    `SELECT id, name, email, phone, age, job_applied, desired_salary, status, visa_stage, created_at
     FROM applications ORDER BY created_at DESC`
  ).all();

  return Response.json({ ok: true, applications: results });
}

import { requireAdmin } from "../../../_lib/auth.js";
import { sendEmail } from "../../../_lib/email.js";

export async function onRequestGet({ request, env, params }) {
  const admin = await requireAdmin(request, env);
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const row = await env.DB.prepare(`SELECT * FROM applications WHERE id = ?`)
    .bind(params.id)
    .first();

  if (!row) return Response.json({ error: "Not found" }, { status: 404 });

  const incomeKeys = JSON.parse(row.income_proof_keys || "[]");
  return Response.json({
    ok: true,
    application: {
      ...row,
      files: {
        resume: row.resume_key ? true : false,
        id_card: row.id_card_key ? true : false,
        income_proof_count: incomeKeys.length,
      },
    },
  });
}

// Body: { action: "accept" | "reject" | "set_stage", stage?: string, stage_note?: string }
export async function onRequestPost({ request, env, params }) {
  const admin = await requireAdmin(request, env);
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const row = await env.DB.prepare(`SELECT * FROM applications WHERE id = ?`)
    .bind(params.id)
    .first();
  if (!row) return Response.json({ error: "Not found" }, { status: 404 });

  const now = new Date().toISOString();
  let newStatus = row.status;
  let newStage = row.visa_stage;
  let newNote = row.stage_note;
  let emailSubject = null;
  let emailHtml = null;

  if (body.action === "accept") {
    newStatus = "accepted";
    newStage = "in_progress";
    emailSubject = "Your application has been accepted";
    emailHtml = `<p>Hi ${row.name},</p><p>Good news - you qualify and your application for <strong>${row.job_applied}</strong> has been accepted. You can now check your dashboard to move forward with your visa application.</p>`;
  } else if (body.action === "reject") {
    newStatus = "rejected";
    emailSubject = "Update on your application";
    emailHtml = `<p>Hi ${row.name},</p><p>Thanks for your interest in <strong>${row.job_applied}</strong>. After review, we won't be moving forward with your application at this time.</p>`;
  } else if (body.action === "set_stage") {
    newStage = body.stage || row.visa_stage;
    newNote = body.stage_note || row.stage_note;
    emailSubject = "Update on your visa progress";
    emailHtml = `<p>Hi ${row.name},</p><p>There's an update on your visa progress for <strong>${row.job_applied}</strong>. Check your dashboard for details.</p>`;
  } else {
    return Response.json({ error: "Unknown action" }, { status: 400 });
  }

  await env.DB.prepare(
    `UPDATE applications SET status = ?, visa_stage = ?, stage_note = ?, updated_at = ? WHERE id = ?`
  )
    .bind(newStatus, newStage, newNote, now, params.id)
    .run();

  if (emailSubject) {
    await sendEmail(env, { to: row.email, subject: emailSubject, html: emailHtml });
  }

  return Response.json({ ok: true });
}

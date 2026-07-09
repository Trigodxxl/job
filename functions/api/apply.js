import { randomCode } from "../_lib/auth.js";
import { sendEmail } from "../_lib/email.js";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB per file

async function storeFile(env, applicationId, fieldName, file) {
  if (!file || typeof file === "string" || !file.size) return null;
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`${fieldName} is too large (max 10MB)`);
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `${applicationId}/${fieldName}-${safeName}`;
  await env.BUCKET.put(key, file.stream(), {
    httpMetadata: { contentType: file.type || "application/octet-stream" },
  });
  return key;
}

export async function onRequestPost({ request, env }) {
  try {
    const form = await request.formData();

    const name = (form.get("name") || "").toString().trim();
    const email = (form.get("email") || "").toString().trim().toLowerCase();
    const phone = (form.get("phone") || "").toString().trim();
    const age = parseInt(form.get("age"), 10) || null;
    const jobApplied = (form.get("job_applied") || "").toString().trim();
    const desiredSalary = (form.get("desired_salary") || "").toString().trim();

    if (!name || !email || !jobApplied) {
      return Response.json(
        { error: "Name, email, and job/role are required." },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();

    const resumeKey = await storeFile(env, id, "resume", form.get("resume"));
    const idCardKey = await storeFile(env, id, "id_card", form.get("id_card"));

    const incomeFiles = form.getAll("income_proof").filter((f) => f && f.size);
    const incomeKeys = [];
    for (let i = 0; i < incomeFiles.length; i++) {
      const key = await storeFile(env, id, `income_proof_${i}`, incomeFiles[i]);
      if (key) incomeKeys.push(key);
    }

    const referenceCode = randomCode(8);
    const now = new Date().toISOString();

    await env.DB.prepare(
      `INSERT INTO applications
        (id, name, email, phone, age, job_applied, desired_salary, resume_key, id_card_key, income_proof_keys, status, visa_stage, reference_code, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'not_started', ?, ?, ?)`
    )
      .bind(
        id,
        name,
        email,
        phone,
        age,
        jobApplied,
        desiredSalary,
        resumeKey,
        idCardKey,
        JSON.stringify(incomeKeys),
        referenceCode,
        now,
        now
      )
      .run();

    // Confirmation email to applicant
    await sendEmail(env, {
      to: email,
      subject: "We received your application",
      html: `
        <p>Hi ${name},</p>
        <p>Thanks for applying for <strong>${jobApplied}</strong>. We've received your application and will review it shortly.</p>
        <p>You can check your status anytime using:</p>
        <ul>
          <li>Email: ${email}</li>
          <li>Reference code: <strong>${referenceCode}</strong></li>
        </ul>
        <p>Keep this reference code safe - you'll need it to check your status.</p>
      `,
    });

    // Notification email to admin
    if (env.ADMIN_EMAIL) {
      await sendEmail(env, {
        to: env.ADMIN_EMAIL,
        subject: `New application: ${name} (${jobApplied})`,
        html: `<p>${name} (${email}) applied for ${jobApplied}. Log in to the admin dashboard to review.</p>`,
      });
    }

    return Response.json({ ok: true, referenceCode });
  } catch (err) {
    console.error(err);
    return Response.json(
      { error: err.message || "Something went wrong submitting your application." },
      { status: 500 }
    );
  }
}

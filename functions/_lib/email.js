// Sends email via Resend (https://resend.com). Free tier is generous and
// setup is simple: sign up, verify a sending domain (or use their test
// domain while developing), create an API key, and set it as a secret:
//   npx wrangler pages secret put RESEND_API_KEY
//
// Swap this file out if you'd rather use a different provider - every
// caller in this project just calls sendEmail(env, {...}).

export async function sendEmail(env, { to, subject, html }) {
  if (!env.RESEND_API_KEY) {
    console.warn("RESEND_API_KEY not set - skipping email send:", subject, "to", to);
    return { skipped: true };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.FROM_EMAIL || "onboarding@resend.dev",
      to: [to],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error("Email send failed:", res.status, text);
  }

  return res;
}

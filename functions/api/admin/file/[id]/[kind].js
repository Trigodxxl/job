import { requireAdmin } from "../../../../_lib/auth.js";

// kind is one of: resume, id_card, income_proof_0, income_proof_1, ...
export async function onRequestGet({ request, env, params }) {
  const admin = await requireAdmin(request, env);
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const row = await env.DB.prepare(
    `SELECT resume_key, id_card_key, income_proof_keys FROM applications WHERE id = ?`
  )
    .bind(params.id)
    .first();
  if (!row) return Response.json({ error: "Not found" }, { status: 404 });

  let key = null;
  if (params.kind === "resume") key = row.resume_key;
  else if (params.kind === "id_card") key = row.id_card_key;
  else if (params.kind.startsWith("income_proof_")) {
    const idx = parseInt(params.kind.replace("income_proof_", ""), 10);
    const keys = JSON.parse(row.income_proof_keys || "[]");
    key = keys[idx];
  }

  if (!key) return Response.json({ error: "File not found" }, { status: 404 });

  const object = await env.BUCKET.get(key);
  if (!object) return Response.json({ error: "File not found in storage" }, { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("Content-Disposition", `inline; filename="${key.split("/").pop()}"`);
  return new Response(object.body, { headers });
}

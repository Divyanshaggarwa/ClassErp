// scripts/import-csv.mjs
// Run:  node scripts/import-csv.mjs
import { createClient } from "@supabase/supabase-js";
import { parse } from "csv-parse/sync";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const CSV_PATH = path.resolve("students.csv");
const EMAIL_DOMAIN = "classerp.local";

if (!fs.existsSync(CSV_PATH)) {
  console.error(`❌ students.csv not found at ${CSV_PATH}`);
  process.exit(1);
}
if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error("❌ Missing env vars in .env.local");
  process.exit(1);
}

// ---- Load & validate CSV ----
const rows = parse(fs.readFileSync(CSV_PATH, "utf8"), {
  columns: true,
  skip_empty_lines: true,
  trim: true,
  bom: true,
});

const required = ["erp_id", "name", "father_name", "contact", "role"];
const headers = Object.keys(rows[0] || {});
const missing = required.filter((h) => !headers.includes(h));
if (missing.length) {
  console.error(`❌ CSV missing required columns: ${missing.join(", ")}`);
  console.error(`   Found headers: ${headers.join(", ")}`);
  process.exit(1);
}

console.log(`📋 Found ${rows.length} rows in students.csv\n`);

// ---- Import ----
let created = 0, skipped = 0, failed = 0;
const seenErp = new Set();
const errors = [];

for (let i = 0; i < rows.length; i++) {
  const row = rows[i];
  const erpId = String(row.erp_id || "").trim();
  const name = String(row.name || "").trim();
  const fatherName = String(row.father_name || "").trim() || null;
  const mobile = String(row.contact || "").trim() || null;
  const roleLower = String(row.role || "").trim().toLowerCase();
  const isCR = roleLower === "cr" || roleLower === "class representative" || roleLower === "representative";

  // class_roll: explicit column if present, else CSV row order
  const explicitRoll = row.class_roll ? parseInt(String(row.class_roll), 10) : null;
  const classRoll = explicitRoll ?? (i + 1);

  if (!erpId) { errors.push(`Row ${i + 1}: missing erp_id`); failed++; continue; }
  if (!name)  { errors.push(`Row ${i + 1}: missing name`);   failed++; continue; }
  if (seenErp.has(erpId)) {
    errors.push(`${erpId}: duplicate erp_id in CSV`);
    failed++; continue;
  }
  seenErp.add(erpId);

  const email = `${erpId}@${EMAIL_DOMAIN}`;

  // Skip if already imported
  const { data: existing } = await db
    .from("students")
    .select("id")
    .eq("erp_id", erpId)
    .maybeSingle();

  if (existing) {
    console.log(`⏭  ${String(classRoll).padStart(2, "0")}  ${erpId}  ${name} — skipped (exists)`);
    skipped++;
    continue;
  }

  // Create auth user
  let authUserId = null;
  const { data: authData, error: authErr } = await db.auth.admin.createUser({
    email,
    password: erpId,                 // initial password = erp_id
    email_confirm: true,
    user_metadata: { full_name: name, erp_id: erpId },
  });

  if (authErr) {
    if (authErr.message?.toLowerCase().includes("already")) {
      const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
      const found = list?.users?.find((u) => u.email === email);
      if (found) authUserId = found.id;
    }
    if (!authUserId) {
      errors.push(`${erpId}: auth create failed — ${authErr.message}`);
      failed++;
      continue;
    }
  } else {
    authUserId = authData.user.id;
  }

  // Insert students row
  const { error: insErr } = await db.from("students").insert({
    class_roll: classRoll,
    erp_id: erpId,
    full_name: name,
    father_name: fatherName,
    mobile,
    auth_user_id: authUserId,
    is_cr: isCR,
    must_change_password: true,
    profile_completed: false,
  });

  if (insErr) {
    errors.push(`${erpId}: insert failed — ${insErr.message}`);
    // rollback auth user so re-run isn't blocked
    if (authUserId) await db.auth.admin.deleteUser(authUserId).catch(() => {});
    failed++;
    continue;
  }

  console.log(`✅ ${String(classRoll).padStart(2, "0")}  ${erpId}  ${name}${isCR ? "  [CR]" : ""}`);
  created++;
}

// ---- Summary ----
console.log(`\n──────── Summary ────────`);
console.log(`✅ Created:  ${created}`);
console.log(`⏭  Skipped:  ${skipped}`);
console.log(`❌ Failed:   ${failed}`);
if (errors.length) {
  console.log(`\nErrors:`);
  errors.forEach((e) => console.log(`   • ${e}`));
}
process.exit(failed > 0 ? 1 : 0);
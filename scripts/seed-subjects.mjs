// scripts/seed-subjects.mjs
// Run:  node scripts/seed-subjects.mjs
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

// 10 subjects — name + code only.
// Faculty / semester / icon are left to schema defaults (nullable / 5 / 'book').
const subjects = [
  { code: "PH101",  name: "Engineering Physics" },
  { code: "PH101L", name: "Engineering Physics (Lab)" },
  { code: "MA101",  name: "Engineering Mathematics" },
  { code: "CS101",  name: "Programming For Problem Solving" },
  { code: "CS101L", name: "Programming For Problem Solving (Lab)" },
  { code: "HS101",  name: "Professional Communication" },
  { code: "HS101L", name: "Professional Communication (Lab)" },
  { code: "CS102",  name: "Fundamentals of AI Tools and Applications" },
  { code: "HS102",  name: "Disaster Management" },
  { code: "HS103",  name: "Environment & Sustainability" },
];

const main = async () => {
  // Sanity check env
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error("❌ Missing env vars. Ensure .env.local has:");
    console.error("   NEXT_PUBLIC_SUPABASE_URL=...");
    console.error("   SUPABASE_SERVICE_ROLE_KEY=...");
    process.exit(1);
  }

  console.log(`→ Seeding ${subjects.length} subjects...`);

  const { data, error } = await db
    .from("subjects")
    .upsert(subjects, { onConflict: "code" })
    .select("id, code, name");

  if (error) {
    console.error("❌ Insert failed:", error.message);
    if (error.details) console.error("   details:", error.details);
    if (error.hint)    console.error("   hint:", error.hint);
    process.exit(1);
  }

  console.log(`✅ Seeded ${data.length} subjects:`);
  for (const s of data) console.log(`   • ${s.code.padEnd(7)} ${s.name}`);
};

main().catch((e) => {
  console.error("❌ Unexpected error:", e);
  process.exit(1);
});
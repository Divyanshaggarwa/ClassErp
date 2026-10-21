// scripts/reset-db.mjs
// Run: node scripts/reset-db.mjs
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const main = async () => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error("❌ Missing env vars. Ensure .env.local has NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
    process.exit(1);
  }

  console.log("⚠️  WARNING: This will permanently delete ALL students, sessions, attendance records, and login accounts.");
  console.log("   (The 10 Subjects will be kept intact).");
  console.log("Starting database reset in 3 seconds...");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  // 1. Delete Attendance (child of sessions and students)
  console.log("\n-> Wiping attendance records...");
  const { error: attErr } = await db
    .from("attendance")
    .delete()
    .neq("id", "00000000-0000-0000-0000-000000000000"); // Dummy UUID to delete all rows
  if (attErr) console.error("   ❌ Failed:", attErr.message);
  else console.log("   ✅ Attendance wiped.");

  // 2. Delete Sessions
  console.log("-> Wiping sessions...");
  const { error: sessErr } = await db
    .from("sessions")
    .delete()
    .neq("id", "00000000-0000-0000-0000-000000000000");
  if (sessErr) console.error("   ❌ Failed:", sessErr.message);
  else console.log("   ✅ Sessions wiped.");

  // 3. Delete Students
  console.log("-> Wiping students roster...");
  const { error: studErr } = await db
    .from("students")
    .delete()
    .neq("id", "00000000-0000-0000-0000-000000000000");
  if (studErr) console.error("   ❌ Failed:", studErr.message);
  else console.log("   ✅ Students wiped.");

  // 4. Delete Auth Users (Login Accounts)
  console.log("-> Wiping Supabase Auth users...");
  const { data: { users }, error: listError } = await db.auth.admin.listUsers({ perPage: 1000 });
  
  if (listError) {
    console.error("   ❌ Failed to fetch auth users:", listError.message);
  } else if (users.length === 0) {
    console.log("   ✅ No auth users found to delete.");
  } else {
    let deletedCount = 0;
    for (const user of users) {
      const { error: delError } = await db.auth.admin.deleteUser(user.id);
      if (delError) {
        console.error(`   ❌ Failed to delete auth user ${user.email}:`, delError.message);
      } else {
        deletedCount++;
      }
    }
    console.log(`   ✅ Deleted ${deletedCount} auth users.`);
  }

  console.log("\n🎉 DATABASE RESET COMPLETE!");
  console.log("You are ready to re-import your students.");
  console.log("Run: node scripts/import-csv.mjs");
  process.exit(0);
};

main().catch((e) => {
  console.error("❌ Unexpected error:", e);
  process.exit(1);
});
// scripts/create-test-student.mjs
// Run: node scripts/create-test-student.mjs
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const TEST_ERP_ID = "9999999";
const TEST_EMAIL = `${TEST_ERP_ID}@classerp.local`;
const TEST_PASSWORD = "Test@123";

async function createTestStudent() {
  console.log("⏳ Setting up Test Student...");

  let userId = null;

  // 1. Create or Find Auth User
  const { data: authData, error: authErr } = await db.auth.admin.createUser({
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: "Test Student", erp_id: TEST_ERP_ID },
  });

  if (authErr) {
    if (authErr.message.includes("already registered") || authErr.message.includes("already exists")) {
      console.log("ℹ️ Auth user already exists. Fetching existing ID...");
      const { data: { users } } = await db.auth.admin.listUsers();
      const existingUser = users.find(u => u.email === TEST_EMAIL);
      if (existingUser) userId = existingUser.id;
    } else {
      console.error("❌ Auth Error:", authErr.message);
      return;
    }
  } else {
    userId = authData.user.id;
  }

  if (!userId) {
    console.error("❌ Could not determine Auth User ID.");
    return;
  }

  // 2. Insert or Update Student Profile
  const { error: dbErr } = await db.from("students").upsert({
    class_roll: 99, // Placed at the end so it doesn't mess up real roll numbers
    erp_id: TEST_ERP_ID,
    full_name: "Test Student",
    auth_user_id: userId,
    is_cr: false,
    must_change_password: false, // Skip password change screen
    profile_completed: true,     // Skip profile completion screen
    custom_data: {}              // Start with empty custom data
  }, { onConflict: "erp_id" });

  if (dbErr) {
    console.error("❌ Database Error:", dbErr.message);
  } else {
    console.log("\n✅ Test Student is ready!");
    console.log("====================================");
    console.log(`🔑 ERP ID:  ${TEST_ERP_ID}`);
    console.log(`🔒 Password: ${TEST_PASSWORD}`);
    console.log("====================================");
    console.log("Open an Incognito window and log in with these credentials.\n");
  }
}

createTestStudent();
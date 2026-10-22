// scripts/add-student.mjs
// Usage: node scripts/add-student.mjs "Full Name" "ERP_ID" "Father Name" "Mobile" "Class Roll (optional)"
// node scripts/add-student.mjs "Rahul Sharma" "26101054" "Mr. Sharma" "9876543210" 15
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const main = async () => {
  // 1. Get arguments from the terminal
  const [fullName, erpId, fatherName, mobile, manualRoll] = process.argv.slice(2);

  if (!fullName || !erpId) {
    console.error("❌ Usage: node scripts/add-student.mjs \"Full Name\" \"ERP_ID\" \"Father Name\" \"Mobile\" \"Optional_Roll_No\"");
    process.exit(1);
  }

  console.log(`Adding student: ${fullName} (${erpId})...`);

  // 2. Determine Class Roll
  let classRoll = manualRoll ? parseInt(manualRoll) : null;
  
  if (!classRoll) {
    // If no roll provided, find the current highest roll and add 1
    const { data: maxRollData } = await db
      .from("students")
      .select("class_roll")
      .order("class_roll", { ascending: false })
      .limit(1)
      .single();
    classRoll = maxRollData ? maxRollData.class_roll + 1 : 1;
  }

  // 3. Create Auth User
  const email = `${erpId}@classerp.local`;
  const { data: authData, error: authErr } = await db.auth.admin.createUser({
    email,
    password: erpId, // Initial password is the ERP ID
    email_confirm: true,
    user_metadata: { full_name: fullName, erp_id: erpId },
  });

  if (authErr) {
    if (authErr.message.includes("already registered")) {
      console.error(`❌ User with ERP ID ${erpId} already exists in Auth.`);
      process.exit(1);
    }
    console.error("❌ Auth Error:", authErr.message);
    process.exit(1);
  }

  // 4. Insert into Students Table
  const { error: dbErr } = await db.from("students").insert({
    class_roll: classRoll,
    erp_id: erpId,
    full_name: fullName,
    father_name: fatherName || null,
    mobile: mobile || null,
    auth_user_id: authData.user.id,
    is_cr: false,
    must_change_password: true,
    profile_completed: false,
  });

  if (dbErr) {
    console.error("❌ DB Insert Error:", dbErr.message);
    // Rollback auth user
    await db.auth.admin.deleteUser(authData.user.id);
    process.exit(1);
  }

  console.log(`✅ Student added successfully!`);
  console.log(`   Name: ${fullName}`);
  console.log(`   ERP ID: ${erpId}`);
  console.log(`   Assigned Class Roll: ${classRoll}`);
  console.log(`   Initial Password: ${erpId}`);
};

main().catch((e) => {
  console.error("❌ Unexpected error:", e);
  process.exit(1);
});
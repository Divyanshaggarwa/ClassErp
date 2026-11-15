import { NextResponse } from "next/server";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = supabaseServer(req);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Verify the requester is a CR
    const { data: cr } = await supabase.from("students").select("is_cr").eq("auth_user_id", user.id).single();
    if (!cr?.is_cr) return NextResponse.json({ error: "Forbidden: Only CRs can add students" }, { status: 403 });

    const { fullName, erpId, classRoll, fatherName, mobile, email, univRoll } = await req.json();
    if (!fullName || !erpId || !classRoll) {
      return NextResponse.json({ error: "Name, ERP ID, and Roll Number are required." }, { status: 400 });
    }

    const admin = supabaseAdmin();
    
    // 1. Create Auth User
    const authEmail = `${erpId}@classerp.local`;
    const { data: authData, error: authErr } = await admin.auth.admin.createUser({
      email: authEmail,
      password: erpId, // Initial password is their ERP ID
      email_confirm: true,
      user_metadata: { full_name: fullName, erp_id: erpId },
    });

    if (authErr) {
      return NextResponse.json({ error: authErr.message }, { status: 400 });
    }

    // 2. Insert into Students Table
    const { error: dbErr } = await admin.from("students").insert({
      class_roll: parseInt(classRoll),
      erp_id: erpId,
      full_name: fullName,
      father_name: fatherName || null,
      mobile: mobile || null,
      email: email || null,
      university_roll: univRoll || null,
      auth_user_id: authData.user.id,
      is_cr: false,
      must_change_password: true,
      profile_completed: false,
    });

    if (dbErr) {
      // Rollback: Delete the auth user if DB insert fails (e.g. duplicate roll number)
      await admin.auth.admin.deleteUser(authData.user.id);
      return NextResponse.json({ error: dbErr.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
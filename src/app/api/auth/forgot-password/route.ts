import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const { erpId, verificationCode, newPassword } = await req.json();

    if (!erpId || !verificationCode || !newPassword) {
      return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
    }

    if (newPassword.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });
    }

    const admin = supabaseAdmin();

    // 1. Verify Identity: Check if ERP ID matches Mobile or Univ Roll
    const { data: student, error: fetchErr } = await admin
      .from("students")
      .select("id, auth_user_id, mobile, university_roll")
      .eq("erp_id", erpId)
      .single();

    if (fetchErr || !student) {
      return NextResponse.json({ error: "Student record not found." }, { status: 404 });
    }

    // Verification logic: The provided code must match their mobile OR university roll
    const isMobileMatch = student.mobile && student.mobile.trim() === verificationCode.trim();
    const isRollMatch = student.university_roll && student.university_roll.trim() === verificationCode.trim();

    if (!isMobileMatch && !isRollMatch) {
      return NextResponse.json({ error: "Verification failed. Mobile number or Roll number does not match our records." }, { status: 401 });
    }

    if (!student.auth_user_id) {
      return NextResponse.json({ error: "No login account linked to this student." }, { status: 404 });
    }

    // 2. Update Password securely via Admin API
    const { error: updateErr } = await admin.auth.admin.updateUserById(
      student.auth_user_id,
      { password: newPassword }
    );

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    // 3. Ensure they don't get forced to change it immediately
    await admin.from("students").update({ must_change_password: false }).eq("id", student.id);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
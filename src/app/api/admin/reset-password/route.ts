import { NextResponse } from "next/server";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = supabaseServer(req);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Verify CR
    const { data: cr } = await supabase.from("students").select("is_cr").eq("auth_user_id", user.id).single();
    if (!cr?.is_cr) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { studentId } = await req.json();
    const admin = supabaseAdmin();

    const { data: student, error: studentError } = await admin.from("students").select("auth_user_id, erp_id").eq("id", studentId).single();
    if (studentError) throw studentError;
    if (!student?.auth_user_id) return NextResponse.json({ error: "Auth account not found." }, { status: 404 });

    // Reset password to ERP ID
    const { error } = await admin.auth.admin.updateUserById(
      student.auth_user_id,
      { password: student.erp_id }
    );

    if (error) throw error;

    // Force them to change it on next login
    const { error: profileError } = await admin
      .from("students")
      .update({ must_change_password: true })
      .eq("id", studentId);
    if (profileError) throw profileError;

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
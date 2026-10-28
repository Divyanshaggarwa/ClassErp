import { NextResponse } from "next/server";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = supabaseServer();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Verify CR
    const { data: cr } = await supabase.from("students").select("is_cr").eq("auth_user_id", user.id).single();
    if (!cr?.is_cr) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { studentId, erpId } = await req.json();
    const admin = supabaseAdmin();

    const { data: student } = await admin.from("students").select("auth_user_id").eq("id", studentId).single();
    if (!student?.auth_user_id) return NextResponse.json({ error: "Auth account not found." }, { status: 404 });

    // Reset password to ERP ID
    const { error } = await admin.auth.admin.updateUserById(
      student.auth_user_id,
      { password: erpId }
    );

    if (error) throw error;

    // Force them to change it on next login
    await admin.from("students").update({ must_change_password: true }).eq("id", studentId);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
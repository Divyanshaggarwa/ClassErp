import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request, { params }: { params: { sessionId: string } }) {
  const supabase = supabaseServer(req);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: cr, error: crError } = await supabase.from("students").select("is_cr").eq("auth_user_id", user.id).single();
  if (crError) return NextResponse.json({ error: crError.message }, { status: 500 });
  if (!cr?.is_cr) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { studentId, status, action } = await req.json();
  if (!studentId || (!action && status !== "present" && status !== "absent")) {
    return NextResponse.json({ error: "Student and valid attendance status are required." }, { status: 400 });
  }

  let updatePayload: any = {
    session_id: params.sessionId,
    student_id: studentId,
    marked_at: new Date().toISOString()
  };

  if (action === "verify") {
    updatePayload.status = "present";
    updatePayload.marked_by = "cr_override";
  } else {
    // Normal override (Mark Present / Mark Absent)
    updatePayload.status = status;
    updatePayload.marked_by = "cr_override";
  }

  const { error } = await supabase.from("attendance").upsert(updatePayload, { onConflict: "session_id, student_id" });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
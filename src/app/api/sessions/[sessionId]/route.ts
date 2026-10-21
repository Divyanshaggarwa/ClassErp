import { NextResponse } from "next/server";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: Request, { params }: { params: { sessionId: string } }) {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = supabaseAdmin();
  const { data: session } = await admin.from("sessions").select("*, subjects(name, code)").eq("id", params.sessionId).single();
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  let sessionData = session;

  // AUTO-END LOGIC
  if (session.status === "live" && new Date(session.ends_at) < new Date()) {
    const { data: updated } = await admin.from("sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", session.id).select("*, subjects(name, code)").single();
    if (updated) sessionData = updated;
  }

  const { data: allStudents } = await admin.from("students").select("id, full_name, erp_id, class_roll").order("class_roll");
  const { data: attendance } = await admin.from("attendance").select("*").eq("session_id", params.sessionId);

  const students = (allStudents || []).map(student => {
    const att = (attendance || []).find(a => a.student_id === student.id);
    return { ...student, attendance: att ? [att] : [] };
  });

  return NextResponse.json({ session: sessionData, students });
}

export async function PATCH(req: Request, { params }: { params: { sessionId: string } }) {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: student } = await supabase.from("students").select("is_cr").eq("auth_user_id", user.id).single();
  if (!student?.is_cr) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { action, minutes } = await req.json();

  if (action === "end") {
    await supabase.from("sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", params.sessionId);
    return NextResponse.json({ success: true });
  }

  if (action === "extend") {
    const { data: session } = await supabase.from("sessions").select("ends_at, extension_minutes").eq("id", params.sessionId).single();
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    const newEndsAt = new Date(new Date(session.ends_at).getTime() + minutes * 60000).toISOString();
    await supabase.from("sessions").update({ ends_at: newEndsAt, extension_minutes: (session.extension_minutes || 0) + minutes }).eq("id", params.sessionId);
    return NextResponse.json({ success: true, newEndsAt });
  }

  if (action === "resume") {
    // RESUME TIMER: Changed to exactly 5 minutes
    const newEndsAt = new Date(Date.now() + 5 * 60000).toISOString(); 
    await supabase.from("sessions").update({ status: "live", ends_at: newEndsAt, resumed_at: new Date().toISOString() }).eq("id", params.sessionId);
    return NextResponse.json({ success: true, newEndsAt });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
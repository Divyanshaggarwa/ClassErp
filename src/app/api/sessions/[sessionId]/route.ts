import { NextResponse } from "next/server";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: Request, { params }: { params: { sessionId: string } }) {
  const supabase = supabaseServer(req);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: cr, error: crError } = await supabase.from("students").select("is_cr").eq("auth_user_id", user.id).single();
  if (crError) return NextResponse.json({ error: crError.message }, { status: 500 });
  if (!cr?.is_cr) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const admin = supabaseAdmin();
  const { data: session, error: sessionError } = await admin.from("sessions").select("*, subjects(name, code)").eq("id", params.sessionId).single();
  if (sessionError && sessionError.code !== "PGRST116") return NextResponse.json({ error: sessionError.message }, { status: 500 });
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  let sessionData = session;

  // AUTO-END LOGIC
  if (session.status === "live" && new Date(session.ends_at) < new Date()) {
    const { data: updated, error: updateError } = await admin.from("sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", session.id).select("*, subjects(name, code)").single();
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });
    if (updated) sessionData = updated;
  }

  const { data: allStudents, error: studentsError } = await admin.from("students").select("id, full_name, erp_id, class_roll").order("class_roll");
  if (studentsError) return NextResponse.json({ error: studentsError.message }, { status: 500 });
  const { data: attendance, error: attendanceError } = await admin.from("attendance").select("*").eq("session_id", params.sessionId);
  if (attendanceError) return NextResponse.json({ error: attendanceError.message }, { status: 500 });

  const students = (allStudents || []).map(student => {
    const att = (attendance || []).find(a => a.student_id === student.id);
    return { ...student, attendance: att ? [att] : [] };
  });

  return NextResponse.json({ session: sessionData, students });
}

export async function PATCH(req: Request, { params }: { params: { sessionId: string } }) {
  const supabase = supabaseServer(req);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: student, error: studentError } = await supabase.from("students").select("is_cr").eq("auth_user_id", user.id).single();
  if (studentError) return NextResponse.json({ error: studentError.message }, { status: 500 });
  if (!student?.is_cr) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { action, minutes } = await req.json();

  if (action === "end") {
    const { data, error } = await supabase.from("sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", params.sessionId).select("id").maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    return NextResponse.json({ success: true });
  }

  if (action === "extend") {
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 60) {
      return NextResponse.json({ error: "Extension must be between 1 and 60 minutes." }, { status: 400 });
    }
    const { data: session, error: sessionError } = await supabase.from("sessions").select("ends_at, status").eq("id", params.sessionId).single();
    if (sessionError && sessionError.code !== "PGRST116") return NextResponse.json({ error: sessionError.message }, { status: 500 });
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    if (session.status !== "live") return NextResponse.json({ error: "Only a live session can be extended." }, { status: 400 });

    const newEndsAt = new Date(new Date(session.ends_at).getTime() + minutes * 60000).toISOString();
    const { error } = await supabase.from("sessions").update({ ends_at: newEndsAt }).eq("id", params.sessionId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, newEndsAt });
  }

  if (action === "resume") {
    // RESUME TIMER: Changed to exactly 5 minutes (5 * 60000 ms)
    const newEndsAt = new Date(Date.now() + 5 * 60000).toISOString(); 
    const { data, error } = await supabase.from("sessions").update({
      status: "live", 
      ends_at: newEndsAt, 
      resumed_at: new Date().toISOString() 
    }).eq("id", params.sessionId).select("id").maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    return NextResponse.json({ success: true, newEndsAt });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
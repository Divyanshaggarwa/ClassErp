import { NextResponse } from "next/server";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = supabaseServer();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { passkey } = await req.json();
    if (!passkey) return NextResponse.json({ error: "Passkey required" }, { status: 400 });

    const admin = supabaseAdmin();

    // 1. Get Student
    const { data: student } = await admin.from("students").select("id").eq("auth_user_id", user.id).single();
    if (!student) return NextResponse.json({ error: "Student record not found" }, { status: 404 });

    // 2. Find active session with this passkey
    const { data: session } = await admin
      .from("sessions")
      .select("*")
      .eq("status", "live")
      .eq("passkey", passkey)
      .single();

    if (!session) {
      return NextResponse.json({ error: "Invalid passkey or session has ended." }, { status: 400 });
    }

    // 3. STRICT TIME CHECK
    if (new Date(session.ends_at) < new Date()) {
      await admin.from("sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", session.id);
      return NextResponse.json({ error: "This session has already ended." }, { status: 400 });
    }

    // 4. Check if already marked
    const { data: existing } = await admin
      .from("attendance")
      .select("id")
      .eq("session_id", session.id)
      .eq("student_id", student.id)
      .single();

    if (existing) {
      return NextResponse.json({ error: "You have already marked attendance for this session." }, { status: 400 });
    }

    // 5. Determine Late status (FIXED)
    // Use resumed_at if the session was resumed, otherwise use started_at
    const baseTimeStr = session.resumed_at || session.started_at; 
    const baseTime = new Date(baseTimeStr).getTime();
    const now = new Date().getTime();
    const diffMins = (now - baseTime) / 60000;
    
    // If it's been more than 5 minutes since the (most recent) start, mark late
    const status = diffMins > 5 ? "late" : "present";

    // 6. Mark Present
    const { error: insErr } = await admin.from("attendance").insert({
      session_id: session.id,
      student_id: student.id,
      status: status,
      marked_by: "self",
    });

    if (insErr) throw insErr;

    return NextResponse.json({ success: true, subject: session.subject_id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
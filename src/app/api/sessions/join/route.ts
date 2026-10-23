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

    // 2. Find session with this passkey (Must be 'live')
    const { data: session } = await admin
      .from("sessions")
      .select("*")
      .eq("status", "live")
      .eq("passkey", passkey)
      .single();

    if (!session) {
      return NextResponse.json({ error: "Invalid passkey or session is closed." }, { status: 400 });
    }

    // 3. STRICT TIME CHECK: Automatically end if time is up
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
      return NextResponse.json({ error: "You have already marked attendance." }, { status: 400 });
    }

    // 5. Mark Present (No more late logic)
    const { error: insErr } = await admin.from("attendance").insert({
      session_id: session.id,
      student_id: student.id,
      status: "present", 
      marked_by: "self",
    });

    if (insErr) throw insErr;

    return NextResponse.json({ success: true, subject: session.subject_id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
import { NextResponse } from "next/server";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = supabaseServer(req);
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { passkey, deviceFingerprint } = await req.json();
    if (typeof passkey !== "string" || !/^\d{6}$/.test(passkey)) {
      return NextResponse.json({ error: "Enter the 6-digit passkey." }, { status: 400 });
    }

    const admin = supabaseAdmin();
    const { data: student, error: studentError } = await admin.from("students").select("id, profile_completed").eq("auth_user_id", user.id).single();
    if (studentError) return NextResponse.json({ error: studentError.message }, { status: 500 });
    if (!student) return NextResponse.json({ error: "Student record not found" }, { status: 404 });
    if (!student.profile_completed) return NextResponse.json({ error: "Finish your profile to mark attendance." }, { status: 400 });

    const { data: session, error: sessionError } = await admin.from("sessions").select("*").eq("status", "live").eq("passkey", passkey).maybeSingle();
    if (sessionError) return NextResponse.json({ error: sessionError.message }, { status: 500 });
    if (!session) return NextResponse.json({ error: "Invalid passkey or session ended." }, { status: 400 });

    if (new Date(session.ends_at) < new Date()) {
      const { error } = await admin.from("sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", session.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ error: "This session has already ended." }, { status: 400 });
    }

    // ---------------------------------------------------------
    // DEVICE FINGERPRINT LOCK (Strict enforcement)
    // ---------------------------------------------------------
    if (deviceFingerprint) {
      const { data: deviceCheck, error: deviceError } = await admin
        .from("attendance")
        .select("id")
        .eq("session_id", session.id) 
        .eq("device_fingerprint", deviceFingerprint)
        .maybeSingle();
      if (deviceError) return NextResponse.json({ error: deviceError.message }, { status: 500 });
        
      if (deviceCheck) {
        return NextResponse.json({ 
          error: "This device has already been used to mark attendance for another student in this session." 
        }, { status: 400 });
      }
    }

    const { data: existing, error: existingError } = await admin.from("attendance").select("id").eq("session_id", session.id).eq("student_id", student.id).maybeSingle();
    if (existingError) return NextResponse.json({ error: existingError.message }, { status: 500 });
    if (existing) return NextResponse.json({ error: "You have already marked attendance." }, { status: 400 });

    // GPS is completely bypassed. Marked as normal "self"
    const { error: insErr } = await admin.from("attendance").insert({
      session_id: session.id,
      student_id: student.id,
      status: "present", 
      marked_by: "self",
      device_fingerprint: deviceFingerprint
    });

    if (insErr) throw insErr;
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
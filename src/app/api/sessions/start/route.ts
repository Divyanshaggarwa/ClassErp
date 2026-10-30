import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = supabaseServer();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: student } = await supabase.from("students").select("id, is_cr").eq("auth_user_id", user.id).single();
    if (!student?.is_cr) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    // Lat & Lng are now ignored to prevent blocking
    const { subjectId, durationMinutes } = await req.json();
    if (!subjectId || !durationMinutes) return NextResponse.json({ error: "Missing fields" }, { status: 400 });

    const { data: existing } = await supabase.from("sessions").select("id").eq("status", "live").eq("subject_id", subjectId).maybeSingle();
    if (existing) return NextResponse.json({ error: "A live session for this subject is already running." }, { status: 400 });

    const passkey = Math.floor(100000 + Math.random() * 900000).toString();
    const now = new Date();
    const endsAt = new Date(now.getTime() + durationMinutes * 60000);

    const { data: session, error } = await supabase
      .from("sessions")
      .insert({
        subject_id: subjectId,
        started_by: student.id,
        passkey, 
        status: "live", 
        duration_minutes: durationMinutes,
        started_at: now.toISOString(), 
        ends_at: endsAt.toISOString(), 
        total_students: 53,
        // We explicitly set these to null since GPS is on hold
        cr_lat: null, 
        cr_lng: null 
      }).select("id").single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, sessionId: session.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
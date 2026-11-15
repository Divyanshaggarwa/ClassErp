import { NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = supabaseServer(req);
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: student, error: studentError } = await supabase.from("students").select("id, is_cr").eq("auth_user_id", user.id).single();
    if (studentError) return NextResponse.json({ error: studentError.message }, { status: 500 });
    if (!student?.is_cr) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    let body: { subjectId?: unknown; durationMinutes?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }

    const { subjectId, durationMinutes } = body;
    if (typeof subjectId !== "string" || !subjectId || ![5, 10, 15, 20, 30, 45].includes(Number(durationMinutes))) {
      return NextResponse.json({ error: "Select a subject and a valid session duration." }, { status: 400 });
    }
    const duration = Number(durationMinutes);

    const admin = supabaseAdmin();
    const { data: subject, error: subjectError } = await admin.from("subjects").select("id").eq("id", subjectId).maybeSingle();
    if (subjectError) return NextResponse.json({ error: subjectError.message }, { status: 500 });
    if (!subject) return NextResponse.json({ error: "The selected subject was not found." }, { status: 404 });

    const { data: liveSessions, error: liveError } = await admin
      .from("sessions")
      .select("id, ends_at")
      .eq("status", "live");
    if (liveError) return NextResponse.json({ error: liveError.message }, { status: 500 });

    const now = new Date();
    const expiredIds = (liveSessions ?? [])
      .filter((session) => new Date(session.ends_at) <= now)
      .map((session) => session.id);
    if (expiredIds.length > 0) {
      const { error: expireError } = await admin
        .from("sessions")
        .update({ status: "ended", ended_at: now.toISOString() })
        .in("id", expiredIds);
      if (expireError) return NextResponse.json({ error: expireError.message }, { status: 500 });
    }

    const activeSession = (liveSessions ?? []).find((session) => new Date(session.ends_at) > now);
    if (activeSession) {
      return NextResponse.json({ error: "Another session is already live. End it before starting a new one." }, { status: 409 });
    }

    const { count: totalStudents, error: countError } = await admin
      .from("students")
      .select("id", { count: "exact", head: true });
    if (countError) return NextResponse.json({ error: countError.message }, { status: 500 });

    const passkey = Math.floor(100000 + Math.random() * 900000).toString();
    const endsAt = new Date(now.getTime() + duration * 60000);

    const { data: session, error } = await admin
      .from("sessions")
      .insert({
        subject_id: subjectId,
        started_by: student.id,
        passkey, 
        status: "live", 
        duration_minutes: duration,
        started_at: now.toISOString(), 
        ends_at: endsAt.toISOString(), 
        total_students: totalStudents ?? 0
      }).select("id").single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, sessionId: session.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
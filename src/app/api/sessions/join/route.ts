import { NextResponse } from "next/server";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";

function getDistanceInMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function POST(req: Request) {
  try {
    const supabase = supabaseServer();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { passkey, studentLat, studentLng, deviceFingerprint } = await req.json();
    if (!passkey) return NextResponse.json({ error: "Passkey required" }, { status: 400 });

    const admin = supabaseAdmin();
    const { data: student } = await admin.from("students").select("id").eq("auth_user_id", user.id).single();
    if (!student) return NextResponse.json({ error: "Student record not found" }, { status: 404 });

    const { data: session } = await admin.from("sessions").select("*").eq("status", "live").eq("passkey", passkey).single();
    if (!session) return NextResponse.json({ error: "Invalid passkey or session ended." }, { status: 400 });

    if (new Date(session.ends_at) < new Date()) {
      await admin.from("sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", session.id);
      return NextResponse.json({ error: "This session has already ended." }, { status: 400 });
    }

    let markedBy = "self";

    // ---------------------------------------------------------
    // KILL SWITCH LOGIC: Only run checks if require_gps is true
    // ---------------------------------------------------------
    if (session.require_gps) {
      
      // 1. DEVICE FINGERPRINT CHECK
      if (deviceFingerprint) {
        const { data: deviceCheck } = await admin
          .from("attendance")
          .select("id")
          .eq("session_id", session.id) 
          .eq("device_fingerprint", deviceFingerprint)
          .maybeSingle();
          
        if (deviceCheck) {
          return NextResponse.json({ 
            error: "This device has already been used to mark attendance for another student in this session." 
          }, { status: 400 });
        }
      }

      // 2. GPS CHECK
      if (!session.cr_lat || !session.cr_lng) {
        // CR had no GPS, flag student as unverified
        markedBy = "self_no_gps";
      } else {
        if (studentLat && studentLng) {
          const distance = getDistanceInMeters(session.cr_lat, session.cr_lng, studentLat, studentLng);
          
          if (distance > 100) {
            return NextResponse.json({ 
              error: `You are too far from the classroom (${Math.round(distance)}m away). Proxy attendance is blocked.` 
            }, { status: 403 });
          }
        } else {
          // Student had no GPS, flag as unverified
          markedBy = "self_no_gps";
        }
      }
    }

    const { data: existing } = await admin.from("attendance").select("id").eq("session_id", session.id).eq("student_id", student.id).single();
    if (existing) return NextResponse.json({ error: "You have already marked attendance." }, { status: 400 });

    const { error: insErr } = await admin.from("attendance").insert({
      session_id: session.id,
      student_id: student.id,
      status: "present", 
      marked_by: markedBy,
      device_fingerprint: deviceFingerprint
    });

    if (insErr) throw insErr;
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
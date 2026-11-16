import { supabase } from "@/lib/supabase";
import { getDeviceFingerprint } from "@/lib/deviceFingerprint";
import * as Crypto from "expo-crypto";

type SessionSubject = { name: string; code: string };
type SubjectRelation = SessionSubject | SessionSubject[] | null;
type SessionRosterRow = {
  id: string;
  full_name: string;
  erp_id: string;
  class_roll: number;
  status: string | null;
};

export type LiveRosterStudent = {
  id: string;
  full_name: string;
  erp_id: string;
  class_roll: number;
  attendance: Array<{ status: string }>;
};

export type LiveSession = {
  id: string;
  status: string;
  ends_at: string;
  passkey: string;
  subjects: SessionSubject | null;
};

type HttpResponseContext = {
  status: number;
  clone: () => { text: () => Promise<string> };
};

function isHttpResponseContext(value: unknown): value is HttpResponseContext {
  if (typeof value !== "object" || value === null || !("status" in value) || !("clone" in value)) {
    return false;
  }
  return typeof value.status === "number" && typeof value.clone === "function";
}

async function requireCR() {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Your session has expired. Please sign in again.");

  const { data: cr, error } = await supabase
    .from("students")
    .select("id, is_cr")
    .eq("auth_user_id", user.id)
    .single();
  if (error) throw error;
  if (!cr.is_cr) throw new Error("Only CRs can manage attendance sessions.");
  return cr;
}

function normalizeSubject(subjects: SubjectRelation): SessionSubject | null {
  return Array.isArray(subjects) ? subjects[0] ?? null : subjects;
}

async function createPasskey(): Promise<string> {
  while (true) {
    const bytes = await Crypto.getRandomBytesAsync(3);
    const value = bytes[0] * 65_536 + bytes[1] * 256 + bytes[2];
    if (value < 16_200_000) return String(100_000 + (value % 900_000));
  }
}

export async function startLiveSession(subjectId: string, durationMinutes: number): Promise<string> {
  const cr = await requireCR();
  if (![5, 10, 15, 20, 30, 45].includes(durationMinutes)) {
    throw new Error("Select a valid session duration.");
  }

  const { data: subject, error: subjectError } = await supabase
    .from("subjects")
    .select("id")
    .eq("id", subjectId)
    .maybeSingle();
  if (subjectError) throw subjectError;
  if (!subject) throw new Error("The selected subject was not found.");

  const { data: liveSessions, error: liveError } = await supabase
    .from("sessions")
    .select("id, ends_at")
    .eq("status", "live");
  if (liveError) throw liveError;

  const now = new Date();
  const expiredIds = (liveSessions ?? [])
    .filter((session) => new Date(session.ends_at) <= now)
    .map((session) => session.id);
  if (expiredIds.length > 0) {
    const { error } = await supabase
      .from("sessions")
      .update({ status: "ended", ended_at: now.toISOString() })
      .in("id", expiredIds);
    if (error) throw error;
  }

  if ((liveSessions ?? []).some((session) => new Date(session.ends_at) > now)) {
    throw new Error("Another session is already live. End it before starting a new one.");
  }

  const { count, error: countError } = await supabase
    .from("students")
    .select("id", { count: "exact", head: true });
  if (countError) throw countError;

  const endsAt = new Date(now.getTime() + durationMinutes * 60_000).toISOString();
  const passkey = await createPasskey();
  const { data: session, error } = await supabase
    .from("sessions")
    .insert({
      subject_id: subjectId,
      started_by: cr.id,
      passkey,
      status: "live",
      duration_minutes: durationMinutes,
      started_at: now.toISOString(),
      ends_at: endsAt,
      total_students: count ?? 0,
    })
    .select("id")
    .single();
  if (error) throw error;
  return session.id;
}

export async function loadLiveSession(sessionId: string): Promise<{
  session: LiveSession;
  students: LiveRosterStudent[];
}> {
  await requireCR();

  const { data, error } = await supabase
    .from("sessions")
    .select("id, status, ends_at, subjects(name, code)")
    .eq("id", sessionId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Session not found.");

  const { data: secretData, error: secretError } = await supabase
    .from("session_secrets")
    .select("passkey")
    .eq("session_id", sessionId)
    .maybeSingle();
  if (secretError) throw secretError;
  if (!secretData) throw new Error("Session passkey is unavailable.");
  let session: LiveSession = {
    id: data.id,
    status: data.status,
    ends_at: data.ends_at,
    passkey: secretData.passkey,
    subjects: normalizeSubject(data.subjects as SubjectRelation),
  };

  if (session.status === "live" && new Date(session.ends_at) <= new Date()) {
    await endLiveSession(sessionId);
    session = { ...session, status: "ended" };
  }

  const { data: rosterData, error: rosterError } = await supabase.rpc("session_roster", {
    p_session_id: sessionId,
  });
  if (rosterError) throw rosterError;
  const students = ((rosterData ?? []) as SessionRosterRow[]).map((student) => ({
    id: student.id,
    full_name: student.full_name,
    erp_id: student.erp_id,
    class_roll: student.class_roll,
    attendance: student.status ? [{ status: student.status }] : [],
  }));

  return { session, students };
}

export async function endLiveSession(sessionId: string): Promise<void> {
  await requireCR();
  const { error } = await supabase.rpc("end_session", { p_session_id: sessionId });
  if (error) throw error;
}

export async function extendLiveSession(sessionId: string, minutes: number): Promise<string> {
  await requireCR();
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 60) {
    throw new Error("Extension must be between 1 and 60 minutes.");
  }

  const { data, error } = await supabase.rpc("extend_session", {
    p_session_id: sessionId,
    p_minutes: minutes,
  });
  if (error) throw error;
  if (typeof data !== "string") throw new Error("The server did not return the updated session end time.");
  return data;
}

export async function updateAttendanceStatus(
  sessionId: string,
  studentId: string,
  status: "present" | "absent",
): Promise<void> {
  await requireCR();
  const { error } = await supabase.rpc("cr_set_attendance", {
    p_session_id: sessionId,
    p_student_id: studentId,
    p_present: status === "present",
  });
  if (error) throw error;
}

export async function joinLiveSession(passkey: string, sessionId: string): Promise<string> {
  const normalizedPasskey = passkey.trim();
  if (!/^\d{6}$/.test(normalizedPasskey)) throw new Error("Enter the 6-digit passkey.");

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Your session has expired. Please sign in again.");

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("id, profile_completed")
    .eq("auth_user_id", user.id)
    .single();
  if (studentError) throw studentError;
  if (!student.profile_completed) throw new Error("Finish your profile to mark attendance.");

  const deviceFingerprint = await getDeviceFingerprint();
  const { data, error } = await supabase.rpc("mark_attendance", {
    p_session_id: sessionId,
    p_passkey: normalizedPasskey,
    p_device_fingerprint: deviceFingerprint,
  });
  if (error) throw error;
  const result = data as { ok: boolean; code?: string };
  if (!result?.ok) throw new Error(result?.code ?? "Could not mark attendance.");
  return sessionId;
}

export async function callMobileAdmin<T>(
  action: string,
  payload: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke("mobile-admin", {
    body: { ...payload, action },
  });
  if (error) {
    if (isHttpResponseContext(error.context)) {
      const response = error.context.clone();
      const body = await response.text();
      let result: unknown;
      try {
        result = body ? JSON.parse(body) : null;
      } catch {
        result = null;
      }
      if (result && typeof result === "object" && "error" in result && typeof result.error === "string") {
        throw new Error(result.error);
      }
      if (body.trim()) throw new Error(`mobile-admin returned HTTP ${response.status}: ${body}`);
      throw new Error(`mobile-admin returned HTTP ${response.status}: ${error.message}`);
    }
    throw new Error(error.message);
  }
  if (data && typeof data === "object" && "error" in data && typeof data.error === "string") {
    throw new Error(data.error);
  }
  return data as T;
}

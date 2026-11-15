import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { createAndSharePdf } from "@/lib/reports";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";

type Session = {
  id: string;
  status: string;
  started_at: string;
  subjects: { name: string; code: string }[] | { name: string; code: string } | null;
};

export default function HistoryScreen() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from("sessions")
      .select("id, status, started_at, subjects(name, code)")
      .order("started_at", { ascending: false });
    if (queryError) setError(queryError.message);
    else {
      setSessions(data ?? []);
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadSessions(); }, [loadSessions]);

  const exportSession = async (session: Session) => {
    setExportingId(session.id);
    try {
      const subject = Array.isArray(session.subjects) ? session.subjects[0] : session.subjects;
      const [{ data: attendance, error: attendanceError }, { data: students, error: studentsError }] = await Promise.all([
        supabase.from("attendance").select("student_id, status").eq("session_id", session.id),
        supabase.from("students").select("id, class_roll, full_name, erp_id").order("class_roll"),
      ]);
      if (attendanceError) throw attendanceError;
      if (studentsError) throw studentsError;
      const attendanceByStudent = new Map((attendance ?? []).map((record) => [record.student_id, record.status]));
      const roster = students ?? [];
      const presentCount = roster.filter((student) => {
        const status = attendanceByStudent.get(student.id);
        return status === "present" || status === "late";
      }).length;
      const date = new Date(session.started_at);
      const rows = roster.map((student) => [
        String(student.class_roll).padStart(2, "0"),
        student.full_name,
        student.erp_id,
        String(attendanceByStudent.get(student.id) ?? "absent").toUpperCase(),
      ]);
      await createAndSharePdf(
        "ClassERP Attendance Report",
        `${subject?.name ?? "Class session"} (${subject?.code ?? "N/A"}) · ${date.toLocaleDateString()} · ${presentCount} present · ${roster.length - presentCount} absent`,
        ["Roll No", "Student Name", "ERP ID", "Status"],
        rows,
        `Attendance_${subject?.code ?? "session"}_${date.toISOString().slice(0, 10)}.pdf`,
      );
      setError(null);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "Could not export attendance.");
    } finally {
      setExportingId(null);
    }
  };

  return (
    <MobilePage title="Session History" subtitle="Review attendance sessions and export reports.">
      {error && <Text className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</Text>}
      {loading ? <ActivityIndicator size="large" color="#4F46E5" /> : sessions.length === 0 ? (
        <EmptyState title="No sessions yet" message="Sessions you start will appear here." />
      ) : sessions.map((session) => {
        const isLive = session.status === "live";
        const subject = Array.isArray(session.subjects) ? session.subjects[0] : session.subjects;
        return (
          <View key={session.id} className="gap-3 rounded-2xl border border-border bg-surface p-4">
            <Pressable onPress={() => router.push(`/cr/live/${session.id}`)} className="flex-row items-center gap-3">
              <View className={`h-11 w-11 items-center justify-center rounded-xl ${isLive ? "bg-success-soft" : "bg-surface-subtle"}`}>
                <MaterialIcons name={isLive ? "sensors" : "history-edu"} size={22} color={isLive ? "#16A34A" : "#475569"} />
              </View>
              <View className="flex-1">
                <Text className="font-semibold text-text">{subject?.name ?? "Class session"}</Text>
                <Text className="mt-1 text-xs text-text-muted">
                  {new Date(session.started_at).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })} · {subject?.code}
                </Text>
              </View>
              <View className={`rounded-full px-2.5 py-1 ${isLive ? "bg-success-soft" : "bg-surface-subtle"}`}>
                <Text className={`text-[10px] font-bold ${isLive ? "text-success" : "text-text-muted"}`}>{isLive ? "LIVE" : "ENDED"}</Text>
              </View>
            </Pressable>
            {!isLive && (
              <Pressable disabled={exportingId === session.id} onPress={() => { void exportSession(session); }} className="h-10 flex-row items-center justify-center gap-2 rounded-lg border border-border bg-surface-subtle disabled:opacity-50">
                <MaterialIcons name="picture-as-pdf" size={18} color="#4F46E5" />
                <Text className="text-sm font-semibold text-primary">{exportingId === session.id ? "Preparing PDF..." : "Share attendance report"}</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </MobilePage>
  );
}

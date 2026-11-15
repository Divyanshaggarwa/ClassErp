import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";
import { PasskeyEntry } from "@/components/attendance/PasskeyEntry";

type LiveSession = {
  id: string;
  ends_at: string;
  started_at: string;
  subjects: { name: string; code: string }[] | { name: string; code: string } | null;
};

export default function StudentLiveSessionsScreen() {
  const { profile } = useAuth();
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [attendance, setAttendance] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    if (!profile) return;
    const [sessionResult, attendanceResult] = await Promise.all([
      supabase.from("sessions").select("id, ends_at, started_at, subjects(name, code)").eq("status", "live").order("started_at", { ascending: false }),
      supabase.from("attendance").select("session_id, status").eq("student_id", profile.id),
    ]);
    if (sessionResult.error || attendanceResult.error) {
      setError(sessionResult.error?.message ?? attendanceResult.error?.message ?? "Could not load live sessions.");
    } else {
      setSessions((sessionResult.data ?? []).filter((session) => new Date(session.ends_at) > new Date()));
      setAttendance(Object.fromEntries((attendanceResult.data ?? []).map((record) => [record.session_id, record.status])));
      setError(null);
    }
    setLoading(false);
  }, [profile]);

  useEffect(() => { void loadData(); }, [loadData]);
  useEffect(() => {
    const channel = supabase.channel("mobile-student-live-sessions")
      .on("postgres_changes", { event: "*", schema: "public", table: "sessions" }, () => { void loadData(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance", filter: profile ? `student_id=eq.${profile.id}` : undefined }, () => { void loadData(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadData, profile]);
  useEffect(() => {
    const timer = setInterval(() => {
      const values: Record<string, string> = {};
      sessions.forEach((session) => {
        const milliseconds = Math.max(0, new Date(session.ends_at).getTime() - Date.now());
        values[session.id] = `${Math.floor(milliseconds / 60000)}:${String(Math.floor((milliseconds % 60000) / 1000)).padStart(2, "0")}`;
      });
      setRemaining(values);
    }, 1000);
    return () => clearInterval(timer);
  }, [sessions]);

  return (
    <MobilePage title="Live Sessions" subtitle="Enter the code shown by your CR to mark your attendance.">
      {error && <Text className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</Text>}
      {loading ? <ActivityIndicator size="large" color="#4F46E5" /> : sessions.length === 0 ? (
        <EmptyState title="No live sessions" message="Your CR has not started an attendance session yet." />
      ) : sessions.map((session) => {
        const subject = Array.isArray(session.subjects) ? session.subjects[0] : session.subjects;
        return <View key={session.id} className="overflow-hidden rounded-2xl border border-border bg-surface">
          <View className="flex-row items-center justify-between border-b border-border bg-surface-subtle/60 px-4 py-3">
            <View className="flex-row items-center gap-2">
              <View className="h-2 w-2 rounded-full bg-success" />
              <Text className="text-xs font-bold text-success">LIVE NOW</Text>
              <Text className="text-xs text-text-muted">{subject?.code}</Text>
            </View>
            <Text className="font-mono text-xs font-semibold text-warning">{remaining[session.id] ?? "..."} left</Text>
          </View>
          <View className="gap-3 p-4">
            <View>
              <Text className="text-lg font-semibold text-text">{subject?.name ?? "Class session"}</Text>
              <Text className="mt-1 text-sm text-text-muted">Attendance closes when the session timer expires.</Text>
            </View>
            {attendance[session.id] ? (
              <View className="flex-row items-center gap-2 rounded-xl bg-success-soft p-3">
                <MaterialIcons name={attendance[session.id] === "absent" ? "info-outline" : "check-circle"} size={20} color={attendance[session.id] === "absent" ? "#DC2626" : "#16A34A"} />
                <Text className={attendance[session.id] === "absent" ? "text-sm font-medium text-danger" : "text-sm font-medium text-success"}>
                  {attendance[session.id] === "absent" ? "Marked absent by your CR" : `Attendance recorded · ${attendance[session.id]}`}
                </Text>
              </View>
            ) : (
              <PasskeyEntry
                sessionId={session.id}
                onSuccess={() => setAttendance((current) => ({ ...current, [session.id]: "present" }))}
              />
            )}
          </View>
        </View>;
      })}
    </MobilePage>
  );
}

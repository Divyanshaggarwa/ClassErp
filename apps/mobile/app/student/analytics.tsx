import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";

type SubjectStat = { id: string; name: string; code: string; total: number; present: number; percent: number };

export default function StudentAnalyticsScreen() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<SubjectStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    void (async () => {
      const [subjectResult, sessionResult, attendanceResult] = await Promise.all([
        supabase.from("subjects").select("id, name, code").order("code"),
        supabase.from("sessions").select("id, subject_id").eq("status", "ended"),
        supabase.from("attendance").select("session_id, status").eq("student_id", profile.id),
      ]);
      const failure = subjectResult.error ?? sessionResult.error ?? attendanceResult.error;
      if (failure) {
        setError(failure.message);
        setLoading(false);
        return;
      }
      const attendanceBySession = new Map((attendanceResult.data ?? []).map((record) => [record.session_id, record.status]));
      setStats((subjectResult.data ?? []).map((subject) => {
        const subjectSessions = (sessionResult.data ?? []).filter((session) => session.subject_id === subject.id);
        const present = subjectSessions.filter((session) => {
          const status = attendanceBySession.get(session.id);
          return status === "present" || status === "late";
        }).length;
        return { ...subject, total: subjectSessions.length, present, percent: subjectSessions.length ? Math.round((present / subjectSessions.length) * 100) : 0 };
      }));
      setLoading(false);
    })();
  }, [profile]);

  return (
    <MobilePage title="My Analytics" subtitle="Your attendance record, broken down by subject.">
      {error && <Text className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</Text>}
      {loading ? <ActivityIndicator size="large" color="#4F46E5" /> : stats.length === 0 ? (
        <EmptyState title="No attendance data" message="Subject statistics will appear once classes have ended." />
      ) : stats.map((subject) => {
        const safe = subject.percent >= 75;
        return (
          <View key={subject.id} className="gap-3 rounded-2xl border border-border bg-surface p-4">
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-base font-semibold text-text">{subject.name}</Text>
                <Text className="mt-1 font-mono text-xs text-text-muted">{subject.code}</Text>
              </View>
              <View className={`h-12 w-12 items-center justify-center rounded-full ${safe ? "bg-success-soft" : "bg-danger-soft"}`}>
                <Text className={`font-bold ${safe ? "text-success" : "text-danger"}`}>{subject.percent}%</Text>
              </View>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-sm text-text-muted">Attended <Text className="font-semibold text-text">{subject.present}/{subject.total}</Text></Text>
              <View className="flex-row items-center gap-1">
                <MaterialIcons name={safe ? "check-circle" : "warning"} size={16} color={safe ? "#16A34A" : "#DC2626"} />
                <Text className={`text-xs font-semibold ${safe ? "text-success" : "text-danger"}`}>{safe ? "On track" : "Below 75%"}</Text>
              </View>
            </View>
            <View className="h-2 overflow-hidden rounded-full bg-surface-subtle">
              <View className={`h-full rounded-full ${safe ? "bg-success" : "bg-danger"}`} style={{ width: `${subject.percent}%` }} />
            </View>
          </View>
        );
      })}
    </MobilePage>
  );
}

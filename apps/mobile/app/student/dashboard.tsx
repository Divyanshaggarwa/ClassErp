import { useEffect, useState, useCallback, useRef } from "react";
import { View, Text, Pressable, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { MaterialIcons } from "@expo/vector-icons";
import { PasskeyEntry } from "@/components/attendance/PasskeyEntry";

type Subject = { name: string; code: string };
type SessionRow = {
  id: string;
  status: string;
  started_at: string;
  ends_at: string;
  subjects: Subject | Subject[] | null;
};
type AttendanceRow = { session_id: string; status: string };

export default function StudentDashboard() {
  const { profile } = useAuth();
  const [allSessions, setAllSessions] = useState<SessionRow[]>([]);
  const [myAttendance, setMyAttendance] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionTimer, setSessionTimer] = useState<{ [key: string]: string }>({});
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchData = useCallback(async () => {
    if (!profile) return;
    setError(null);
    try {
      const [sessionsResult, attendanceResult] = await Promise.all([
        supabase.from("sessions").select("id, status, started_at, ends_at, subjects(name, code)").order("started_at", { ascending: false }),
        supabase.from("attendance").select("session_id, status").eq("student_id", profile.id),
      ]);
      if (sessionsResult.error) throw sessionsResult.error;
      if (attendanceResult.error) throw attendanceResult.error;
      setAllSessions((sessionsResult.data ?? []) as SessionRow[]);
      setMyAttendance((attendanceResult.data ?? []) as AttendanceRow[]);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Could not load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Realtime updates
  useEffect(() => {
    if (!profile) return;
    const scheduleRefresh = () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => { void fetchData(); }, 150);
    };
    const channel = supabase.channel(`student-dash-${profile.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance', filter: `student_id=eq.${profile.id}` }, scheduleRefresh)
      .subscribe();
    return () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      void supabase.removeChannel(channel);
    };
  }, [fetchData, profile]);

  // Timer
  useEffect(() => {
    const active = allSessions.filter(s => s.status === 'live' && new Date(s.ends_at) > new Date());
    if (active.length === 0) return;
    
    const updateTimers = () => {
      const newTimes: { [key: string]: string } = {};
      active.forEach(s => {
        const diff = new Date(s.ends_at).getTime() - new Date().getTime();
        if (diff <= 0) newTimes[s.id] = "00:00";
        else {
          const mins = Math.floor(diff / 60000);
          const secs = Math.floor((diff % 60000) / 1000);
          newTimes[s.id] = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
        }
      });
      setSessionTimer(newTimes);
    };
    updateTimers();
    const interval = setInterval(updateTimers, 1000);
    return () => clearInterval(interval);
  }, [allSessions]);

  if (loading || !profile) {
    return <View className="flex-1 bg-bg items-center justify-center"><ActivityIndicator size="large" color="#4F46E5" /></View>;
  }

  const activeSessions = allSessions.filter(s => s.status === 'live' && new Date(s.ends_at) > new Date());
  const endedSessions = allSessions.filter(s => s.status === 'ended');
  const history = endedSessions.map(session => {
    const att = myAttendance.find(a => a.session_id === session.id);
    return { ...session, status: att ? att.status : "absent" };
  });

  const totalSessions = history.length;
  const presentSessions = history.filter(h => h.status === "present").length;
  const percent = totalSessions > 0 ? Math.round((presentSessions / totalSessions) * 100) : 0;
  const isMarked = (sessionId: string) => myAttendance.some(a => a.session_id === sessionId);
  const subjectFor = (session: SessionRow) => Array.isArray(session.subjects) ? session.subjects[0] : session.subjects;

  return (
    <SafeAreaView edges={["bottom"]} className="flex-1 bg-bg">
      <ScrollView className="flex-1 p-4" contentContainerStyle={{ gap: 24, paddingBottom: 40 }}>
        
        {/* Header */}
        <View>
          <Text className="text-[26px] font-semibold text-text tracking-tight">Welcome, {profile.name?.split(' ')[0]}</Text>
          <Text className="text-sm text-text-muted mt-1">Mark your attendance and view your history.</Text>
        </View>

        {error && (
          <View className="rounded-xl border border-danger/20 bg-danger-soft p-3">
            <Text className="text-sm text-danger">{error}</Text>
          </View>
        )}

        {/* Active Session */}
        {activeSessions.length === 0 && (
          <View className="flex-row items-start gap-3 rounded-2xl border border-border bg-surface p-5">
            <MaterialIcons name="event-available" size={23} color="#64748B" />
            <Text className="flex-1 text-sm leading-5 text-text-muted">No active session. You'll see it here the moment your CR starts one.</Text>
          </View>
        )}
        {activeSessions.map((activeSession) => {
          const attendanceRecord = myAttendance.find((record) => record.session_id === activeSession.id);
          const marked = isMarked(activeSession.id);
          const subject = subjectFor(activeSession);
          return (
            <View key={activeSession.id} className="rounded-2xl border border-primary bg-surface p-5 shadow-sm">
              <View className="flex-col gap-4">
                <View className="flex-col gap-1.5">
                  <View className="flex-row items-center gap-2 flex-wrap">
                    <View className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-soft">
                      <View className="w-2 h-2 rounded-full bg-success" />
                      <Text className="text-success text-[11px] font-semibold">LIVE NOW</Text>
                    </View>
                    <Text className="text-sm text-text-muted">{subject?.code}</Text>
                    <View className="bg-warning-soft px-2 py-0.5 rounded-md">
                      <Text className="text-warning font-mono text-[11px]">{sessionTimer[activeSession.id] || "..."} left</Text>
                    </View>
                  </View>
                  <Text className="text-[22px] font-semibold text-text">{subject?.name ?? "Class session"}</Text>
                </View>

                <View className="bg-surface-subtle p-3 rounded-xl border border-border">
                  {marked ? (
                    <View className="flex-row items-center justify-center gap-2 py-2 bg-success-soft rounded-lg">
                      <MaterialIcons name={attendanceRecord?.status === "absent" ? "info-outline" : "check-circle"} size={20} color={attendanceRecord?.status === "absent" ? "#DC2626" : "#16A34A"} />
                      <Text className={attendanceRecord?.status === "absent" ? "text-danger text-sm font-medium" : "text-success text-sm font-medium"}>
                        {attendanceRecord?.status === "absent" ? "Marked absent by your CR" : "Attendance Recorded"}
                      </Text>
                    </View>
                  ) : (
                    <PasskeyEntry
                      sessionId={activeSession.id}
                      onSuccess={() => setMyAttendance(current => [
                        ...current.filter(record => record.session_id !== activeSession.id),
                        { session_id: activeSession.id, status: "present" },
                      ])}
                    />
                  )}
                </View>
              </View>
            </View>
          );
        })}

        {/* KPI Cards */}
        <View className="flex-col gap-4">
          <View className="bg-surface rounded-xl border border-border shadow-sm p-5 flex-row items-center justify-between">
            <View>
              <Text className="text-[11px] uppercase tracking-wider font-semibold text-text-muted mb-1.5">Overall Attendance</Text>
              <Text className={`text-[32px] font-semibold leading-none ${percent >= 75 ? 'text-success' : 'text-danger'}`}>{percent}%</Text>
              <Text className="text-sm text-text-muted mt-1.5">Target: 75%</Text>
            </View>
            <View className={`w-12 h-12 rounded-full items-center justify-center ${percent >= 75 ? 'bg-success-soft' : 'bg-danger-soft'}`}>
              <MaterialIcons name="percent" size={24} color={percent >= 75 ? "#16A34A" : "#DC2626"} />
            </View>
          </View>

          <View className="bg-surface rounded-xl border border-border shadow-sm p-5 flex-row items-center justify-between">
            <View>
              <Text className="text-[11px] uppercase tracking-wider font-semibold text-text-muted mb-1.5">Total Attended</Text>
              <View className="flex-row items-baseline gap-1">
                <Text className="text-[32px] font-semibold leading-none text-text">{presentSessions}</Text>
                <Text className="text-[16px] text-text-muted">/ {totalSessions}</Text>
              </View>
              <Text className="text-sm text-text-muted mt-1.5">Sessions marked</Text>
            </View>
            <View className="w-12 h-12 rounded-full bg-blue-500/10 items-center justify-center">
              <MaterialIcons name="history-edu" size={24} color="#3B82F6" />
            </View>
          </View>
        </View>

        {/* Session History */}
        <View className="flex-col gap-4">
          <Text className="text-[20px] font-semibold text-text">Session History</Text>
          
          <View className="gap-3">
            {history.length === 0 ? (
              <View className="p-10 rounded-2xl border border-border border-dashed bg-surface items-center justify-center">
                <MaterialIcons name="receipt-long" size={32} color="#9AA6D1" />
                <Text className="text-base text-text-muted mt-3">No records found.</Text>
              </View>
            ) : (
              history.map((record) => {
                const date = new Date(record.started_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                return (
                  <View key={record.id} className="flex-col gap-4 p-4 rounded-xl bg-surface border border-border shadow-sm">
                    <View className="flex-row items-center gap-4">
                      <View className={`w-10 h-10 rounded-lg items-center justify-center ${record.status === "present" ? "bg-success-soft" : "bg-danger-soft"}`}>
                        <MaterialIcons name={record.status === "present" ? "check-circle" : "cancel"} size={22} color={record.status === "present" ? "#16A34A" : "#DC2626"} />
                      </View>
                      <View className="flex-1">
                        <Text className="text-sm font-medium text-text">{subjectFor(record)?.name}</Text>
                        <View className="flex-row items-center gap-2 mt-0.5">
                          <Text className="text-xs text-text-muted">{date}</Text>
                          <View className="w-1 h-1 rounded-full bg-border" />
                          <Text className="text-xs font-mono text-text-muted">{subjectFor(record)?.code}</Text>
                        </View>
                      </View>
                      
                      {record.status === "present" ? (
                        <View className="px-2 py-0.5 rounded-md bg-success-soft flex-row items-center gap-1">
                          <View className="w-1.5 h-1.5 rounded-full bg-success" />
                          <Text className="text-success text-[11px] font-semibold uppercase">Present</Text>
                        </View>
                      ) : (
                        <View className="px-2 py-0.5 rounded-md bg-danger-soft flex-row items-center gap-1">
                          <View className="w-1.5 h-1.5 rounded-full bg-danger" />
                          <Text className="text-danger text-[11px] font-semibold uppercase">Absent</Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
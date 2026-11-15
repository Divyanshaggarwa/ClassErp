import { useEffect, useState, useCallback, useRef } from "react";
import { View, Text, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

export default function CRDashboard() {
  const { profile } = useAuth();
  const router = useRouter();
  
  const [metrics, setMetrics] = useState({ totalStudents: 0, sessionsThisWeek: 0, classAvg: 0, pendingProfiles: 0 });
  const [liveSessions, setLiveSessions] = useState<any[]>([]);
  const [recentSessions, setRecentSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchDashboardData = useCallback(async () => {
    try {
      setError(null);
      const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const [
        studentsResult,
        pendingProfilesResult,
        sessionsThisWeekResult,
        attendanceResult,
        completedSessionsResult,
        liveResult,
        recentResult,
      ] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }),
        supabase.from("students").select("id", { count: "exact", head: true }).eq("profile_completed", false),
        supabase.from("sessions").select("id", { count: "exact", head: true }).gte("started_at", oneWeekAgo),
        supabase.from("attendance").select("id, sessions!inner(status)", { count: "exact", head: true }).in("status", ["present", "late"]).eq("sessions.status", "ended"),
        supabase.from("sessions").select("id", { count: "exact", head: true }).eq("status", "ended"),
        supabase.from("sessions").select("id, status, started_at, ends_at, subjects(name, code)").eq("status", "live").order("started_at", { ascending: false }),
        supabase.from("sessions").select("id, status, started_at, ends_at, subjects(name, code)").order("started_at", { ascending: false }).limit(5),
      ]);
      if (studentsResult.error) throw studentsResult.error;
      if (pendingProfilesResult.error) throw pendingProfilesResult.error;
      if (sessionsThisWeekResult.error) throw sessionsThisWeekResult.error;
      if (attendanceResult.error) throw attendanceResult.error;
      if (completedSessionsResult.error) throw completedSessionsResult.error;
      if (liveResult.error) throw liveResult.error;
      if (recentResult.error) throw recentResult.error;

      const now = new Date();
      const liveSessions = liveResult.data ?? [];
      const expiredIds = liveSessions
        .filter((session) => new Date(session.ends_at) <= now)
        .map((session) => session.id);
      if (expiredIds.length > 0) {
        const results = await Promise.all(expiredIds.map((sessionId) =>
          supabase.rpc("end_session", { p_session_id: sessionId })
        ));
        const failed = results.find((result) => result.error);
        if (failed?.error) throw failed.error;
      }

      const totalStudents = studentsResult.count ?? 0;
      const completedSessions = completedSessionsResult.count ?? 0;
      const classAvg = totalStudents > 0 && completedSessions > 0
        ? ((attendanceResult.count ?? 0) / (totalStudents * completedSessions)) * 100
        : 0;
      const sessionRows = [...(liveResult.data ?? []), ...(recentResult.data ?? [])];
      const sessionIds = [...new Set(sessionRows.map((session) => session.id))];
      const secretsResult = sessionIds.length > 0
        ? await supabase.from("session_secrets").select("session_id, passkey").in("session_id", sessionIds)
        : { data: [], error: null };
      const secretsTableMissing = secretsResult.error?.code === "PGRST205" || secretsResult.error?.code === "42P01";
      if (secretsTableMissing) {
        setError("Database setup is incomplete: run the mobile SQL setup in Supabase before using live-session passkeys.");
      } else if (secretsResult.error) {
        throw secretsResult.error;
      }
      const passkeys = new Map((secretsResult.data ?? []).map((secret) => [secret.session_id, secret.passkey]));

      setMetrics({
        totalStudents,
        sessionsThisWeek: sessionsThisWeekResult.count ?? 0,
        classAvg,
        pendingProfiles: pendingProfilesResult.count ?? 0,
      });
      const withPasskey = (session: (typeof sessionRows)[number]) => ({
        ...session,
        passkey: passkeys.get(session.id) ?? "",
        status: expiredIds.includes(session.id) ? "ended" : session.status,
      });
      setLiveSessions(liveSessions.filter((session) => !expiredIds.includes(session.id)).map(withPasskey));
      setRecentSessions((recentResult.data ?? []).map(withPasskey));
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Could not load dashboard data.");
    } finally {
      setLoading(false); 
    }
  }, []);

  useEffect(() => { fetchDashboardData(); }, [fetchDashboardData]);

  useEffect(() => {
    const scheduleRefresh = () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => { void fetchDashboardData(); }, 150);
    };
    const channel = supabase.channel(`cr-dashboard-${Math.random()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, scheduleRefresh)
      .subscribe();
    return () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      void supabase.removeChannel(channel);
    };
  }, [fetchDashboardData]);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    if (d.toDateString() === new Date().toDateString()) return `Today, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  if (loading || !profile) return <View className="flex-1 bg-bg items-center justify-center"><ActivityIndicator size="large" color="#4F46E5" /></View>;

  return (
    <SafeAreaView edges={["bottom"]} className="flex-1 bg-bg">
      <ScrollView className="flex-1 p-4" contentContainerStyle={{ gap: 24, paddingBottom: 40 }}>
        
        {/* Header */}
        <View>
          <Text className="text-[26px] font-semibold text-text tracking-tight">Welcome back, {profile.name.split(' ')[0]}</Text>
          <Text className="text-sm text-text-muted mt-1">Here is the current status of your cohort.</Text>
        </View>

        {error && (
          <View className="rounded-xl border border-danger/20 bg-danger-soft p-3">
            <Text className="text-sm text-danger">{error}</Text>
          </View>
        )}

        {/* Action Buttons */}
        <View className="flex-row gap-3">
          <Pressable onPress={() => router.push('/cr/history' as any)} className="flex-1 h-10 rounded-lg bg-surface border border-border items-center justify-center flex-row gap-2 shadow-sm">
            <MaterialIcons name="history" size={18} color="#475569" />
            <Text className="text-text text-sm font-medium">Logs</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/cr/start-session' as any)} className="flex-1 h-10 rounded-lg bg-primary items-center justify-center flex-row gap-2 shadow-sm">
            <MaterialIcons name="add" size={18} color="#FFFFFF" />
            <Text className="text-on-primary text-sm font-medium">Start Session</Text>
          </Pressable>
        </View>

        {/* Live Sessions */}
        {liveSessions.map((session) => (
          <View key={session.id} className="bg-surface border border-primary rounded-2xl p-5 shadow-sm">
            <View className="gap-3">
              <View className="flex-row items-center gap-2">
                <View className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-soft border border-success">
                  <View className="w-2 h-2 rounded-full bg-success" />
                  <Text className="text-success text-[11px] font-semibold">LIVE SESSION</Text>
                </View>
                <Text className="text-sm text-text-muted">{session.subjects?.code}</Text>
              </View>
              <Text className="text-[22px] font-semibold text-text">{session.subjects?.name}</Text>
            </View>

            <View className="mt-4 bg-surface-subtle p-3 rounded-xl border border-border flex-row items-center justify-between">
               <View className="px-2">
                  <Text className="font-mono text-[18px] font-bold text-primary" style={{ letterSpacing: 2 }}>{session.passkey || "Set up Supabase SQL"}</Text>
                  <Text className="text-[11px] text-text-muted mt-0.5">Active Passkey</Text>
               </View>
               <Pressable onPress={() => router.push(`/cr/live/${session.id}` as any)} className="h-10 px-4 rounded-lg bg-primary items-center justify-center">
                 <Text className="text-on-primary text-sm font-medium">Open Board</Text>
               </Pressable>
            </View>
          </View>
        ))}

        {/* KPI Cards */}
        <View className="flex-row flex-wrap justify-between gap-y-4">
          {[
            { label: "Sessions This Week", value: metrics.sessionsThisWeek.toString(), sub: "vs last week", icon: "calendar-month", color: "#6366F1" },
            { label: "Avg. Attendance", value: `${metrics.classAvg.toFixed(1)}%`, sub: "Target 75%", icon: "percent", color: "#10B981" },
            { label: "Enrolled Students", value: metrics.totalStudents.toString(), sub: "Active roster", icon: "group", color: "#3B82F6" },
            { label: "Pending Profiles", value: metrics.pendingProfiles.toString(), sub: "Needs attention", icon: "badge", color: "#F59E0B" },
          ].map((kpi, i) => (
            <View key={i} className="p-4 rounded-xl bg-surface border border-border shadow-sm justify-between gap-3" style={{ width: '48%' }}>
              <View className="flex-row items-center justify-between">
                <Text className="text-[10px] uppercase tracking-wider text-text-muted font-semibold flex-1">{kpi.label}</Text>
                <View style={{ backgroundColor: `${kpi.color}20` }} className="w-8 h-8 rounded-lg items-center justify-center ml-2">
                  <MaterialIcons name={kpi.icon as any} size={18} color={kpi.color} />
                </View>
              </View>
              <View>
                <Text className="text-[28px] font-semibold text-text leading-none">{kpi.value}</Text>
                <Text className="text-xs text-text-muted mt-1">{kpi.sub}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Recent Sessions */}
        <View className="flex-col gap-4">
          <Text className="text-[20px] font-semibold text-text">Recent Sessions</Text>
          <View className="gap-3">
            {recentSessions.length === 0 ? (
              <View className="p-10 rounded-2xl border border-border border-dashed bg-surface items-center justify-center">
                <MaterialIcons name="video-camera-front" size={32} color="#9AA6D1" />
                <Text className="text-base text-text-muted mt-3 text-center">No sessions recorded yet. Start one to see it here.</Text>
              </View>
            ) : (
              recentSessions.map((session, i) => {
                const isLive = session.status === 'live';
                return (
                  <View key={i} className="flex-col gap-3 p-4 rounded-xl bg-surface border border-border shadow-sm">
                    <View className="flex-row items-center gap-4">
                      <View className={`w-10 h-10 rounded-lg items-center justify-center ${isLive ? 'bg-success-soft' : 'bg-surface-subtle'}`}>
                        <MaterialIcons name={isLive ? 'sensors' : 'history-edu'} size={22} color={isLive ? "#16A34A" : "#475569"} />
                      </View>
                      <View className="flex-1">
                        <Text className="text-base font-medium text-primary">{session.subjects?.name}</Text>
                        <View className="flex-row items-center gap-2 mt-0.5">
                          <Text className="text-sm text-text-muted">{formatDate(session.started_at)}</Text>
                          <View className="w-1 h-1 rounded-full bg-border" />
                          <Text className="text-sm font-mono text-text-muted">{session.subjects?.code}</Text>
                        </View>
                      </View>
                    </View>
                    
                    <View className="flex-row items-center justify-between mt-2 pt-3 border-t border-border">
                      {isLive ? (
                        <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-success-soft border border-success">
                          <View className="w-1.5 h-1.5 rounded-full bg-success" />
                          <Text className="text-success text-xs font-medium">Live</Text>
                        </View>
                      ) : (
                        <View className="px-3 py-1 rounded-full bg-surface-subtle border border-border">
                          <Text className="text-text-muted text-xs font-medium">Ended</Text>
                        </View>
                      )}
                      <Pressable onPress={() => router.push(isLive ? `/cr/live/${session.id}` as any : `/cr/history` as any)} className={`h-8 px-4 rounded-lg items-center justify-center ${isLive ? 'bg-primary' : 'bg-surface border border-border'}`}>
                        <Text className={`text-xs font-medium ${isLive ? 'text-on-primary' : 'text-text'}`}>
                          {isLive ? 'Live Board' : 'View History'}
                        </Text>
                      </Pressable>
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
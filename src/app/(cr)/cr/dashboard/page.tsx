"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Student } from "@/types/db";

export default function CRDashboard() {
  const router = useRouter();
  const [me, setMe] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [metrics, setMetrics] = useState({ totalStudents: 0, sessionsThisWeek: 0, classAvg: 0, pendingProfiles: 0 });
  const [liveSessions, setLiveSessions] = useState<any[]>([]);
  const [recentSessions, setRecentSessions] = useState<any[]>([]);

  const fetchDashboardData = useCallback(async () => {
    try {
      setDataError(null);
      const { data: { user } } = await supabaseBrowser.auth.getUser();
      if (!user) return;

      const { data: studentData } = await supabaseBrowser.from("students").select("*").eq("auth_user_id", user.id).single();
      setMe(studentData);

      const { count: totalStudents } = await supabaseBrowser.from("students").select("*", { count: 'exact', head: true });
      const { count: pendingProfiles } = await supabaseBrowser.from("students").select("*", { count: 'exact', head: true }).eq("profile_completed", false);
      const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { count: sessionsThisWeek } = await supabaseBrowser.from("sessions").select("id", { count: 'exact', head: true }).gte("started_at", oneWeekAgo);

      const { data: stats } = await supabaseBrowser.from("student_attendance_stats").select("*");
      let totalPct = 0, validStudents = 0;
      if (stats) {
        stats.forEach(s => { if (s.total_sessions > 0) { totalPct += s.attendance_percentage; validStudents++; } });
      }

      const { data: liveData, error: liveError } = await supabaseBrowser.from("sessions").select("id, status, started_at, ends_at, subjects(name, code)").eq("status", "live").order("started_at", { ascending: false });
      if (liveError) throw liveError;
      
      // AUTO-CLEANUP: End expired sessions in the background
      const validLive = [];
      for (const session of (liveData || [])) {
        if (new Date(session.ends_at) < new Date()) {
          const { error } = await supabaseBrowser.rpc("end_session", { p_session_id: session.id });
          if (error) throw error;
        } else {
          validLive.push(session);
        }
      }
      
      const { data: recent, error: recentError } = await supabaseBrowser.from("sessions").select("id, status, started_at, ends_at, subjects(name, code)").order("started_at", { ascending: false }).limit(5);
      if (recentError) throw recentError;
      const sessionRows = [...validLive, ...(recent || [])];
      const sessionIds = [...new Set(sessionRows.map((session) => session.id))];
      const { data: secrets, error: secretsError } = sessionIds.length > 0
        ? await supabaseBrowser.from("session_secrets").select("session_id, passkey").in("session_id", sessionIds)
        : { data: [], error: null };
      if (secretsError) throw secretsError;
      const passkeys = new Map((secrets || []).map((secret) => [secret.session_id, secret.passkey]));

      setMetrics({
        totalStudents: totalStudents || 0,
        sessionsThisWeek: sessionsThisWeek || 0,
        classAvg: validStudents > 0 ? (totalPct / validStudents) : 0,
        pendingProfiles: pendingProfiles || 0,
      });
      setLiveSessions(validLive.map((session) => ({ ...session, passkey: passkeys.get(session.id) ?? "" })));
      setRecentSessions((recent || []).map((session) => ({ ...session, passkey: passkeys.get(session.id) ?? "" })));
    } catch (err) {
      console.error(err);
      setDataError(err instanceof Error ? err.message : "Could not load dashboard data.");
    } finally {
      setLoading(false); 
    }
  }, []);

  useEffect(() => { fetchDashboardData(); }, [fetchDashboardData]);

  useEffect(() => {
    const channelId = `cr-dashboard-${Math.random().toString(36).substring(7)}`;
    const channel = supabaseBrowser.channel(channelId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, () => fetchDashboardData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, () => fetchDashboardData())
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, [fetchDashboardData]);

  if (loading || !me) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;

  const formatTime = (dateStr: string) => new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    if (d.toDateString() === new Date().toDateString()) return `Today, ${formatTime(dateStr)}`;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold text-text tracking-tight">Welcome back, {me.full_name.split(' ')[0]}</h1>
          <p className="text-base text-text-muted mt-1">Here is the current status of your cohort.</p>
        </div>
        {dataError && (
          <div role="alert" className="rounded-xl border border-danger bg-danger-soft p-3 text-sm text-danger">
            {dataError}
          </div>
        )}
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/cr/history")} className="h-10 px-4 rounded-lg bg-surface border border-border text-text text-sm font-medium flex items-center gap-2 hover:bg-surface-subtle transition-all shadow-sm">
            <span className="material-symbols-outlined text-[18px] text-text-muted">history</span> Logs
          </button>
          <button onClick={() => router.push("/cr/start-session")} className="h-10 px-4 rounded-lg bg-primary text-on-primary text-sm font-medium flex items-center gap-2 hover:bg-primary-container transition-all shadow-sm">
            <span className="material-symbols-outlined text-[18px]">add</span> Start Session
          </button>
        </div>
      </div>

      {/* Live Sessions (Highlighted) */}
      {liveSessions.map((session) => (
        <div key={session.id} className="bg-gradient-to-r from-indigo-500/10 via-primary/5 to-transparent border border-primary/20 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 relative z-10">
            <div className="flex flex-col gap-1.5 w-full md:w-auto">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-semibold shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> LIVE SESSION
                </span>
                <span className="text-sm text-text-muted">{session.subjects?.code}</span>
              </div>
              <h2 className="text-[22px] font-semibold text-text">{session.subjects?.name}</h2>
            </div>

            <div className="flex items-center gap-5 w-full md:w-auto bg-surface p-3 rounded-xl border border-primary/10 shadow-sm">
               <div className="flex flex-col px-2">
                  <span className="font-mono text-[18px] font-bold text-primary tracking-wider">{session.passkey}</span>
                  <span className="text-[11px] text-text-muted mt-0.5">Active Passkey</span>
               </div>
               <button onClick={() => router.push(`/cr/live/${session.id}`)} className="h-10 px-6 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-container transition-all">
                 Open Board
               </button>
            </div>
          </div>
        </div>
      ))}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Sessions This Week", value: metrics.sessionsThisWeek.toString(), sub: "vs last week", icon: "calendar_month", color: "text-indigo-500 bg-indigo-500/10" },
          { label: "Avg. Attendance", value: `${metrics.classAvg.toFixed(1)}%`, sub: "Target 75%", icon: "percent", color: "text-emerald-500 bg-emerald-500/10" },
          { label: "Enrolled Students", value: metrics.totalStudents.toString(), sub: "Active roster", icon: "group", color: "text-blue-500 bg-blue-500/10" },
          { label: "Pending Profiles", value: metrics.pendingProfiles.toString(), sub: "Needs attention", icon: "badge", color: "text-amber-500 bg-amber-500/10" },
        ].map((kpi, i) => (
          <div key={i} className="p-5 rounded-xl bg-surface border border-border shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-text-muted font-semibold">{kpi.label}</span>
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${kpi.color}`}>
                <span className="material-symbols-outlined text-[20px]">{kpi.icon}</span>
              </div>
            </div>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-[32px] font-semibold text-text leading-none">{kpi.value}</span>
              <span className="text-sm text-text-muted">{kpi.sub}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Sessions */}
      <div className="w-full flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[20px] font-semibold text-text">Recent Sessions</h2>
        </div>

        <div className="flex flex-col gap-3">
          {recentSessions.length === 0 ? (
            <div className="p-10 rounded-2xl border border-border border-dashed bg-surface flex flex-col items-center justify-center text-center">
              <span className="material-symbols-outlined text-[32px] text-text-muted mb-3 opacity-50">video_camera_front</span>
              <p className="text-base text-text-muted">No sessions recorded yet. Start one to see it here.</p>
            </div>
          ) : (
            recentSessions.map((session, i) => (
              <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-surface border border-border shadow-sm hover:border-primary/30 transition-colors group">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${session.status === 'live' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-surface-subtle text-text-muted'}`}>
                    <span className="material-symbols-outlined text-[22px]">{session.status === 'live' ? 'sensors' : 'history_edu'}</span>
                  </div>
                  <div>
                    <h3 className="text-base font-medium text-primary dark:text-primary-dark group-hover:underline cursor-pointer">{session.subjects?.name}</h3>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-sm text-text-muted">{formatDate(session.started_at)}</span>
                      <span className="w-1 h-1 rounded-full bg-border"></span>
                      <span className="text-sm font-mono text-text-muted">{session.subjects?.code}</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-4 self-end sm:self-auto">
                  {session.status === 'live' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Live
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-subtle text-text-muted text-xs font-medium border border-border/60">
                      Ended
                    </span>
                  )}
                  {session.status === 'live' ? (
                    <button onClick={() => router.push(`/cr/live/${session.id}`)} className="h-9 px-4 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-container transition-colors shadow-sm">Live Board</button>
                  ) : (
                    <button onClick={() => router.push(`/cr/history`)} className="h-9 px-4 rounded-lg text-text-muted hover:bg-surface-container text-sm font-medium transition-colors border border-border bg-surface shadow-sm">View History</button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Student } from "@/types/db";

// Generate a simple browser fingerprint to prevent sharing phones
const getDeviceFingerprint = () => {
  if (typeof window === "undefined") return "";
  const nav = window.navigator;
  const screen = window.screen;
  const str = `${nav.userAgent}|${nav.language}|${screen.colorDepth}|${screen.height}|${screen.width}|${new Date().getTimezoneOffset()}`;
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16);
};

export default function StudentDashboard() {
  const router = useRouter();
  const [me, setMe] = useState<Student | null>(null);
  const [allSessions, setAllSessions] = useState<any[]>([]);
  const [myAttendance, setMyAttendance] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Form State
  const [passkey, setPasskey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Timer State
  const [sessionTimer, setSessionTimer] = useState<{ [key: string]: string }>({});

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabaseBrowser.auth.getUser();
    if (!user) return;
    
    // 1. Fetch Student Profile
    const { data: student } = await supabaseBrowser.from("students").select("*").eq("auth_user_id", user.id).single();
    setMe(student);
    if (!student) return;

    // 2. Fetch ALL Sessions (Live and Ended)
    const { data: sData } = await supabaseBrowser
      .from("sessions")
      .select("*, subjects(name, code)")
      .order("started_at", { ascending: false });
    setAllSessions(sData || []);

    // 3. Fetch ALL of this student's attendance records
    const { data: aData } = await supabaseBrowser
      .from("attendance")
      .select("*")
      .eq("student_id", student.id);
    setMyAttendance(aData || []);

    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // REALTIME LISTENER: Updates UI instantly
  useEffect(() => {
    const channelId = `student-dash-${Math.random().toString(36).substring(7)}`;
    const channel = supabaseBrowser.channel(channelId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, () => {
        fetchData();
        router.refresh();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, () => {
        fetchData();
        router.refresh();
      })
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, [fetchData, router]);

  // Live Countdown Timers
  useEffect(() => {
    const active = allSessions.filter(s => s.status === 'live' && new Date(s.ends_at) > new Date());
    if (active.length === 0) return;
    
    const interval = setInterval(() => {
      const newSessionTimes: { [key: string]: string } = {};
      active.forEach(s => {
        const diff = new Date(s.ends_at).getTime() - new Date().getTime();
        if (diff <= 0) {
          newSessionTimes[s.id] = "00:00";
        } else {
          const mins = Math.floor(diff / 60000);
          const secs = Math.floor((diff % 60000) / 1000);
          newSessionTimes[s.id] = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
        }
      });
      setSessionTimer(newSessionTimes);
    }, 1000);
    return () => clearInterval(interval);
  }, [allSessions]);

  // Helper to send the API request
  const submitAttendance = async (lat: number | null, lng: number | null) => {
    try {
      const res = await fetch("/api/sessions/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          passkey,
          studentLat: lat,
          studentLng: lng,
          deviceFingerprint: getDeviceFingerprint()
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      
      setSuccess("Attendance marked successfully!");
      setPasskey("");
      fetchData(); 
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // MAIN JOIN HANDLER (Checks the Kill Switch)
  const handleJoin = (e: React.FormEvent, activeSession: any) => {
    e.preventDefault();
    setError(null); setSuccess(null); setSubmitting(true);

    // KILL SWITCH OFF: Skip GPS and submit directly (v1 behavior)
    if (!activeSession.require_gps) {
      submitAttendance(null, null);
      return;
    }

    // KILL SWITCH ON: Request GPS
    if (!navigator.geolocation) {
      submitAttendance(null, null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        submitAttendance(position.coords.latitude, position.coords.longitude);
      },
      (err) => {
        // GPS Failed (Weak signal or denied)
        const proceed = window.confirm("GPS signal is weak or disabled. Proceed without location verification? (Your CR may need to verify you).");
        if (proceed) {
          submitAttendance(null, null);
        } else {
          setError("Please move closer to a window or enable location to mark attendance.");
          setSubmitting(false);
        }
      },
      { enableHighAccuracy: true, timeout: 4000, maximumAge: 0 }
    );
  };

  if (loading || !me) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;

  // --- DATA PROCESSING ---
  const activeSessions = allSessions.filter(s => s.status === 'live' && new Date(s.ends_at) > new Date());
  const endedSessions = allSessions.filter(s => s.status === 'ended');
  
  // Merge ended sessions with attendance to show History
  const history = endedSessions.map(session => {
    const att = myAttendance.find(a => a.session_id === session.id);
    return { ...session, status: att ? att.status : "absent" };
  });

  const totalSessions = history.length;
  const presentSessions = history.filter(h => h.status === "present").length;
  const percent = totalSessions > 0 ? Math.round((presentSessions / totalSessions) * 100) : 0;

  const isMarked = (sessionId: string) => myAttendance.some(a => a.session_id === sessionId);

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-[28px] font-semibold text-text tracking-tight">Welcome, {me.full_name.split(' ')[0]}</h1>
        <p className="text-base text-text-muted mt-1">Mark your attendance and view your history.</p>
      </div>

      {/* Live Sessions */}
      {activeSessions.map((activeSession) => {
        const marked = isMarked(activeSession.id);
        return (
          <div key={activeSession.id} className="bg-gradient-to-r from-indigo-500/10 via-primary/5 to-transparent border border-primary/20 rounded-2xl p-5 shadow-sm relative overflow-hidden">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 relative z-10">
              <div className="flex flex-col gap-1.5 w-full md:w-auto">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-semibold shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> LIVE NOW
                  </span>
                  <span className="text-sm text-text-muted">{activeSession.subjects?.code}</span>
                  <span className="text-xs font-mono text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md">
                    {sessionTimer[activeSession.id] || "..."} left
                  </span>
                </div>
                <h2 className="text-[22px] font-semibold text-text">{activeSession.subjects?.name}</h2>
              </div>

              <div className="w-full md:w-auto bg-surface p-3 rounded-xl border border-primary/10 shadow-sm">
                {marked ? (
                  // IF MARKED, SHOW THIS (Input box disappears)
                  <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium px-6 py-2 bg-emerald-500/5 rounded-lg">
                    <span className="material-symbols-outlined text-[20px]">check_circle</span> Attendance Recorded
                  </div>
                ) : (
                  // IF NOT MARKED, SHOW INPUT BOX
                  <form onSubmit={(e) => handleJoin(e, activeSession)} className="flex flex-col sm:flex-row items-center gap-2">
                    <input 
                      value={passkey} 
                      onChange={e => setPasskey(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="0 0 0 0 0 0"
                      className="w-full sm:w-[180px] h-10 text-center font-mono text-[18px] tracking-[0.2em] rounded-lg bg-surface-subtle border border-border focus:outline-none focus:border-primary text-text font-semibold"
                      maxLength={6}
                      required
                    />
                    <button type="submit" disabled={submitting || passkey.length < 6} className="w-full sm:w-auto h-10 px-6 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-container transition-all disabled:opacity-60">
                      {submitting ? "..." : "Submit"}
                    </button>
                  </form>
                )}
                {error && <div className="text-danger text-xs mt-2 text-center font-medium">{error}</div>}
                {success && <div className="text-emerald-500 text-xs mt-2 text-center font-medium">{success}</div>}
              </div>
            </div>
          </div>
        );
      })}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-surface rounded-xl border border-border shadow-sm p-5 flex items-center justify-between">
          <div>
            <span className="text-xs uppercase tracking-wider font-semibold text-text-muted mb-1.5 block">Overall Attendance</span>
            <span className={`text-[32px] font-semibold leading-none ${percent >= 75 ? 'text-emerald-500' : 'text-danger'}`}>{percent}%</span>
            <span className="text-sm text-text-muted mt-1.5 block">Target: 75%</span>
          </div>
          <div className={`w-12 h-12 rounded-full flex items-center justify-center ${percent >= 75 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-danger/10 text-danger'}`}>
            <span className="material-symbols-outlined text-[24px]">percent</span>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border shadow-sm p-5 flex items-center justify-between">
          <div>
            <span className="text-xs uppercase tracking-wider font-semibold text-text-muted mb-1.5 block">Total Attended</span>
            <span className="text-[32px] font-semibold leading-none text-text">{presentSessions} <span className="text-[16px] text-text-muted">/ {totalSessions}</span></span>
            <span className="text-sm text-text-muted mt-1.5 block">Sessions marked</span>
          </div>
          <div className="w-12 h-12 rounded-full bg-blue-500/10 text-blue-500 flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]">history_edu</span>
          </div>
        </div>
      </div>

      {/* Session History */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[20px] font-semibold text-text">Session History</h2>
        </div>

        <div className="flex flex-col gap-3">
          {history.length === 0 ? (
            <div className="p-10 rounded-2xl border border-border border-dashed bg-surface flex flex-col items-center justify-center text-center">
              <span className="material-symbols-outlined text-[32px] text-text-muted mb-3 opacity-50">receipt_long</span>
              <p className="text-base text-text-muted">No records found.</p>
            </div>
          ) : (
            history.map((record) => {
              const date = new Date(record.started_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
              return (
                <div key={record.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-surface border border-border shadow-sm hover:border-primary/20 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                      record.status === "present" ? "bg-emerald-500/10 text-emerald-500" : "bg-danger/10 text-danger"
                    }`}>
                      <span className="material-symbols-outlined text-[22px]">
                        {record.status === "present" ? "check_circle" : "cancel"}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-medium text-text">{record.subjects?.name}</h3>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-text-muted">{date}</span>
                        <span className="w-1 h-1 rounded-full bg-border"></span>
                        <span className="text-xs font-mono text-text-muted">{record.subjects?.code}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="self-end sm:self-auto">
                    {record.status === "present" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 text-[11px] font-semibold tracking-wide uppercase">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Present
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-danger/10 text-danger text-[11px] font-semibold tracking-wide uppercase">
                        <span className="w-1.5 h-1.5 rounded-full bg-danger"></span> Absent
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
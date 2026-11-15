"use client";
import { useEffect, useState, useCallback } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function StudentLivePage() {
  const [me, setMe] = useState<any>(null);
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [passkey, setPasskey] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Timer State
  const [timeLeft, setTimeLeft] = useState<{ [key: string]: string }>({});

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabaseBrowser.auth.getUser();
    if (!user) return;

    // 1. Get Student Profile
    const { data: student } = await supabaseBrowser.from("students").select("*").eq("auth_user_id", user.id).single();
    setMe(student);

    // 2. Fetch Active Sessions
    const { data: liveData } = await supabaseBrowser
      .from("sessions")
      .select("id, subject_id, status, started_at, ends_at, subjects(name, code)")
      .eq("status", "live")
      .order("started_at", { ascending: false });

    // Filter out sessions that have technically expired
    const validSessions = (liveData || []).filter(s => new Date(s.ends_at) > new Date());
    setActiveSessions(validSessions);

    // 3. Fetch Student's Attendance History (to check if already marked)
    const { data: attData } = await supabaseBrowser
      .from("attendance")
      .select("*")
      .eq("student_id", student?.id);
    
    setHistory(attData || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Realtime listener: update if a session starts/ends
  useEffect(() => {
    const channel = supabaseBrowser.channel('student-live-page')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, () => fetchData())
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, [fetchData]);

  // Live Countdown Timer
  useEffect(() => {
    if (activeSessions.length === 0) return;
    const interval = setInterval(() => {
      const newTimes: { [key: string]: string } = {};
      activeSessions.forEach(s => {
        const diff = new Date(s.ends_at).getTime() - new Date().getTime();
        if (diff <= 0) {
          newTimes[s.id] = "00:00";
        } else {
          const mins = Math.floor(diff / 60000);
          const secs = Math.floor((diff % 60000) / 1000);
          newTimes[s.id] = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
        }
      });
      setTimeLeft(newTimes);
    }, 1000);
    return () => clearInterval(interval);
  }, [activeSessions]);

  const handleJoin = async (e: React.FormEvent, sessionId: string) => {
    e.preventDefault();
    setError(null); setSuccess(null);
    setSubmittingId(sessionId);

    try {
      const res = await fetch("/api/sessions/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passkey }),
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);
      
      setSuccess("Attendance marked successfully!");
      setPasskey("");
      fetchData(); // Refresh history to show "Recorded" state
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto animate-in fade-in duration-500">
      <div>
        <h1 className="text-[28px] font-semibold text-text tracking-tight">Live Sessions</h1>
        <p className="text-base text-text-muted mt-1">Mark your attendance for active classes.</p>
      </div>

      {activeSessions.length === 0 ? (
        <div className="p-16 rounded-2xl border border-border border-dashed bg-surface flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-full bg-surface-subtle flex items-center justify-center text-text-muted mb-4">
            <span className="material-symbols-outlined text-[32px]">sensors_off</span>
          </div>
          <h3 className="text-lg font-medium text-text mb-1">No Live Sessions</h3>
          <p className="text-sm text-text-muted mb-4 max-w-sm">Your CR hasn't started any attendance sessions yet. Check back later!</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {activeSessions.map((session) => {
            const alreadyMarked = history.find(h => h.session_id === session.id);
            
            return (
              <div key={session.id} className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden">
                {/* Header Strip */}
                <div className="bg-surface-subtle/50 p-4 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> LIVE NOW
                    </span>
                    <span className="text-sm font-mono text-text-muted">{session.subjects?.code}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-amber-600 bg-amber-500/10 px-2.5 py-1 rounded-md">
                    <span className="material-symbols-outlined text-[16px]">timer</span>
                    <span className="font-mono text-xs font-bold">{timeLeft[session.id] || "..."} left</span>
                  </div>
                </div>

                {/* Body */}
                <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <h2 className="text-[22px] font-semibold text-text">{session.subjects?.name}</h2>
                    <p className="text-sm text-text-muted mt-1">Enter the 6-digit code displayed by your CR to verify your presence.</p>
                  </div>

                  {alreadyMarked ? (
                    <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 px-5 py-3 rounded-xl">
                      <span className="material-symbols-outlined text-[24px] text-emerald-500">check_circle</span>
                      <div>
                        <p className="text-sm font-semibold text-emerald-600">Attendance Recorded</p>
                        <p className="text-xs text-emerald-600/80 capitalize">Marked as {alreadyMarked.status}</p>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={(e) => handleJoin(e, session.id)} className="flex flex-col gap-2 w-full md:w-auto">
                      <div className="flex items-center gap-2">
                        <input 
                          value={passkey} 
                          onChange={e => setPasskey(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="0 0 0 0 0 0"
                          className="w-full md:w-[180px] h-12 text-center font-mono text-[18px] tracking-[0.2em] rounded-xl bg-surface-subtle border border-border focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 text-text font-semibold"
                          maxLength={6}
                          required
                        />
                        <button 
                          type="submit" 
                          disabled={submittingId === session.id || passkey.length < 6} 
                          className="h-12 px-6 rounded-xl bg-primary text-on-primary text-sm font-medium hover:bg-primary-container transition-all disabled:opacity-50 flex items-center gap-2 shrink-0"
                        >
                          {submittingId === session.id ? (
                            <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                          ) : (
                            "Submit"
                          )}
                        </button>
                      </div>
                      {error && <span className="text-danger text-xs font-medium px-1">{error}</span>}
                      {success && <span className="text-emerald-500 text-xs font-medium px-1">{success}</span>}
                    </form>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
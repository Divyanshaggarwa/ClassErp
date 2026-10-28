"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

type Student = { id: string; full_name: string; erp_id: string; class_roll: number; attendance: any[] | null; };

export default function LiveBoardPage() {
  const router = useRouter();
  const params = useParams();
  const sessionId = params.sessionId as string;

  const [session, setSession] = useState<any>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [me, setMe] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"present" | "absent">("present");
  const [search, setSearch] = useState("");
  const [timeLeft, setTimeLeft] = useState<string>("00:00");
  const [isProjectorOpen, setIsProjectorOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(`/api/sessions/${sessionId}`);
      const data = await res.json();
      if (res.ok) {
        setSession(data.session);
        setStudents(data.students || []);
      }
      const { data: { user } } = await supabaseBrowser.auth.getUser();
      if (user) {
        const { data: myData } = await supabaseBrowser.from("students").select("*").eq("auth_user_id", user.id).single();
        setMe(myData);
      }
    } catch (err) { console.error(err); } finally { setLoading(false); }
  }, [sessionId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    if (!session?.ends_at) return;
    const updateTimer = () => {
      const diff = new Date(session.ends_at).getTime() - new Date().getTime();
      if (diff <= 0) { setTimeLeft("00:00"); return; }
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setTimeLeft(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
    };
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [session?.ends_at]);

  useEffect(() => {
    if (!sessionId) return;
    const channelId = `live-board-${Math.random().toString(36).substring(7)}`;
    const channel = supabaseBrowser.channel(channelId)
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance", filter: `session_id=eq.${sessionId}` }, () => fetchData())
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, [sessionId, fetchData]);

  const toggleKillSwitch = async () => {
    if (!session) return;
    const newValue = !session.require_gps;
    
    // Optimistically update UI
    setSession({ ...session, require_gps: newValue });
    
    // Update DB
    await supabaseBrowser.from("sessions").update({ require_gps: newValue }).eq("id", sessionId);
  };
  
  const handleAction = async (action: string) => {
    if (action === "end" && !confirm("Are you sure you want to end this session?")) return;
    setActionLoading(true);
    await fetch(`/api/sessions/${sessionId}`, { method: "PATCH", body: JSON.stringify({ action, minutes: 5 }) });
    
    if (action === "end") {
      window.location.href = "/cr/dashboard";
    } else {
      await fetchData();
      setActionLoading(false);
    }
  };

  const handleOverride = async (studentId: string, currentStatus: string | undefined) => {
    const newStatus = currentStatus === "present" ? "absent" : "present";
    
    setStudents((prev) => prev.map(s => 
      s.id === studentId ? { ...s, attendance: [{ status: newStatus, marked_at: new Date().toISOString(), marked_by: "cr_override" }] } : s
    ));
    
    const res = await fetch(`/api/sessions/${sessionId}/override`, { 
      method: "POST", 
      body: JSON.stringify({ studentId, status: newStatus }) 
    });

    if (!res.ok) {
      alert("Failed to update attendance. Please try again.");
      fetchData();
    }
  };

  // NEW: Verify Function for GPS fallback students
  const handleVerify = async (studentId: string) => {
    setStudents((prev) => prev.map(s => 
      s.id === studentId ? { ...s, attendance: [{ status: "present", marked_at: new Date().toISOString(), marked_by: "cr_verified" }] } : s
    ));
    
    const res = await fetch(`/api/sessions/${sessionId}/override`, { 
      method: "POST", 
      body: JSON.stringify({ studentId, action: "verify" }) 
    });

    if (!res.ok) {
      alert("Failed to verify student.");
      fetchData();
    }
  };

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;
  if (!session) return null;

  const presentStudents = students.filter(s => s.attendance && s.attendance.length > 0 && s.attendance[0].status === "present");
  const absentStudents = students.filter(s => !s.attendance || s.attendance.length === 0 || s.attendance[0].status === "absent");
  
  const activeList = activeTab === "present" ? presentStudents : absentStudents;
  const filteredList = activeList.filter(s => s.full_name.toLowerCase().includes(search.toLowerCase()) || s.erp_id.includes(search));

  const total = students.length;
  const presentCount = presentStudents.length;
  const percent = total > 0 ? Math.round((presentCount / total) * 100) : 0;
  const isLive = session.status === "live";

  const myRecord = students.find(s => s.id === me?.id);
  const isMePresent = myRecord?.attendance && myRecord.attendance.length > 0 && myRecord.attendance[0].status === "present";

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500">
      
      {/* Header Panel */}
      <div className="bg-surface rounded-2xl border border-border shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-3 mb-1.5">
            {isLive ? (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold tracking-wide bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> LIVE
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold tracking-wide bg-warning-soft text-warning">
                <span className="material-symbols-outlined text-[14px]">edit_document</span> ENDED - EDITING ENABLED
              </span>
            )}
            <span className="text-sm font-mono text-text-muted">{session.subjects?.code}</span>
          </div>
          <h1 className="text-[24px] font-semibold text-text">{session.subjects?.name}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isLive ? (
            <>
              <div className="flex items-center gap-2 px-4 py-2 bg-surface-subtle rounded-lg border border-border/50">
                <span className="material-symbols-outlined text-primary text-[18px]">timer</span>
                <span className="font-mono text-sm font-semibold text-text">{timeLeft}</span>
              </div>
              <button onClick={() => handleAction("extend")} disabled={actionLoading} className="h-9 px-4 rounded-lg bg-surface border border-border text-text text-sm font-medium hover:bg-surface-subtle transition-colors">+5 min</button>
              <button 
                onClick={toggleKillSwitch} 
                className={`h-9 px-4 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 border ${
                  session.require_gps 
                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" 
                    : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {session.require_gps ? "shield" : "shield_with_heart"}
                </span> 
                {session.require_gps ? "Proxy Protection: ON" : "Proxy Protection: OFF (v1)"}
              </button>
              <button onClick={() => setIsProjectorOpen(true)} className="h-9 px-4 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-container transition-colors shadow-sm">Projector</button>
              <button onClick={() => handleAction("end")} disabled={actionLoading} className="h-9 px-4 rounded-lg bg-danger/10 text-danger text-sm font-medium hover:bg-danger hover:text-white transition-colors">End</button>
            </>
          ) : (
            <button onClick={() => handleAction("resume")} disabled={actionLoading} className="h-9 px-4 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-container transition-colors flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">play_circle</span> Resume Session
            </button>
          )}
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface rounded-xl border border-border shadow-sm p-5 flex items-center justify-between">
          <div>
            <span className="text-xs text-text-muted font-semibold mb-1 block uppercase tracking-wider">Active Passkey</span>
            <span className="font-mono text-[24px] tracking-[0.2em] font-bold text-primary">{session.passkey}</span>
          </div>
          <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">key</span>
          </div>
        </div>
        <div className="bg-surface rounded-xl border border-border shadow-sm p-5 flex items-center justify-between">
          <div className="flex gap-6 w-full">
            <div className="flex-1">
              <span className="text-xs text-text-muted font-semibold mb-1 block uppercase tracking-wider">Present</span>
              <span className="text-[24px] font-semibold text-emerald-500 leading-none">{presentCount}</span>
            </div>
            <div className="w-px h-10 bg-border/60"></div>
            <div className="flex-1">
              <span className="text-xs text-text-muted font-semibold mb-1 block uppercase tracking-wider">Absent</span>
              <span className="text-[24px] font-semibold text-danger leading-none">{total - presentCount}</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-full bg-surface-subtle text-text-muted flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">groups</span>
          </div>
        </div>
        <div className="bg-surface rounded-xl border border-border shadow-sm p-5 flex flex-col justify-center relative overflow-hidden">
          <div className="flex items-center justify-between mb-2 relative z-10">
            <span className="text-xs text-text-muted font-semibold uppercase tracking-wider">Attendance Rate</span>
            <span className="text-sm font-semibold text-text">{percent}%</span>
          </div>
          <div className="w-full bg-surface-subtle h-2 rounded-full overflow-hidden relative z-10">
            <div className="bg-blue-500 h-full rounded-full transition-all duration-500" style={{ width: `${percent}%` }}></div>
          </div>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-500/20 pointer-events-none">
            <span className="material-symbols-outlined text-[48px]">percent</span>
          </div>
        </div>
      </div>

      {/* Roster Area */}
      <div className="bg-surface rounded-2xl border border-border shadow-sm overflow-hidden flex flex-col">
        <div className="p-4 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface/50">
          <div className="flex p-1 bg-surface-subtle rounded-lg border border-border/50 w-fit">
            <button onClick={() => setActiveTab("present")} className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === "present" ? "bg-surface text-text shadow-sm" : "text-text-muted hover:text-text"}`}>Present ({presentCount})</button>
            <button onClick={() => setActiveTab("absent")} className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === "absent" ? "bg-surface text-text shadow-sm" : "text-text-muted hover:text-text"}`}>Absent ({total - presentCount})</button>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {isLive && !isMePresent && myRecord && (
              <button onClick={() => handleOverride(myRecord.id, undefined)} className="h-9 px-4 rounded-lg bg-emerald-500 text-white text-sm font-medium hover:bg-emerald-600 transition-colors flex items-center gap-1.5 shrink-0 shadow-sm">
                <span className="material-symbols-outlined text-[18px]">how_to_reg</span> Mark Me
              </button>
            )}
            <div className="relative w-full sm:w-64">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-muted text-[18px]">search</span>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..." className="w-full h-9 pl-9 pr-4 bg-surface-subtle rounded-lg border border-border/50 text-sm focus:outline-none focus:border-primary transition-colors" />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-subtle/50 text-xs uppercase text-text-muted tracking-wider border-b border-border/60">
                <th className="px-5 py-3 font-semibold">Roll</th>
                <th className="px-5 py-3 font-semibold">Student</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {filteredList.map((student) => {
                const att = student.attendance?.[0];
                const isPresent = att?.status === "present";
                const isUnverified = att?.marked_by === "self_no_gps";

                return (
                  <tr key={student.id} className="hover:bg-surface-subtle/30 transition-colors group">
                    <td className="px-5 py-3.5 font-mono text-sm text-text-muted">#{String(student.class_roll).padStart(2, '0')}</td>
                    <td className="px-5 py-3.5">
                      <div className="text-sm font-medium text-text">{student.full_name}</div>
                      <div className="text-xs font-mono text-text-muted mt-0.5">{student.erp_id}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      {isPresent ? (
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Present
                          </span>
                          
                          {isUnverified && (
                            <>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 text-[10px] font-bold uppercase ml-1">
                                <span className="material-symbols-outlined text-[12px]">warning</span> Unverified
                              </span>
                              <button 
                                onClick={() => handleVerify(student.id)} 
                                className="h-6 px-2 rounded bg-primary text-white text-[10px] font-bold hover:bg-primary-container transition-colors"
                              >
                                Verify
                              </button>
                            </>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-subtle text-text-muted text-xs border border-border/60">Absent</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button onClick={() => handleOverride(student.id, att?.status)} className={`h-8 px-3 rounded-md text-xs font-medium transition-colors border ${isPresent ? "text-text-muted border-transparent hover:bg-danger/10 hover:text-danger" : "text-primary border-border hover:bg-primary/5"}`}>
                        {isPresent ? "Mark Absent" : "Mark Present"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Projector Modal */}
      {isProjectorOpen && (
        <div className="fixed inset-0 z-50 bg-bg/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 animate-in fade-in duration-300">
          <button onClick={() => setIsProjectorOpen(false)} className="absolute top-8 right-8 w-12 h-12 rounded-full bg-surface border border-border flex items-center justify-center text-text-muted hover:bg-surface-subtle transition-colors">
            <span className="material-symbols-outlined text-[24px]">close</span>
          </button>
          <div className="flex flex-col items-center text-center gap-4 max-w-xl">
            <h2 className="text-[32px] font-semibold text-text">{session.subjects?.name}</h2>
            <div className="my-4 px-12 py-8 bg-surface rounded-3xl border border-primary/20 shadow-2xl">
              <span className="font-mono text-[64px] tracking-[0.15em] font-bold text-primary leading-none">{session.passkey}</span>
            </div>
            <div className="flex items-center gap-8 text-text-muted font-mono text-sm">
              <span>{timeLeft} remaining</span>
              <span>{presentCount} / {total} joined</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
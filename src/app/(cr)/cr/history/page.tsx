"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function CRHistoryPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [resumingId, setResumingId] = useState<string | null>(null);

  // PDF Modal State
  const [selectedSession, setSelectedSession] = useState<any>(null);
  const [selectedFields, setSelectedFields] = useState<string[]>(['roll', 'name', 'erp', 'status']);

  const availableFields = [
    { id: 'roll', label: 'Roll No' },
    { id: 'name', label: 'Student Name' },
    { id: 'erp', label: 'ERP ID' },
    { id: 'status', label: 'Attendance Status' },
    { id: 'email', label: 'Personal Email' },
    { id: 'mobile', label: 'Mobile Number' },
    { id: 'father', label: 'Father\'s Name' },
    { id: 'univ_roll', label: 'University Roll' },
  ];

  const fetchSessions = useCallback(async () => {
    const { data } = await supabaseBrowser
      .from("sessions")
      .select("id, subject_id, status, duration_minutes, extension_minutes, started_at, ends_at, ended_at, resumed_at, resume_count, total_students, created_at, subjects(name, code, faculty, faculty_whatsapp)")
      .order("started_at", { ascending: false });
    if (data) setSessions(data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchSessions(); }, [fetchSessions]);

  // REALTIME LISTENER FOR HISTORY
  useEffect(() => {
    const channel = supabaseBrowser.channel(`cr-history-live-${Math.random().toString(36).substring(7)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, () => fetchSessions())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, () => fetchSessions())
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, [fetchSessions]);

  const handleResume = async (sessionId: string) => {
    setResumingId(sessionId);
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resume" }),
      });
      if (res.ok) router.push(`/cr/live/${sessionId}`);
      else alert("Failed to resume session.");
    } catch (err) {
      console.error(err);
    } finally {
      setResumingId(null);
    }
  };

  const toggleField = (fieldId: string) => {
    setSelectedFields(prev => 
      prev.includes(fieldId) ? prev.filter(f => f !== fieldId) : [...prev, fieldId]
    );
  };

  // 1. DOWNLOAD ONLY
  const handleDownloadPdf = () => {
    if (!selectedSession || selectedFields.length === 0) return;
    window.open(`/api/pdf/${selectedSession.id}?fields=${selectedFields.join(',')}`, '_blank');
    setSelectedSession(null);
  };

    // 2. DOWNLOAD + OPEN WHATSAPP
  // 2. NATIVE SHARE (PDF + Text) - ONE CLICK
  const handleSendWhatsApp = async () => {
    if (!selectedSession || selectedFields.length === 0) return;

    try {
      // 1. Fetch the generated PDF from your API as a Blob
      const response = await fetch(`/api/pdf/${selectedSession.id}?fields=${selectedFields.join(',')}`);
      const blob = await response.blob();

      // 2. Create a File object
      const subjectName = selectedSession.subjects?.name || "Class";
      const fileName = `Attendance_${subjectName.replace(/\s+/g, '_')}.pdf`;
      const file = new File([blob], fileName, { type: 'application/pdf' });

      // 3. Prepare the text message
      const dateStr = new Date(selectedSession.started_at).toLocaleDateString();
      const facultyName = selectedSession.subjects?.faculty || "Sir/Ma'am";
      const textMessage = `Hello ${facultyName},\n\nPlease find attached the attendance report for ${subjectName} (${dateStr}).\n\nRegards,\nClass Representative`;

      // 4. Trigger the Native Share Menu
      if (navigator.share) {
        await navigator.share({
          title: `Attendance Report - ${subjectName}`,
          text: textMessage,
          files: [file],
        });
      } else {
        // Fallback for older browsers
        alert("Your browser does not support direct file sharing. The PDF will be downloaded. Please attach it manually in WhatsApp.");
        
        // Trigger download
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = fileName;
        link.click();
        
        // Open WhatsApp Web/App with text
        const phone = selectedSession.subjects?.faculty_whatsapp?.replace(/\D/g, '') || "";
        const waUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(textMessage)}` : `https://wa.me/?text=${encodeURIComponent(textMessage)}`;
        window.open(waUrl, '_blank');
      }
    } catch (error) {
      console.error("Error sharing:", error);
      alert("Failed to share the PDF. Please try downloading it manually.");
    } finally {
      setSelectedSession(null);
    }
  };

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-[28px] font-semibold text-text tracking-tight">Session History</h1>
        <p className="text-base text-text-muted mt-1">View, resume, or export past attendance reports.</p>
      </div>

      <div className="w-full rounded-xl bg-surface border border-border shadow-sm overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-subtle/50 text-xs uppercase text-text-muted tracking-wider border-b border-border/60">
                <th className="px-5 py-3 font-semibold">Date & Time</th>
                <th className="px-5 py-3 font-semibold">Subject</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-text-muted text-sm">No sessions recorded yet.</td>
                </tr>
              ) : (
                sessions.map((session) => (
                  <tr key={session.id} className="hover:bg-surface-subtle/30 transition-colors">
                    <td className="px-5 py-4 text-sm text-text-muted">
                      {new Date(session.started_at).toLocaleDateString([], { month: 'short', day: 'numeric' })} 
                      <span className="text-[11px] ml-1 opacity-70">
                        {new Date(session.started_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="text-sm font-medium text-primary dark:text-primary-dark">{session.subjects?.name}</div>
                      <div className="text-[11px] font-mono text-text-muted mt-0.5">{session.subjects?.code}</div>
                    </td>
                    <td className="px-5 py-4">
                      {session.status === 'live' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Live
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-subtle text-text-muted text-xs border border-border/60">
                          Ended
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right flex items-center justify-end gap-2">
                      {session.status === 'live' ? (
                        <button onClick={() => router.push(`/cr/live/${session.id}`)} className="h-8 px-3.5 rounded-md bg-primary text-on-primary text-xs font-medium hover:bg-primary-container transition-colors">Go to Board</button>
                      ) : (
                        <>
                          <button onClick={() => router.push(`/cr/live/${session.id}`)} className="h-8 px-3.5 rounded-md bg-surface-subtle text-text-muted text-xs font-medium hover:bg-surface-container transition-colors border border-border flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[14px]">edit</span> Edit Roster
                          </button>
                          <button 
                            onClick={() => handleResume(session.id)} 
                            disabled={resumingId === session.id}
                            className="h-8 px-3.5 rounded-md bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                          >
                            {resumingId === session.id ? (
                              <span className="material-symbols-outlined animate-spin text-[14px]">progress_activity</span>
                            ) : (
                              <span className="material-symbols-outlined text-[14px]">play_circle</span>
                            )}
                            Resume
                          </button>
                          <button 
                            onClick={() => setSelectedSession(session)} 
                            className="h-8 px-3.5 rounded-md text-text-muted hover:bg-surface-container text-xs font-medium transition-colors border border-border bg-surface shadow-sm flex items-center gap-1.5"
                          >
                            <span className="material-symbols-outlined text-[14px]">picture_as_pdf</span> Export
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PDF Customization Modal */}
      {selectedSession && (
        <div className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-border/60 flex items-center justify-between bg-surface/50">
              <div>
                <h3 className="text-[18px] font-semibold text-text">Customize Report</h3>
                <p className="text-xs text-text-muted mt-0.5">{selectedSession.subjects?.name}</p>
              </div>
              <button onClick={() => setSelectedSession(null)} className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:bg-surface-subtle transition-colors">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            
            <div className="p-5 flex flex-col gap-2 overflow-y-auto">
              {availableFields.map(field => (
                <label key={field.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-surface-subtle cursor-pointer transition-colors border border-transparent hover:border-border/50">
                  <input 
                    type="checkbox" 
                    checked={selectedFields.includes(field.id)}
                    onChange={() => toggleField(field.id)}
                    className="w-4 h-4 text-primary bg-surface border-border rounded focus:ring-primary focus:ring-2"
                  />
                  <span className="text-sm font-medium text-text">{field.label}</span>
                </label>
              ))}
            </div>

            <div className="p-5 border-t border-border/60 bg-surface-subtle/30 flex flex-col gap-2">
              <button 
                onClick={handleSendWhatsApp} 
                disabled={selectedFields.length === 0}
                className="w-full h-10 rounded-lg bg-[#25D366] text-white text-sm font-medium hover:bg-[#20b858] transition-colors shadow-sm disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[20px]">chat</span> Send to Faculty WhatsApp
              </button>
              
              <div className="flex justify-end gap-3 mt-1">
                <button onClick={() => setSelectedSession(null)} className="h-9 px-4 rounded-lg border border-border bg-surface text-text text-sm font-medium hover:bg-surface-subtle transition-colors">Cancel</button>
                <button 
                  onClick={handleDownloadPdf} 
                  disabled={selectedFields.length === 0}
                  className="h-9 px-5 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-container transition-colors shadow-sm disabled:opacity-50 flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">download</span> Download Only
                </button>
              </div>
              <p className="text-[10px] text-text-muted text-center mt-1">
                Note: WhatsApp will open with a pre-written message. You must attach the PDF that just downloaded.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
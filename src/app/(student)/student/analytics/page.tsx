"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function StudentAnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabaseBrowser.auth.getUser();
      if (!user) return;
      
      const { data: student } = await supabaseBrowser.from("students").select("id").eq("auth_user_id", user.id).single();
      if (!student) return;

      // Fetch subjects
      const { data: subjects } = await supabaseBrowser.from("subjects").select("*").order("code");
      
      // Fetch all ended sessions
      const { data: sessions } = await supabaseBrowser.from("sessions").select("id, subject_id").eq("status", "ended");
      
      // Fetch this student's attendance
      const { data: attendance } = await supabaseBrowser.from("attendance").select("session_id, status").eq("student_id", student.id);
      
      const attMap = new Map();
      (attendance || []).forEach(a => attMap.set(a.session_id, a.status));

      const stats = (subjects || []).map(sub => {
        const subSessions = (sessions || []).filter(s => s.subject_id === sub.id);
        const total = subSessions.length;
        let present = 0;
        
        subSessions.forEach(s => {
          const status = attMap.get(s.id);
          if (status === 'present' || status === 'late') present++;
        });

        const percent = total > 0 ? Math.round((present / total) * 100) : 0;
        return { ...sub, total, present, percent };
      });

      setAnalytics(stats);
      setLoading(false);
    })();
  }, []);

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-[28px] font-semibold text-text tracking-tight">My Analytics</h1>
        <p className="text-base text-text-muted mt-1">Subject-wise breakdown of your attendance.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {analytics.map(sub => (
          <div key={sub.id} className="bg-surface rounded-xl border border-border shadow-sm p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-text">{sub.name}</h3>
                <span className="text-xs font-mono text-text-muted">{sub.code}</span>
              </div>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm ${sub.percent >= 75 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-danger/10 text-danger'}`}>
                {sub.percent}%
              </div>
            </div>
            
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-text-muted">Attended: <span className="font-medium text-text">{sub.present}</span> / {sub.total}</span>
              <span className={`font-medium ${sub.percent >= 75 ? 'text-emerald-500' : 'text-danger'}`}>
                {sub.percent >= 75 ? 'Safe' : 'Shortage'}
              </span>
            </div>
            
            <div className="w-full bg-surface-subtle h-2 rounded-full overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-500 ${sub.percent >= 75 ? 'bg-emerald-500' : 'bg-danger'}`} style={{ width: `${sub.percent}%` }}></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
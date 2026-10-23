"use client";
import { useEffect, useState, useCallback } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type StudentData = {
  id: string; class_roll: number; full_name: string; erp_id: string;
  mobile: string | null; email: string | null; profile_completed: boolean;
};

export default function StudentsDirectoryPage() {
  const [students, setStudents] = useState<StudentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchStudents = useCallback(async () => {
    const { data } = await supabaseBrowser
      .from("students")
      .select("id, class_roll, full_name, erp_id, mobile, email, profile_completed")
      .order("class_roll");
    if (data) setStudents(data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchStudents(); }, [fetchStudents]);

  // REALTIME LISTENER FOR STUDENTS
  useEffect(() => {
    const channel = supabaseBrowser.channel(`cr-students-live-${Math.random().toString(36).substring(7)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => fetchStudents())
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, [fetchStudents]);

  const handleWhatsApp = (student: StudentData) => {
    const text = encodeURIComponent(`Hello ${student.full_name}, please complete your ClassERP profile. Use your ERP ID (${student.erp_id}) to log in at: ${window.location.origin}/login`);
    window.open(`https://wa.me/91${student.mobile}?text=${text}`, '_blank');
  };

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;

  const filteredStudents = students.filter(s => 
    s.full_name.toLowerCase().includes(search.toLowerCase()) || s.erp_id.includes(search)
  );

  const completedCount = students.filter(s => s.profile_completed).length;

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold text-text tracking-tight">Students Directory</h1>
          <p className="text-base text-text-muted mt-1">Manage and view all {students.length} enrolled students.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-lg bg-surface border border-border flex items-center gap-2">
             <span className="text-sm text-text-muted">Profiles Completed:</span>
             <span className="text-sm font-semibold text-text">{completedCount} / {students.length}</span>
          </div>
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden flex flex-col">
        <div className="p-4 border-b border-border/60 flex justify-between items-center bg-surface/50">
          <div className="relative w-full sm:w-72">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-muted text-[18px]">search</span>
            <input 
              value={search} 
              onChange={(e) => setSearch(e.target.value)} 
              placeholder="Search by name or ERP ID..." 
              className="w-full h-9 pl-9 pr-4 bg-surface-subtle rounded-lg border border-border/50 text-sm focus:outline-none focus:border-primary transition-colors" 
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-subtle/50 text-xs uppercase text-text-muted tracking-wider border-b border-border/60">
                <th className="px-5 py-3 font-semibold w-16">Roll</th>
                <th className="px-5 py-3 font-semibold">Student Name</th>
                <th className="px-5 py-3 font-semibold">Contact Info</th>
                <th className="px-5 py-3 font-semibold">Profile Status</th>
                <th className="px-5 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {filteredStudents.map((student) => (
                <tr key={student.id} className="hover:bg-surface-subtle/30 transition-colors">
                  <td className="px-5 py-3.5 font-mono text-sm text-text-muted">#{String(student.class_roll).padStart(2, '0')}</td>
                  <td className="px-5 py-3.5">
                    <div className="text-sm font-medium text-text">{student.full_name}</div>
                    <div className="text-xs font-mono text-text-muted mt-0.5">{student.erp_id}</div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="text-sm text-text">{student.mobile || "No mobile"}</div>
                    <div className="text-xs text-text-muted mt-0.5">{student.email || "No email"}</div>
                  </td>
                  <td className="px-5 py-3.5">
                    {student.profile_completed ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-medium">
                        <span className="material-symbols-outlined text-[14px]">check_circle</span> Complete
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 text-xs font-medium">
                        <span className="material-symbols-outlined text-[14px]">pending</span> Pending
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {!student.profile_completed && student.mobile && (
                      <button onClick={() => handleWhatsApp(student)} className="inline-flex h-8 px-3 items-center justify-center gap-1.5 rounded-md bg-[#25D366]/10 text-[#128C7E] hover:bg-[#25D366]/20 text-xs font-medium transition-colors">
                        <span className="material-symbols-outlined text-[16px]">chat</span> Remind
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
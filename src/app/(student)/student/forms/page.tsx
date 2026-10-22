"use client";
import { useEffect, useState, useCallback } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function StudentFormsPage() {
  const [forms, setForms] = useState<any[]>([]);
  const [responses, setResponses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeForm, setActiveForm] = useState<any>(null);
  const [formData, setFormData] = useState<any>({});
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabaseBrowser.auth.getUser();
    if (!user) return;
    
    const { data: student } = await supabaseBrowser.from("students").select("id").eq("auth_user_id", user.id).single();

    // Only fetch forms that are active OR ones the student hasn't submitted yet
    const { data: formsData } = await supabaseBrowser.from("forms").select("*").eq("is_active", true).order("created_at", { ascending: false });
    const { data: respData } = await supabaseBrowser.from("form_responses").select("form_id").eq("student_id", student?.id);
    
    setForms(formsData || []);
    setResponses(respData?.map(r => r.form_id) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // REAL-TIME: Listen for forms being closed/opened by CR
  useEffect(() => {
    const channel = supabaseBrowser.channel('student-forms-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'forms' }, () => fetchData())
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, [fetchData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { data: { user } } = await supabaseBrowser.auth.getUser();
    const { data: student } = await supabaseBrowser.from("students").select("id, custom_data").eq("auth_user_id", user?.id).single();

    const updatedCustomData = { ...(student?.custom_data || {}), ...formData };

    const { error: updateErr } = await supabaseBrowser.from("students").update({ custom_data: updatedCustomData }).eq("id", student?.id);
    if (updateErr) { alert(updateErr.message); setSubmitting(false); return; }

    const { error: respErr } = await supabaseBrowser.from("form_responses").insert({ form_id: activeForm.id, student_id: student?.id });
    if (respErr) { alert(respErr.message); setSubmitting(false); return; }

    alert("Data submitted successfully!");
    setActiveForm(null);
    setFormData({});
    fetchData();
    setSubmitting(false);
  };

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-[28px] font-semibold text-text tracking-tight">Data Collection</h1>
        <p className="text-base text-text-muted mt-1">Provide requested information to your CR.</p>
      </div>

      {forms.length === 0 && (
         <div className="py-20 flex flex-col items-center justify-center bg-surface border border-border border-dashed rounded-2xl">
           <span className="material-symbols-outlined text-[40px] text-text-muted opacity-40 mb-2">task</span>
           <p className="text-sm text-text-muted">No active data collection requests at the moment.</p>
         </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {forms.map(form => {
          const isSubmitted = responses.includes(form.id);
          return (
            <div key={form.id} className="bg-surface rounded-xl border border-border shadow-sm p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${isSubmitted ? 'bg-emerald-500/10 text-emerald-600' : 'bg-warning-soft text-warning'}`}>
                    {isSubmitted ? 'Submitted' : 'Action Required'}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-text mb-1">{form.title}</h3>
                <p className="text-sm text-text-muted line-clamp-2">{form.description || "Please fill the required details."}</p>
              </div>
              <button 
                disabled={isSubmitted}
                onClick={() => { setActiveForm(form); setFormData({}); }} 
                className={`mt-6 h-9 w-full rounded-lg text-sm font-medium transition-colors border ${
                  isSubmitted ? 'bg-surface-subtle text-text-muted border-border cursor-not-allowed' : 'bg-primary text-on-primary border-primary hover:bg-primary-container'
                }`}
              >
                {isSubmitted ? 'Already Submitted' : 'Fill Form'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Fill Form Modal */}
      {activeForm && (
        <div className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-5 border-b border-border flex items-center justify-between">
              <h3 className="text-lg font-semibold">{activeForm.title}</h3>
              <button onClick={() => setActiveForm(null)}><span className="material-symbols-outlined">close</span></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
              {activeForm.fields.map((f: any) => (
                <label key={f.key} className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">{f.label}</span>
                  <input required type={f.type} value={formData[f.key] || ""} onChange={e => setFormData({ ...formData, [f.key]: e.target.value })} className="h-10 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
                </label>
              ))}
              <div className="flex justify-end gap-3 mt-2">
                <button type="button" onClick={() => setActiveForm(null)} className="h-9 px-4 rounded-lg border border-border text-text text-sm">Cancel</button>
                <button type="submit" disabled={submitting} className="h-9 px-5 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-50">
                  {submitting ? 'Submitting...' : 'Submit Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
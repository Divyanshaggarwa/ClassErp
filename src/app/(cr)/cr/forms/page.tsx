"use client";
import { useEffect, useState, useCallback } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function CRFormsPage() {
  const [forms, setForms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Create Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [fields, setFields] = useState([{ key: "", label: "", type: "text" }]);
  
  // Tracking Modal State
  const [selectedForm, setSelectedForm] = useState<any>(null);
  const [trackingData, setTrackingData] = useState<{submitted: any[], pending: any[]}>({ submitted: [], pending: [] });
  const [activeTab, setActiveTab] = useState<"submitted" | "pending">("submitted");
  
  // Export Modal State
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportFields, setExportFields] = useState<string[]>(['roll', 'name', 'erp']);

  const fetchForms = useCallback(async () => {
    const { data } = await supabaseBrowser.from("forms").select("*").order("created_at", { ascending: false });
    if (data) setForms(data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchForms(); }, [fetchForms]);

  const handleAddField = () => setFields([...fields, { key: "", label: "", type: "text" }]);
  const handleRemoveField = (index: number) => setFields(fields.filter((_, i) => i !== index));
  const handleFieldChange = (index: number, field: string, value: string) => {
    const newFields = [...fields];
    newFields[index][field as keyof typeof newFields[0]] = value;
    setFields(newFields);
  };

  const handleCreateForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFields = fields.filter(f => f.label.trim() !== "").map(f => ({
      key: f.label.toLowerCase().replace(/[^a-z0-9]/g, '_'),
      label: f.label,
      type: f.type
    }));
    if (cleanFields.length === 0) return alert("Add at least one field.");

    const { error } = await supabaseBrowser.from("forms").insert({ title, description, fields: cleanFields, is_active: true });
    if (error) alert(error.message);
    else {
      setIsModalOpen(false); setTitle(""); setDescription(""); setFields([{ key: "", label: "", type: "text" }]);
      fetchForms();
    }
  };

  // --- TRACKING LOGIC ---
  const loadTrackingData = useCallback(async (form: any) => {
    const { data: allStudents } = await supabaseBrowser.from("students").select("*").order("class_roll");
    const { data: responses } = await supabaseBrowser.from("form_responses").select("student_id").eq("form_id", form.id);
    
    const submittedIds = (responses || []).map(r => r.student_id);
    
    const submitted = (allStudents || []).filter(s => submittedIds.includes(s.id));
    const pending = (allStudents || []).filter(s => !submittedIds.includes(s.id));

    setTrackingData({ submitted, pending });
  }, []);

  const openTracking = (form: any) => {
    setSelectedForm(form);
    setActiveTab("submitted");
    setExportFields(['roll', 'name', 'erp', ...form.fields.map((f: any) => f.key)]);
    loadTrackingData(form);
  };

  // --- REAL-TIME LISTENER FOR TRACKING MODAL ---
  useEffect(() => {
    if (!selectedForm) return;
    const channel = supabaseBrowser.channel(`form-track-${selectedForm.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "form_responses", filter: `form_id=eq.${selectedForm.id}` }, () => {
        loadTrackingData(selectedForm);
      })
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, [selectedForm, loadTrackingData]);

  // FIXED: Toggle status and update local modal state instantly
  const handleToggleActive = async () => {
    if (!selectedForm) return;
    const newStatus = !selectedForm.is_active;
    
    await supabaseBrowser.from("forms").update({ is_active: newStatus }).eq("id", selectedForm.id);
    
    // Update local state so the modal updates without closing
    setSelectedForm({ ...selectedForm, is_active: newStatus });
    fetchForms();
  };

  const handleExport = () => {
    if (!selectedForm || exportFields.length === 0) return;
    window.open(`/api/forms/${selectedForm.id}/pdf?fields=${exportFields.join(',')}`, '_blank');
    setIsExportOpen(false);
  };

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold text-text tracking-tight">Data Collection</h1>
          <p className="text-base text-text-muted mt-1">Create custom forms to collect info from your class.</p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="h-10 px-4 rounded-lg bg-primary text-on-primary text-sm font-medium flex items-center gap-2 hover:bg-primary-container transition-all shadow-sm">
          <span className="material-symbols-outlined text-[18px]">add_task</span> Create New Form
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {forms.map(form => (
          <div key={form.id} className="bg-surface rounded-xl border border-border shadow-sm p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${form.is_active ? 'bg-emerald-500/10 text-emerald-600' : 'bg-surface-subtle text-text-muted border border-border'}`}>
                  {form.is_active ? 'Active' : 'Closed'}
                </span>
              </div>
              <h3 className="text-lg font-semibold text-text mb-1">{form.title}</h3>
              <p className="text-sm text-text-muted line-clamp-2">{form.description || "No description provided."}</p>
            </div>
            <button onClick={() => openTracking(form)} className="mt-6 h-9 w-full rounded-lg bg-surface-subtle text-text text-sm font-medium hover:bg-surface-container transition-colors border border-border">
              View Live Tracker
            </button>
          </div>
        ))}
      </div>

      {/* Create Form Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-border flex items-center justify-between">
              <h3 className="text-lg font-semibold">Create Data Form</h3>
              <button onClick={() => setIsModalOpen(false)}><span className="material-symbols-outlined">close</span></button>
            </div>
            <div className="p-5 overflow-y-auto flex flex-col gap-4">
              <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="Form Title (e.g. APAAR ID Collection)" className="h-10 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
              <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Instructions for students..." className="h-20 px-3 py-2 rounded-lg bg-surface-subtle border border-border text-sm" />
              <div className="flex items-center justify-between mt-2">
                <span className="text-sm font-semibold text-text">Fields to Collect</span>
                <button onClick={handleAddField} className="text-xs text-primary font-medium hover:underline">+ Add Field</button>
              </div>
              {fields.map((field, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input value={field.label} onChange={e => handleFieldChange(index, 'label', e.target.value)} placeholder="e.g. APAAR ID" className="flex-1 h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
                  <select value={field.type} onChange={e => handleFieldChange(index, 'type', e.target.value)} className="h-9 px-2 rounded-lg bg-surface-subtle border border-border text-sm">
                    <option value="text">Text</option>
                    <option value="number">Number</option>
                    <option value="email">Email</option>
                  </select>
                  <button onClick={() => handleRemoveField(index)} className="text-danger p-1"><span className="material-symbols-outlined text-[18px]">delete</span></button>
                </div>
              ))}
            </div>
            <div className="p-5 border-t border-border flex justify-end gap-3 bg-surface-subtle/30">
              <button onClick={() => setIsModalOpen(false)} className="h-9 px-4 rounded-lg border border-border text-text text-sm">Cancel</button>
              <button onClick={handleCreateForm} className="h-9 px-5 rounded-lg bg-primary text-on-primary text-sm font-medium">Publish Form</button>
            </div>
          </div>
        </div>
      )}

      {/* LIVE TRACKING MODAL */}
      {selectedForm && (
        <div className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
            
            <div className="p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-subtle/50">
              <div>
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  {selectedForm.title}
                  <span className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider ${selectedForm.is_active ? 'bg-emerald-500/10 text-emerald-600' : 'bg-surface-subtle text-text-muted'}`}>
                    {selectedForm.is_active && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>} {selectedForm.is_active ? 'Live' : 'Closed'}
                  </span>
                </h3>
                <p className="text-xs text-text-muted mt-1">{trackingData.submitted.length} of {trackingData.submitted.length + trackingData.pending.length} students submitted</p>
              </div>
              
              <div className="flex items-center gap-2">
                {/* CLOSE/REOPEN BUTTON INSIDE MODAL */}
                <button onClick={handleToggleActive} className={`h-8 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 shadow-sm border ${selectedForm.is_active ? 'bg-warning-soft text-warning border-warning/20 hover:bg-warning/20' : 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/20'}`}>
                  <span className="material-symbols-outlined text-[16px]">{selectedForm.is_active ? 'lock' : 'lock_open'}</span> 
                  {selectedForm.is_active ? 'Close Form' : 'Reopen Form'}
                </button>
                
                <button onClick={() => setIsExportOpen(true)} className="h-8 px-3 rounded-md bg-surface border border-border text-text text-xs font-medium flex items-center gap-1.5 shadow-sm hover:bg-surface-subtle">
                  <span className="material-symbols-outlined text-[16px]">picture_as_pdf</span> Export
                </button>
                <button onClick={() => setSelectedForm(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-subtle"><span className="material-symbols-outlined">close</span></button>
              </div>
            </div>

            <div className="p-4 border-b border-border flex gap-2">
              <button onClick={() => setActiveTab("submitted")} className={`px-4 py-1.5 rounded-lg text-sm font-medium ${activeTab === "submitted" ? "bg-primary text-on-primary" : "bg-surface-subtle text-text-muted hover:text-text"}`}>Submitted ({trackingData.submitted.length})</button>
              <button onClick={() => setActiveTab("pending")} className={`px-4 py-1.5 rounded-lg text-sm font-medium ${activeTab === "pending" ? "bg-primary text-on-primary" : "bg-surface-subtle text-text-muted hover:text-text"}`}>Pending ({trackingData.pending.length})</button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-xs text-text-muted uppercase border-b border-border">
                    <th className="pb-2">Student</th>
                    {activeTab === "submitted" && <th className="pb-2">Data Submitted</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {activeTab === "submitted" && trackingData.submitted.length === 0 && (
                    <tr><td colSpan={2} className="py-8 text-center text-sm text-text-muted">No submissions yet.</td></tr>
                  )}
                  {activeTab === "pending" && trackingData.pending.length === 0 && (
                    <tr><td colSpan={2} className="py-8 text-center text-sm text-emerald-600 font-medium">All students have submitted! 🎉</td></tr>
                  )}

                  {activeTab === "submitted" && trackingData.submitted.map((s: any) => (
                    <tr key={s.id}>
                      <td className="py-3">
                        <div className="text-sm font-medium">{s.full_name}</div>
                        <div className="text-xs text-text-muted">{s.erp_id}</div>
                      </td>
                      <td className="py-3">
                        <div className="flex flex-col gap-1">
                          {selectedForm.fields.map((f: any) => (
                            <div key={f.key} className="text-xs">
                              <span className="font-semibold capitalize text-text-muted">{f.label}:</span>{" "}
                              <span className="text-text">{s.custom_data?.[f.key] || "-"}</span>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {activeTab === "pending" && trackingData.pending.map((s: any) => (
                    <tr key={s.id}>
                      <td className="py-3">
                        <div className="text-sm font-medium">{s.full_name}</div>
                        <div className="text-xs text-text-muted">{s.erp_id}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* EXPORT MODAL */}
            {/* EXPORT MODAL - FULLY CUSTOMIZABLE */}
      {isExportOpen && selectedForm && (
        <div className="fixed inset-0 z-[60] bg-bg/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-border">
              <h3 className="text-[18px] font-semibold text-text">Export Form Data</h3>
              <p className="text-xs text-text-muted mt-0.5">Select columns to include in PDF.</p>
            </div>
            
            <div className="p-5 flex flex-col gap-2 overflow-y-auto">
              {/* Standard fields */}
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider mb-1">Standard Fields</span>
              {['roll', 'name', 'erp'].map(key => (
                <label key={key} className="flex items-center gap-3 p-2 rounded-lg hover:bg-surface-subtle cursor-pointer transition-colors border border-transparent hover:border-border/50">
                  <input 
                    type="checkbox" 
                    checked={exportFields.includes(key)} 
                    onChange={() => setExportFields(prev => prev.includes(key) ? prev.filter(f => f !== key) : [...prev, key])} 
                    className="w-4 h-4 text-primary bg-surface border-border rounded focus:ring-primary focus:ring-2" 
                  />
                  <span className="text-sm font-medium text-text capitalize">{key === 'erp' ? 'ERP ID' : key}</span>
                </label>
              ))}
              
              <div className="border-t border-border my-2"></div>
              
              {/* Dynamic Custom fields */}
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider mb-1">Custom Collected Data</span>
              {selectedForm.fields.map((f: any) => (
                <label key={f.key} className="flex items-center gap-3 p-2 rounded-lg hover:bg-surface-subtle cursor-pointer transition-colors border border-transparent hover:border-border/50">
                  <input 
                    type="checkbox" 
                    checked={exportFields.includes(f.key)} 
                    onChange={() => setExportFields(prev => prev.includes(f.key) ? prev.filter(x => x !== f.key) : [...prev, f.key])} 
                    className="w-4 h-4 text-primary bg-surface border-border rounded focus:ring-primary focus:ring-2" 
                  />
                  <span className="text-sm font-medium text-text">{f.label}</span>
                </label>
              ))}
            </div>

            <div className="p-5 border-t border-border bg-surface-subtle/30 flex justify-end gap-3 mt-auto">
              <button onClick={() => setIsExportOpen(false)} className="h-9 px-4 rounded-lg border border-border text-text text-sm hover:bg-surface-subtle">Cancel</button>
              <button onClick={handleExport} disabled={exportFields.length === 0} className="h-9 px-5 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-50 flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">download</span> Download PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
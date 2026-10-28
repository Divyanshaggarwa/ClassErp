"use client";
import { useEffect, useState, useCallback } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function ManageStudentsPage() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Edit Modal State
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any>(null);
  const [editForm, setEditForm] = useState<any>({});
  const [customDataKeys, setCustomDataKeys] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  // Add Student Modal State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    fullName: "", erpId: "", classRoll: "", fatherName: "", mobile: "", email: "", univRoll: ""
  });
  const [isAdding, setIsAdding] = useState(false);

  const fetchStudents = useCallback(async () => {
    if (!isUnlocked) return;
    setLoading(true);
    const { data, error } = await supabaseBrowser.from("students").select("*").order("class_roll");
    
    if (error) console.error(error);
    
    if (data) {
      setStudents(data);
      const keys = new Set<string>();
      data.forEach(s => {
        if (s.custom_data) Object.keys(s.custom_data).forEach(k => keys.add(k));
      });
      setCustomDataKeys(Array.from(keys));
    }
    setLoading(false);
  }, [isUnlocked]);

  useEffect(() => { fetchStudents(); }, [fetchStudents]);

  // REALTIME LISTENER: Updates table instantly if a student changes their profile
  useEffect(() => {
    if (!isUnlocked) return;
    const channel = supabaseBrowser.channel(`cr-master-db-live-${Math.random().toString(36).substring(7)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => fetchStudents())
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, [fetchStudents, isUnlocked]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === "admin123") {
      setIsUnlocked(true);
    } else {
      alert("Incorrect password. Hint: admin123");
    }
  };

  const openEditor = (student: any) => {
    setEditingStudent(student);
    setEditForm({ ...student, custom_data: student.custom_data || {} });
    setIsEditOpen(true);
  };

  const router = useRouter();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    const payload = {
      full_name: editForm.full_name,
      class_roll: parseInt(editForm.class_roll) || 1,
      father_name: editForm.father_name || null,
      mobile: editForm.mobile || null,
      email: editForm.email || null,
      university_roll: editForm.university_roll || null,
      custom_data: editForm.custom_data,
    };

    const { data, error } = await supabaseBrowser
    .from("students")
    .update(payload)
    .eq("id", editingStudent.id)
    .select();

  if (error) {
    alert("❌ Error: " + error.message);
  } else {
    alert("✅ Database updated successfully!");
    setIsEditOpen(false);
    
    // Force fetch fresh data and clear Next.js cache
    fetchStudents(); 
    router.refresh(); 
  }
  setIsSaving(false);
  };

  // --- RESET PASSWORD LOGIC ---
  const handleResetPassword = async (studentId: string, erpId: string, name: string) => {
    if (!confirm(`Reset password for ${name}? Their new password will be their ERP ID (${erpId}).`)) return;
    
    try {
      const res = await fetch("/api/admin/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, erpId }),
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);
      
      alert(`✅ Password for ${name} reset to: ${erpId}\nThey will be forced to change it on next login.`);
    } catch (err: any) {
      alert("❌ Reset failed: " + err.message);
    }
  };

  // --- ADD STUDENT LOGIC ---
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAdding(true);

    try {
      const res = await fetch("/api/admin/add-student", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(addForm),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error);

      alert("✅ Student added successfully!\nInitial Password: " + addForm.erpId);
      setIsAddOpen(false);
      setAddForm({ fullName: "", erpId: "", classRoll: "", fatherName: "", mobile: "", email: "", univRoll: "" });
      fetchStudents();
    } catch (err: any) {
      alert("❌ Error: " + err.message);
    } finally {
      setIsAdding(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`⚠️ WARNING: Are you absolutely sure you want to delete ${name}? This cannot be undone.`)) return;
    
    const { data, error } = await supabaseBrowser.from("students").delete().eq("id", id).select();

    if (error) alert("Error deleting: " + error.message);
    else if (!data || data.length === 0) alert("❌ Delete failed. Permission denied.");
    else {
      alert("✅ Student deleted permanently.");
      fetchStudents();
    }
  };

  const handleAddCustomKey = () => {
    const newKey = prompt("Enter new custom field name (e.g. apaar_id):");
    if (newKey && !customDataKeys.includes(newKey)) {
      setCustomDataKeys([...customDataKeys, newKey]);
    }
  };

  // --- PASSWORD LOCK SCREEN ---
  if (!isUnlocked) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <form onSubmit={handleUnlock} className="bg-surface p-8 rounded-2xl border border-border shadow-xl w-full max-w-sm flex flex-col gap-4 text-center">
          <div className="w-16 h-16 bg-danger/10 text-danger rounded-full flex items-center justify-center mx-auto mb-2">
            <span className="material-symbols-outlined text-[32px]">lock</span>
          </div>
          <h2 className="text-xl font-bold text-text">Admin Access Only</h2>
          <p className="text-sm text-text-muted mb-2">Enter the Master Password to access the raw database.</p>
          <input 
            type="password" 
            value={passwordInput} 
            onChange={e => setPasswordInput(e.target.value)} 
            placeholder="Enter password..."
            className="h-11 text-center tracking-widest rounded-lg bg-surface-subtle border border-border focus:outline-none focus:border-danger focus:ring-1 focus:ring-danger"
          />
          <button type="submit" className="h-11 rounded-lg bg-danger text-white font-medium hover:bg-danger/90 transition-all mt-2">
            Unlock Database
          </button>
        </form>
      </div>
    );
  }

  // --- DATABASE VIEW ---
  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold text-text tracking-tight">Master Database (Admin)</h1>
          <p className="text-base text-text-muted mt-1">Full CRUD access to all student records.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setIsAddOpen(true)} className="h-10 px-4 rounded-lg bg-primary text-on-primary text-sm font-medium flex items-center gap-2 hover:bg-primary-container transition-all shadow-sm">
            <span className="material-symbols-outlined text-[18px]">person_add</span> Add Student
          </button>
          <button onClick={() => setIsUnlocked(false)} className="h-10 px-4 rounded-lg bg-surface border border-border text-text text-sm flex items-center gap-2 hover:bg-surface-subtle">
            <span className="material-symbols-outlined text-[18px]">lock</span> Lock
          </button>
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-subtle/50 text-xs uppercase text-text-muted tracking-wider border-b border-border/60">
                <th className="px-4 py-3 font-semibold">Roll</th>
                <th className="px-4 py-3 font-semibold">Name / ERP</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Custom Data</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {students.map(s => (
                <tr key={s.id} className="hover:bg-surface-subtle/30 transition-colors">
                  <td className="px-4 py-3 font-mono text-sm text-text-muted">#{String(s.class_roll).padStart(2, '0')}</td>
                  <td className="px-4 py-3">
                    <div className="text-sm font-medium text-text">{s.full_name}</div>
                    <div className="text-xs font-mono text-text-muted">{s.erp_id}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-text-muted">
                    {s.mobile || "-"}<br/>{s.email || "-"}
                  </td>
                  <td className="px-4 py-3">
                    {s.custom_data && Object.keys(s.custom_data).length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(s.custom_data).map(([k, v]) => (
                          <span key={k} className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded border border-primary/20">
                            {k}: {String(v).substring(0,10)}{String(v).length > 10 ? '...' : ''}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-text-muted italic">Empty</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right flex items-center justify-end gap-2">
                    <button onClick={() => openEditor(s)} className="h-7 px-3 rounded bg-surface border border-border text-text text-xs hover:bg-surface-subtle">Edit</button>
                    
                    {/* RESET PASSWORD BUTTON */}
                    <button onClick={() => handleResetPassword(s.id, s.erp_id, s.full_name)} className="h-7 px-2.5 rounded bg-warning-soft text-warning text-xs hover:bg-warning hover:text-white transition-colors flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">key</span> Reset
                    </button>
                    
                    <button onClick={() => handleDelete(s.id, s.full_name)} className="h-7 px-2 rounded bg-danger/10 text-danger text-xs hover:bg-danger hover:text-white transition-colors"><span className="material-symbols-outlined text-[14px]">delete</span></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD STUDENT MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="p-5 border-b border-border flex items-center justify-between bg-surface-subtle/50">
              <h3 className="text-lg font-semibold">Add New Student</h3>
              <button onClick={() => setIsAddOpen(false)}><span className="material-symbols-outlined">close</span></button>
            </div>
            <form onSubmit={handleAddSubmit} className="p-6 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">Class Roll *</span>
                  <input type="number" required value={addForm.classRoll} onChange={e => setAddForm({ ...addForm, classRoll: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm font-mono" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">ERP ID *</span>
                  <input required value={addForm.erpId} onChange={e => setAddForm({ ...addForm, erpId: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm font-mono" />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-text-muted uppercase">Full Name *</span>
                <input required value={addForm.fullName} onChange={e => setAddForm({ ...addForm, fullName: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
              </label>

              <div className="grid grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">Father's Name</span>
                  <input value={addForm.fatherName} onChange={e => setAddForm({ ...addForm, fatherName: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">Mobile</span>
                  <input value={addForm.mobile} onChange={e => setAddForm({ ...addForm, mobile: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">Email</span>
                  <input type="email" value={addForm.email} onChange={e => setAddForm({ ...addForm, email: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">Univ Roll</span>
                  <input value={addForm.univRoll} onChange={e => setAddForm({ ...addForm, univRoll: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm font-mono" />
                </label>
              </div>

              <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-border">
                <button type="button" onClick={() => setIsAddOpen(false)} className="h-9 px-4 rounded-lg border border-border text-text text-sm">Cancel</button>
                <button type="submit" disabled={isAdding} className="h-9 px-6 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-50">
                  {isAdding ? "Adding..." : "Add Student"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT STUDENT MODAL */}
      {isEditOpen && editingStudent && (
        <div className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-border flex items-center justify-between bg-surface-subtle/50">
              <h3 className="text-lg font-semibold">Edit: {editingStudent.full_name}</h3>
              <button onClick={() => setIsEditOpen(false)}><span className="material-symbols-outlined">close</span></button>
            </div>
            
            <form onSubmit={handleSave} className="p-6 overflow-y-auto flex flex-col gap-5">
              <div className="grid grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">Class Roll</span>
                  <input type="number" required value={editForm.class_roll} onChange={e => setEditForm({ ...editForm, class_roll: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm font-mono" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">Full Name</span>
                  <input required value={editForm.full_name} onChange={e => setEditForm({ ...editForm, full_name: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">Father's Name</span>
                  <input value={editForm.father_name || ""} onChange={e => setEditForm({ ...editForm, father_name: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">Mobile</span>
                  <input value={editForm.mobile || ""} onChange={e => setEditForm({ ...editForm, mobile: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">Email</span>
                  <input type="email" value={editForm.email || ""} onChange={e => setEditForm({ ...editForm, email: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-text-muted uppercase">University Roll</span>
                  <input value={editForm.university_roll || ""} onChange={e => setEditForm({ ...editForm, university_roll: e.target.value })} className="h-9 px-3 rounded-lg bg-surface-subtle border border-border text-sm font-mono" />
                </label>
              </div>

              <div className="border-t border-border pt-4 mt-2">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold text-text">Dynamic Custom Data</span>
                  <button type="button" onClick={handleAddCustomKey} className="text-xs text-primary hover:underline">+ Add New Field</button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {customDataKeys.map(key => (
                    <label key={key} className="flex flex-col gap-1">
                      <span className="text-[10px] uppercase font-semibold text-text-muted">{key.replace(/_/g, ' ')}</span>
                      <input 
                        value={editForm.custom_data?.[key] || ""} 
                        onChange={e => setEditForm({ ...editForm, custom_data: { ...editForm.custom_data, [key]: e.target.value } })} 
                        className="h-8 px-2 rounded bg-surface border border-border text-xs" 
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-border">
                <button type="button" onClick={() => setIsEditOpen(false)} className="h-9 px-4 rounded-lg border border-border text-text text-sm">Cancel</button>
                <button type="submit" disabled={isSaving} className="h-9 px-6 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-50">
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
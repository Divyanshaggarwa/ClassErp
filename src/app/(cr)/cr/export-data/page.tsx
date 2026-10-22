"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function GlobalExportPage() {
  const [allCustomKeys, setAllCustomKeys] = useState<string[]>([]);
  const [selectedFields, setSelectedFields] = useState<string[]>(['roll', 'name', 'erp']);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  const standardFields = [
    { id: 'roll', label: 'Class Roll No' },
    { id: 'name', label: 'Student Full Name' },
    { id: 'erp', label: 'ERP ID' },
    { id: 'mobile', label: 'Mobile Number' },
    { id: 'email', label: 'Personal Email' },
    { id: 'father', label: "Father's Name" },
    { id: 'univ_roll', label: 'University Roll No' },
  ];

  useEffect(() => {
    (async () => {
      // Scan all students to find every unique custom field ever collected
      const { data } = await supabaseBrowser.from("students").select("custom_data");
      
      if (data) {
        const keys = new Set<string>();
        data.forEach(s => {
          if (s.custom_data) Object.keys(s.custom_data).forEach(k => keys.add(k));
        });
        setAllCustomKeys(Array.from(keys));
      }
      setLoading(false);
    })();
  }, []);

  const toggleField = (field: string) => {
    setSelectedFields(prev => 
      prev.includes(field) ? prev.filter(f => f !== field) : [...prev, field]
    );
  };

  const handleExport = () => {
    if (selectedFields.length === 0) return;
    setIsGenerating(true);
    
    // Open PDF in new tab
    window.open(`/api/export-master?fields=${selectedFields.join(',')}`, '_blank');
    
    // Reset loading state after a short delay (giving the browser time to start the download)
    setTimeout(() => setIsGenerating(false), 2000);
  };

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto animate-in fade-in duration-500">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold text-text tracking-tight">Global Data Export</h1>
          <p className="text-base text-text-muted mt-1">Create a custom PDF of student data to hand over to the faculty.</p>
        </div>
        <button 
          onClick={handleExport} 
          disabled={selectedFields.length === 0 || isGenerating} 
          className="h-11 px-6 rounded-xl bg-primary text-on-primary text-sm font-medium hover:bg-primary-container transition-all shadow-md shadow-primary/20 disabled:opacity-50 flex items-center gap-2"
        >
          {isGenerating ? (
            <><span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span> Generating...</>
          ) : (
            <><span className="material-symbols-outlined text-[20px]">download</span> Download PDF Report</>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Standard Fields */}
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-6">
          <h3 className="text-sm font-bold text-text-muted uppercase tracking-wider mb-4 border-b border-border pb-3 flex items-center gap-2">
             <span className="material-symbols-outlined text-[18px] text-primary">badge</span> Standard Database Fields
          </h3>
          <div className="flex flex-col gap-1">
            {standardFields.map(f => (
              <label key={f.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-subtle cursor-pointer transition-colors border border-transparent hover:border-border/50">
                <input 
                  type="checkbox" 
                  checked={selectedFields.includes(f.id)} 
                  onChange={() => toggleField(f.id)} 
                  className="w-4 h-4 text-primary bg-surface border-border rounded focus:ring-primary focus:ring-2" 
                />
                <span className="text-sm font-medium text-text">{f.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Custom Data Fields */}
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-6">
          <h3 className="text-sm font-bold text-text-muted uppercase tracking-wider mb-4 border-b border-border pb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-amber-500">dataset</span> Collected Custom Data
          </h3>
          {allCustomKeys.length === 0 ? (
            <div className="py-8 text-center flex flex-col items-center">
              <span className="material-symbols-outlined text-[32px] text-text-muted opacity-40 mb-2">inbox</span>
              <p className="text-sm text-text-muted">No custom data collected yet.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {allCustomKeys.map(key => (
                <label key={key} className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-subtle cursor-pointer transition-colors border border-transparent hover:border-border/50">
                  <input 
                    type="checkbox" 
                    checked={selectedFields.includes(key)} 
                    onChange={() => toggleField(key)} 
                    className="w-4 h-4 text-primary bg-surface border-border rounded focus:ring-primary focus:ring-2" 
                  />
                  <span className="text-sm font-medium text-text capitalize">{key.replace(/_/g, ' ')}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
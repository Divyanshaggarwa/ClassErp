"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

type Subject = { id: string; code: string; name: string; faculty: string | null; icon: string; };

export default function StartSessionPage() {
  const router = useRouter();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selected, setSelected] = useState<Subject | null>(null);
  const [duration, setDuration] = useState(15);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabaseBrowser.from("subjects").select("*").order("code");
      if (data) {
        setSubjects(data);
        if (data.length > 0) setSelected(data[0]);
      }
      setLoading(false);
    })();
  }, []);

  const handleStart = async () => {
    // 1. FIX: Check if selected is null to resolve TS error
    if (!selected) return;
    
    setStarting(true);
    setError(null);

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      setStarting(false);
      return;
    }

    // Get CR's Location
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          // 2. FIX: Use selected!.id or ensure selected is checked above (TS knows it's not null here)
          const res = await fetch("/api/sessions/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
              subjectId: selected.id, 
              durationMinutes: duration,
              lat: position.coords.latitude,
              lng: position.coords.longitude
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
          router.push(`/cr/live/${data.sessionId}`);
        } catch (err: any) {
          setError(err.message);
          setStarting(false);
        }
      },
      (err) => {
        setError("Location access is required to start the session. Please enable GPS.");
        setStarting(false);
      },
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
    );
  };

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;

  return (
    <div className="flex flex-col gap-8 animate-in fade-in duration-500">
      <div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/10 text-primary font-caption font-medium mb-3">
          <span className="material-symbols-outlined text-[14px]">sensors</span> Session Dispatcher
        </div>
        <h1 className="font-headline text-headline text-text mb-1">Start Attendance</h1>
        <p className="font-body-sm text-body-sm text-text-muted max-w-xl">
          Select a subject below to initiate the synchronized verification window and broadcast dynamic room keys.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-title text-title text-text font-medium">Assigned Curriculum</h2>
            <span className="font-caption text-text-muted">{subjects.length} Subjects</span>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {subjects.map((subject) => {
              const isSelected = selected?.id === subject.id;
              return (
                <button
                  key={subject.id}
                  onClick={() => setSelected(subject)}
                  className={`relative flex flex-col text-left p-5 rounded-2xl transition-all duration-200 group ${
                    isSelected ? "bg-surface border-2 border-primary shadow-sm" : "bg-surface border border-border hover:border-primary/40 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-start justify-between mb-4 w-full">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                      isSelected ? "bg-primary text-on-primary" : "bg-surface-subtle text-text-muted group-hover:bg-primary/5 group-hover:text-primary"
                    }`}>
                      <span className="material-symbols-outlined text-[20px]">{subject.icon}</span>
                    </div>
                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center">
                        <span className="material-symbols-outlined text-[14px]">check</span>
                      </div>
                    )}
                  </div>
                  
                  <span className={`font-mono text-[11px] font-semibold tracking-wider px-2 py-0.5 rounded-md mb-2 w-fit ${
                    isSelected ? "bg-primary/10 text-primary" : "bg-surface-subtle text-text-muted"
                  }`}>
                    {subject.code}
                  </span>
                  
                  <h3 className={`font-title text-[18px] font-medium mb-1 transition-colors ${
                    isSelected ? "text-primary" : "text-text"
                  }`}>
                    {subject.name}
                  </h3>
                  <p className="font-caption text-text-muted truncate w-full">{subject.faculty || "Faculty TBA"}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-[104px]">
          <div className="bg-surface rounded-2xl border border-border shadow-sm p-6 flex flex-col gap-6">
            <div className="flex items-center justify-between pb-4 border-b border-border/60">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-success"></span>
                <span className="font-body-sm-medium text-text">Session Pre-flight</span>
              </div>
            </div>

            {selected ? (
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <span className="font-caption text-caption text-text-muted uppercase tracking-wider font-medium">Target Subject</span>
                  <div className="flex items-center gap-3 p-3 bg-surface-subtle rounded-xl border border-border/50">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[18px]">{selected.icon}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="font-body-sm-medium text-text truncate">{selected.name}</div>
                      <span className="font-mono text-[11px] text-text-muted">{selected.code}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="font-caption text-caption text-text-muted uppercase tracking-wider font-medium">Duration Window</span>
                  <div className="grid grid-cols-3 gap-2">
                    {[5, 10, 15, 20, 30, 45].map((min) => (
                      <button
                        key={min}
                        onClick={() => setDuration(min)}
                        className={`h-9 rounded-lg font-mono text-[12px] transition-all border ${
                          duration === min 
                            ? "bg-primary text-on-primary border-primary shadow-sm font-semibold" 
                            : "bg-surface text-text-muted border-border hover:border-primary/50"
                        }`}
                      >
                        {min} min
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 bg-warning-soft/50 rounded-xl">
                  <span className="material-symbols-outlined text-warning text-[18px] shrink-0 mt-0.5">info</span>
                  <p className="font-caption text-[12px] text-warning-dark leading-relaxed">
                    Launching will lock previous drafts and broadcast a 6-digit passkey. Ensure Location is enabled.
                  </p>
                </div>

                {error && (
                  <div className="px-3 py-2 rounded-lg bg-danger-soft text-danger flex items-start gap-2">
                    <span className="material-symbols-outlined text-[16px]">error</span>
                    <span className="font-caption text-[12px] font-medium">{error}</span>
                  </div>
                )}

                <button
                  onClick={handleStart}
                  disabled={starting}
                  className="w-full h-11 mt-1 rounded-xl bg-primary text-on-primary font-body-sm-medium hover:bg-primary-container transition-all disabled:opacity-70 flex items-center justify-center gap-2"
                >
                  {starting ? (
                    <><span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span> Starting...</>
                  ) : (
                    <><span className="material-symbols-outlined text-[18px]">play_circle</span> Start Live Session</>
                  )}
                </button>
              </div>
            ) : (
              <div className="py-12 text-center text-text-muted flex flex-col items-center">
                <span className="material-symbols-outlined text-[28px] mb-2 opacity-40">touch_app</span>
                <p className="font-body-sm">Select a subject to configure.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
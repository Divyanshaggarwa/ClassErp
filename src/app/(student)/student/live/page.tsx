"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function StudentLivePage() {
  const router = useRouter();
  const [passkey, setPasskey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setSuccess(null); setSubmitting(true);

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
      setTimeout(() => router.push("/student/dashboard"), 2000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] animate-in fade-in duration-500">
      <div className="w-full max-w-md bg-surface rounded-3xl border border-border shadow-xl shadow-surface-subtle/50 p-8 flex flex-col gap-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 blur-3xl rounded-full pointer-events-none"></div>
        
        <div className="flex flex-col text-center">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-[28px]">pin</span>
          </div>
          <h1 className="font-headline text-[28px] text-text mb-2">Mark Attendance</h1>
          <p className="font-body-sm text-text-muted">Enter the 6-digit code displayed by your CR to verify your presence.</p>
        </div>

        <form onSubmit={handleJoin} className="flex flex-col gap-4">
          <input 
            value={passkey} 
            onChange={e => setPasskey(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000 000"
            className="w-full h-16 text-center font-mono text-[36px] tracking-[0.3em] rounded-2xl bg-surface-subtle border-2 border-border focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all text-text font-bold"
            maxLength={6}
            required
          />
          
          {error && <div className="px-4 py-3 rounded-xl bg-danger-soft text-danger text-body-sm font-medium text-center">{error}</div>}
          {success && <div className="px-4 py-3 rounded-xl bg-success-soft text-success text-body-sm font-medium text-center">{success}</div>}

          <button type="submit" disabled={submitting || passkey.length < 6} className="h-12 mt-2 rounded-xl bg-primary text-on-primary font-body-medium text-body-medium hover:bg-primary-container transition-all disabled:opacity-60 flex items-center justify-center gap-2 shadow-md shadow-primary/20">
            {submitting ? <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span> : "Submit Code"}
          </button>
        </form>
      </div>
    </div>
  );
}
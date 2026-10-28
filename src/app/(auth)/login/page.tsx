"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Logo } from "@/components/ui/Logo";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [pwd, setPwd] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Forgot Password Modal State
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [resetErp, setResetErp] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMsg, setResetMsg] = useState<{ type: 'error' | 'success', text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null); 
    setLoading(true);

    let email = identifier.trim();
    if (!email.includes("@")) email = `${email}@classerp.local`;
    email = email.toLowerCase();

    const { error } = await supabaseBrowser.auth.signInWithPassword({ email, password: pwd });

    if (error) { 
      setLoading(false); 
      setErr(error.message === "Invalid login credentials" 
        ? "Invalid ERP ID or password. (Note: Initial password is your ERP ID)." 
        : error.message); 
      return; 
    }
    
    const { data: { user } } = await supabaseBrowser.auth.getUser();
    if (user) {
      const { data: student } = await supabaseBrowser
        .from("students").select("must_change_password, profile_completed, is_cr")
        .eq("auth_user_id", user.id).single();

      if (student?.must_change_password) window.location.href = "/change-password";
      else if (!student?.profile_completed) window.location.href = "/complete-profile";
      else window.location.href = student.is_cr ? "/cr/dashboard" : "/student/dashboard";
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetLoading(true);
    setResetMsg(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ erpId: resetErp, verificationCode, newPassword }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error);

      setResetMsg({ type: 'success', text: "Password reset successfully! You can now log in." });
      setTimeout(() => {
        setIsForgotOpen(false);
        setResetMsg(null);
        setResetErp(""); setVerificationCode(""); setNewPassword("");
      }, 3000);
    } catch (error: any) {
      setResetMsg({ type: 'error', text: error.message });
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg flex">
      {/* Left Branding Panel */}
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-indigo-900 via-primary-container to-indigo-950 flex-col justify-between p-14 relative overflow-hidden text-white">
        <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-indigo-500/30 blur-[140px] rounded-full pointer-events-none"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-500/20 blur-[120px] rounded-full pointer-events-none"></div>
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff0a_1px,transparent_1px),linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_50%,#000_20%,transparent_100%)] pointer-events-none"></div>

        <div className="relative z-10"><Logo isWhite={true} /></div>

        <div className="relative z-10 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-white font-caption text-caption mb-8 backdrop-blur-md shadow-sm">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse shadow-[0_0_8px_var(--success)]"></span> System Secure & Online
          </div>
          <h1 className="font-display text-[42px] font-bold tracking-tight mb-5 leading-tight text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70">
            Calm, trustworthy attendance.
          </h1>
          <p className="font-body text-[16px] text-white/70 mb-10 leading-relaxed">
            A modern, paperless approach to university attendance. Real-time session tracking, secure passkeys, and instant analytics.
          </p>
        </div>

        <div className="relative z-10 font-caption text-white/40 flex items-center justify-between border-t border-white/10 pt-6">
          <span>© {new Date().getFullYear()} ClassERP Systems.</span>
          <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[16px]">shield_lock</span> 256-bit Encryption</span>
        </div>
      </div>

      {/* Right Panel - Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 relative bg-bg">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_60%,transparent_100%)] pointer-events-none"></div>

        <div className="w-full max-w-[440px] flex flex-col gap-8 bg-surface p-10 rounded-[24px] border border-border shadow-2xl shadow-surface-container-high/50 relative z-10">
          <div className="lg:hidden mb-2"><Logo /></div>

          <div className="flex flex-col gap-2">
            <h2 className="font-headline text-[28px] font-bold text-text tracking-tight">Welcome back</h2>
            <p className="font-body-sm text-body-sm text-text-muted leading-relaxed">
              Enter your credentials to access your dashboard.
            </p>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-5">
            <label className="flex flex-col gap-1.5">
              <span className="font-caption text-caption text-text-muted font-bold uppercase tracking-wider">ERP ID</span>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-text-muted text-[20px]">badge</span>
                <input value={identifier} onChange={e => setIdentifier(e.target.value)} required placeholder="E.g. 26101000"
                  className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface-subtle border border-border text-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all font-mono" />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-caption text-caption text-text-muted font-bold uppercase tracking-wider">Password</span>
                <button type="button" onClick={() => setIsForgotOpen(true)} className="font-caption text-caption text-primary font-medium hover:underline">Forgot?</button>
              </div>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-text-muted text-[20px]">lock</span>
                <input type="password" value={pwd} onChange={e => setPwd(e.target.value)} required placeholder="Password"
                  className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface-subtle border border-border text-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all" />
              </div>
            </label>

            {err && (
              <div className="px-4 py-3 rounded-xl bg-danger-soft border border-danger/20 text-danger flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
                <span className="material-symbols-outlined text-[20px]">error</span>
                <span className="font-body-sm text-body-sm mt-0.5 font-medium">{err}</span>
              </div>
            )}

            <button type="submit" disabled={loading}
              className="h-12 mt-2 rounded-xl bg-primary-container text-on-primary font-body-medium text-body-medium hover:bg-primary active:scale-[0.98] transition-all disabled:opacity-60 flex items-center justify-center gap-2 shadow-md shadow-primary/20">
              {loading ? <><span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span> Signing in…</> : <>Sign in <span className="material-symbols-outlined text-[20px]">arrow_forward</span></>}
            </button>
          </form>
        </div>
      </div>

      {/* FORGOT PASSWORD MODAL */}
      {isForgotOpen && (
        <div className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-5 border-b border-border flex items-center justify-between bg-surface-subtle/50">
              <div>
                <h3 className="text-lg font-semibold text-text">Reset Password</h3>
                <p className="text-xs text-text-muted mt-0.5">Verify your identity to set a new password.</p>
              </div>
              <button onClick={() => setIsForgotOpen(false)} className="text-text-muted hover:text-text"><span className="material-symbols-outlined">close</span></button>
            </div>
            
            <form onSubmit={handleForgotSubmit} className="p-5 flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">ERP ID</span>
                <input required value={resetErp} onChange={e => setResetErp(e.target.value)} placeholder="Your ERP ID" className="h-10 px-3 rounded-lg bg-surface-subtle border border-border text-sm font-mono" />
              </label>
              
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">Verification</span>
                <input required value={verificationCode} onChange={e => setVerificationCode(e.target.value)} placeholder="Registered Mobile No. or Univ Roll No." className="h-10 px-3 rounded-lg bg-surface-subtle border border-border text-sm font-mono" />
                <span className="text-[10px] text-text-muted">Enter the mobile number or university roll number registered with the university.</span>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">New Password</span>
                <input required type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Minimum 6 characters" className="h-10 px-3 rounded-lg bg-surface-subtle border border-border text-sm" />
              </label>

              {resetMsg && (
                <div className={`px-3 py-2 rounded-lg text-sm font-medium ${resetMsg.type === 'error' ? 'bg-danger-soft text-danger' : 'bg-emerald-500/10 text-emerald-600'}`}>
                  {resetMsg.text}
                </div>
              )}

              <div className="flex justify-end gap-3 mt-2">
                <button type="button" onClick={() => setIsForgotOpen(false)} className="h-9 px-4 rounded-lg border border-border text-text text-sm hover:bg-surface-subtle">Cancel</button>
                <button type="submit" disabled={resetLoading} className="h-9 px-5 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-container disabled:opacity-50">
                  {resetLoading ? "Resetting..." : "Reset Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
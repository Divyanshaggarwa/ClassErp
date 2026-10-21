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

  // Replace ONLY the `submit` function inside your existing login page:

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
    
    // 1. Fetch user
    const { data: { user } } = await supabaseBrowser.auth.getUser();
    
    // 2. Fetch student data to determine NEXT step instantly
    if (user) {
      const { data: student } = await supabaseBrowser
        .from("students").select("must_change_password, profile_completed, is_cr")
        .eq("auth_user_id", user.id).single();

      if (student?.must_change_password) {
        window.location.href = "/change-password"; // Hard redirect
      } else if (!student?.profile_completed) {
        window.location.href = "/complete-profile"; // Hard redirect
      } else {
        window.location.href = student.is_cr ? "/cr/dashboard" : "/student/dashboard";
      }
    } else {
      window.location.href = "/login";
    }
  };

  return (
    <div className="min-h-screen bg-bg flex">
      {/* Left Panel - Premium Branding */}
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-indigo-900 via-primary-container to-indigo-950 flex-col justify-between p-14 relative overflow-hidden text-white">
        <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-indigo-500/30 blur-[140px] rounded-full pointer-events-none"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-500/20 blur-[120px] rounded-full pointer-events-none"></div>
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff0a_1px,transparent_1px),linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_50%,#000_20%,transparent_100%)] pointer-events-none"></div>

        <div className="relative z-10">
          <Logo isWhite={true} />
        </div>

        <div className="relative z-10 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-white font-caption text-caption mb-8 backdrop-blur-md shadow-sm">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse shadow-[0_0_8px_var(--success)]"></span>
            System Secure & Online
          </div>
          <h1 className="font-display text-[42px] font-bold tracking-tight mb-5 leading-tight text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70">
            Calm, trustworthy attendance.
          </h1>
          <p className="font-body text-[16px] text-white/70 mb-10 leading-relaxed">
            A modern, paperless approach to university attendance. Real-time session tracking, secure passkeys, and instant analytics.
          </p>
          
          <div className="flex flex-col gap-4">
             <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md transition-all hover:bg-white/10 hover:border-white/20 group">
                <div className="w-12 h-12 rounded-xl bg-indigo-500/30 flex items-center justify-center text-indigo-200 group-hover:scale-110 transition-transform"><span className="material-symbols-outlined text-[24px]">check_circle</span></div>
                <div>
                  <div className="font-body-medium text-white font-medium">Real-time Live Board</div>
                  <div className="font-caption text-white/50 text-[12px] mt-0.5">Instant student presence synchronization</div>
                </div>
             </div>
             <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md transition-all hover:bg-white/10 hover:border-white/20 group">
                <div className="w-12 h-12 rounded-xl bg-purple-500/30 flex items-center justify-center text-purple-200 group-hover:scale-110 transition-transform"><span className="material-symbols-outlined text-[24px]">pin</span></div>
                <div>
                  <div className="font-body-medium text-white font-medium">Dynamic Passkeys</div>
                  <div className="font-caption text-white/50 text-[12px] mt-0.5">Secure, time-limited session codes</div>
                </div>
             </div>
          </div>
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
              Enter your credentials to access your dashboard. First-time users should use their assigned ERP ID as the password.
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
                <a href="#" className="font-caption text-caption text-primary font-medium hover:underline">Forgot?</a>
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
    </div>
  );
}
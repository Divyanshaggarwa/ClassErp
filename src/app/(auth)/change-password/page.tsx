"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Logo } from "@/components/ui/Logo";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (next.length < 8) return setErr("Password must be at least 8 characters.");
    if (next !== confirm) return setErr("Passwords do not match.");
    if (next === current) return setErr("New password must be different.");

    setLoading(true);
    const { error } = await supabaseBrowser.auth.updateUser({ password: next });
    if (error) { setLoading(false); return setErr(error.message); }

    const { data: { user } } = await supabaseBrowser.auth.getUser();
    await supabaseBrowser.from("students").update({ must_change_password: false }).eq("auth_user_id", user!.id);
    window.location.href = "/complete-profile";
  };

  return (
    <div className="min-h-screen bg-bg flex">
      {/* Left Panel */}
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-indigo-900 via-primary-container to-indigo-950 flex-col justify-between p-14 relative overflow-hidden text-white">
        <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-indigo-500/30 blur-[140px] rounded-full pointer-events-none"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-500/20 blur-[120px] rounded-full pointer-events-none"></div>
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff0a_1px,transparent_1px),linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_50%,#000_20%,transparent_100%)] pointer-events-none"></div>

        <div className="relative z-10"><Logo isWhite={true} /></div>

        <div className="relative z-10 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-white font-caption text-caption mb-8 backdrop-blur-md shadow-sm">
            <span className="material-symbols-outlined text-[16px]">shield_person</span> Account Security
          </div>
          <h1 className="font-display text-[42px] font-bold tracking-tight mb-5 leading-tight text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70">
            Secure your account.
          </h1>
          <p className="font-body text-[16px] text-white/70 mb-10 leading-relaxed">
            You are currently using a temporary password. For the security of your attendance records and personal data, you must create a new, secure password.
          </p>
        </div>

        <div className="relative z-10 font-caption text-white/40 flex items-center justify-between border-t border-white/10 pt-6">
          <span>© {new Date().getFullYear()} ClassERP Systems.</span>
          <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[16px]">shield_lock</span> 256-bit Encryption</span>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 relative bg-bg">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_60%,transparent_100%)] pointer-events-none"></div>

        <div className="w-full max-w-[440px] flex flex-col gap-6 bg-surface p-10 rounded-[24px] border border-border shadow-2xl shadow-surface-container-high/50 relative z-10">
          <div className="lg:hidden mb-2"><Logo /></div>

          <div className="flex flex-col gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-warning-soft text-warning font-caption text-caption w-fit mb-1 font-bold">
              Step 1 of 2
            </div>
            <h2 className="font-headline text-[28px] font-bold text-text tracking-tight">Set new password</h2>
            <p className="font-body-sm text-body-sm text-text-muted">Replace your temporary password before continuing.</p>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-caption text-caption text-text-muted font-bold uppercase tracking-wider">Current Password</span>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-text-muted text-[20px]">lock</span>
                <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required placeholder="Enter current password"
                  className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface-subtle border border-border text-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all" />
              </div>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-caption text-caption text-text-muted font-bold uppercase tracking-wider">New Password</span>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-text-muted text-[20px]">key</span>
                <input type="password" value={next} onChange={(e) => setNext(e.target.value)} required placeholder="Minimum 8 characters"
                  className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface-subtle border border-border text-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all" />
              </div>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-caption text-caption text-text-muted font-bold uppercase tracking-wider">Confirm Password</span>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-text-muted text-[20px]">verified_user</span>
                <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required placeholder="Confirm new password"
                  className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface-subtle border border-border text-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all" />
              </div>
            </label>

            {err && (
              <div className="px-4 py-3 rounded-xl bg-danger-soft border border-danger/20 text-danger flex items-start gap-3 animate-in fade-in slide-in-from-top-2 mt-2">
                <span className="material-symbols-outlined text-[20px]">error</span>
                <span className="font-body-sm text-body-sm mt-0.5 font-medium">{err}</span>
              </div>
            )}

            <button type="submit" disabled={loading}
              className="h-12 mt-4 rounded-xl bg-primary-container text-on-primary font-body-medium text-body-medium hover:bg-primary active:scale-[0.98] transition-all disabled:opacity-60 flex items-center justify-center gap-2 shadow-md shadow-primary/20">
              {loading ? <><span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span> Updating…</> : <>Update Password <span className="material-symbols-outlined text-[20px]">arrow_forward</span></>}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
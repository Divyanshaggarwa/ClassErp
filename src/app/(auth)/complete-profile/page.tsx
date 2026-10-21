"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Logo } from "@/components/ui/Logo";

type Student = {
  full_name: string;
  class_roll: number;
  erp_id: string;
  father_name: string | null;
  mobile: string | null;
  university_roll: string | null;
  email: string | null;
};

export default function CompleteProfilePage() {
  const router = useRouter();
  const [s, setS] = useState<Student | null>(null);
  const [father, setFather] = useState("");
  const [mobile, setMobile] = useState("");
  const [uniRoll, setUniRoll] = useState("");
  const [email, setEmail] = useState("");
  
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabaseBrowser.auth.getUser();
      if (!user) return router.push("/login");
      
      const { data } = await supabaseBrowser.from("students").select("*").eq("auth_user_id", user.id).single();
      if (data) {
        setS(data);
        setFather(data.father_name ?? "");
        setMobile(data.mobile ?? "");
        setUniRoll(data.university_roll ?? "");
        setEmail(data.email ?? "");
      }
    })();
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    
    if (!father.trim()) return setErr("Father's name is required.");
    if (!/^[0-9+\-\s]{10,15}$/.test(mobile)) return setErr("Enter a valid mobile number.");
    if (!uniRoll.trim()) return setErr("University roll number is required.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr("Enter a valid email address.");
    
    setLoading(true);
    
    const { data: { user } } = await supabaseBrowser.auth.getUser();
    const { error } = await supabaseBrowser.from("students").update({
        father_name: father.trim(),
        mobile: mobile.trim(),
        university_roll: uniRoll.trim(),
        email: email.trim() || null,
        profile_completed: true,
      }).eq("auth_user_id", user!.id);
      
    if (error) { 
      setLoading(false); 
      if (error.code === '23505' && error.message.includes('email')) return setErr("This email is already linked to another student.");
      return setErr(error.message); 
    }

    const { data: me } = await supabaseBrowser.from("students").select("is_cr").eq("auth_user_id", user!.id).single();
    
    // Hard redirect
    window.location.href = me?.is_cr ? "/cr/dashboard" : "/student/dashboard";
  };

  if (!s) {
    return <div className="min-h-screen bg-bg flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[32px]">progress_activity</span></div>;
  }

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
            <span className="material-symbols-outlined text-[16px]">badge</span> Student Identity
          </div>
          <h1 className="font-display text-[42px] font-bold tracking-tight mb-5 leading-tight text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70">
            Complete your profile.
          </h1>
          <p className="font-body text-[16px] text-white/70 mb-10 leading-relaxed">
            Ensure your details are accurate. These records will be used to generate official university attendance certificates and PDF exports.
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

        <div className="w-full max-w-[560px] flex flex-col gap-6 bg-surface p-8 sm:p-10 rounded-[24px] border border-border shadow-2xl shadow-surface-container-high/50 relative z-10">
          
          <div className="flex flex-col gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-success-soft text-success font-caption text-caption w-fit mb-1 font-bold">
              Step 2 of 2
            </div>
            <h2 className="font-headline text-[28px] font-bold text-text tracking-tight">Confirm details</h2>
          
          {/* ADD THIS NOTE */}
          <div className="flex items-start gap-2 p-3 mt-2 rounded-xl bg-warning-soft border border-warning/20 text-warning">
              <span className="material-symbols-outlined text-[18px]">info</span>
              <p className="font-body-sm text-[13px] leading-tight mt-0.5 font-medium">
                Please ensure all details are filled exactly as per your official university records. This data will be used for official reports.
              </p>
            </div>
          </div>
          {/* BOLDLY HIGHLIGHTED STUDENT INFO */}
          <div className="flex items-center gap-5 p-5 rounded-2xl bg-primary/5 border border-primary/10 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 blur-xl rounded-full translate-x-1/2 -translate-y-1/2"></div>
            <div className="w-16 h-16 rounded-full bg-primary-container text-on-primary flex items-center justify-center font-display text-[28px] font-bold shadow-md shadow-primary/20 relative z-10">
              {s.full_name.charAt(0)}
            </div>
            <div className="relative z-10">
              <div className="font-title text-[22px] text-text font-bold tracking-tight">{s.full_name}</div>
              <div className="flex items-center gap-3 mt-1.5">
                <span className="font-mono text-[13px] font-bold text-primary bg-primary/10 px-2.5 py-0.5 rounded-md border border-primary/20">Roll #{String(s.class_roll).padStart(2, '0')}</span>
                <span className="font-mono text-[13px] text-text-muted">ERP: {s.erp_id}</span>
              </div>
            </div>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4 mt-2">
            {/* Compact 2-Column Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-caption text-caption text-text-muted font-bold uppercase tracking-wider">Father's Name</span>
                <input value={father} onChange={(e) => setFather(e.target.value)} required placeholder="Enter name"
                  className="h-11 px-3 rounded-xl bg-surface-subtle border border-border text-body-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all" />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-caption text-caption text-text-muted font-bold uppercase tracking-wider">Mobile Number</span>
                <input value={mobile} onChange={(e) => setMobile(e.target.value)} inputMode="tel" required placeholder="10-digit number"
                  className="h-11 px-3 rounded-xl bg-surface-subtle border border-border text-body-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-caption text-caption text-text-muted font-bold uppercase tracking-wider">Personal Email</span>
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="student@gmail.com"
                  className="h-11 px-3 rounded-xl bg-surface-subtle border border-border text-body-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all" />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-caption text-caption text-text-muted font-bold uppercase tracking-wider">University Roll No</span>
                <input value={uniRoll} onChange={(e) => setUniRoll(e.target.value)} required placeholder="Enter Exam Roll No."
                  className="h-11 px-3 rounded-xl bg-surface-subtle border border-border text-body-sm font-mono focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all" />
              </label>
            </div>

            {err && (
              <div className="px-4 py-3 rounded-xl bg-danger-soft border border-danger/20 text-danger flex items-start gap-3 animate-in fade-in slide-in-from-top-2 mt-1">
                <span className="material-symbols-outlined text-[20px]">error</span>
                <span className="font-body-sm text-body-sm mt-0.5 font-medium">{err}</span>
              </div>
            )}

            <button type="submit" disabled={loading}
              className="h-12 mt-3 rounded-xl bg-primary-container text-on-primary font-body-medium text-body-medium hover:bg-primary active:scale-[0.98] transition-all disabled:opacity-60 flex items-center justify-center gap-2 shadow-md shadow-primary/20">
              {loading ? <><span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span> Saving…</> : <>Finish Setup <span className="material-symbols-outlined text-[20px]">check_circle</span></>}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
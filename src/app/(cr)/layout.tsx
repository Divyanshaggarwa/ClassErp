"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Logo } from "@/components/ui/Logo";
import type { Student } from "@/types/db";

const NAV_ITEMS = [
  { path: "/cr/dashboard", label: "Dashboard", icon: "dashboard" },
  { path: "/cr/start-session", label: "Start Session", icon: "play_circle" },
  { path: "/cr/live", label: "Live Session", icon: "sensors" },
  { path: "/cr/history", label: "History", icon: "history" },
  { path: "/cr/students", label: "Students", icon: "group" },
  { path: "/cr/vault", label: "Digital Vault", icon: "folder_shared" },
  { path: "/cr/forms", label: "Data Collection", icon: "assignment" },
  { path: "/cr/export-data", label: "Global Export", icon: "download_for_offline" },
  { path: "/cr/manage-students", label: "Master Database", icon: "storage" },
];

export default function CRLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Student | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    // Check local storage for theme preference on mount
    const savedTheme = localStorage.getItem("classerp-theme");
    if (savedTheme === "dark") {
      setIsDark(true);
      document.documentElement.classList.add("dark");
    } else {
      setIsDark(false);
      document.documentElement.classList.remove("dark");
    }

    (async () => {
      const { data: { user } } = await supabaseBrowser.auth.getUser();
      if (user) {
        const { data } = await supabaseBrowser.from("students").select("*").eq("auth_user_id", user.id).single();
        setMe(data);
      }
    })();
  }, []);

  // Close mobile menu on route change
  useEffect(() => { setIsMobileMenuOpen(false); }, [pathname]);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("classerp-theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("classerp-theme", "light");
    }
  };

  const handleLogout = async () => {
    await supabaseBrowser.auth.signOut();
    window.location.href = "/login";
  };

  const getBreadcrumb = () => {
    if (pathname.includes('/live/')) return 'Live Session';
    const parts = pathname.split('/').filter(Boolean);
    if (parts.length === 0) return 'Dashboard';
    return parts[parts.length - 1].split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };

  if (!me) return <div className="min-h-screen bg-bg flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[32px]">progress_activity</span></div>;

  return (
    <div className="min-h-screen bg-bg flex">
      
      {/* Mobile Backdrop */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-sm transition-opacity" onClick={() => setIsMobileMenuOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed left-0 top-0 h-full w-[260px] bg-surface border-r border-border z-50 flex flex-col justify-between transition-transform duration-300 ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="flex flex-col">
          <div className="h-[72px] px-6 flex items-center justify-between border-b border-border/60">
            <Logo />
            <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden text-text-muted hover:text-text">
               <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          
          <div className="p-4 mt-2">
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-surface-subtle/60 border border-border/60">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[18px]">badge</span>
              </div>
              <div className="flex flex-col">
                <span className="font-body-sm-medium text-text leading-tight">Roll #{String(me.class_roll).padStart(2, '0')}</span>
                <span className="font-caption text-text-muted mt-0.5">{me.erp_id}</span>
              </div>
            </div>
          </div>

          <nav className="flex flex-col gap-1 px-4 mt-2 overflow-y-auto max-h-[calc(100vh-250px)]">
            {NAV_ITEMS.map((item) => {
              const isActive = pathname.startsWith(item.path);
              return (
                <button key={item.path} onClick={() => router.push(item.path)} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 ${isActive ? "bg-primary text-on-primary font-body-sm-medium shadow-sm" : "text-text-muted hover:bg-surface-subtle hover:text-text font-body-sm"}`}>
                  <span className={`material-symbols-outlined text-[20px] ${isActive ? 'opacity-100' : 'opacity-70'}`}>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-border/60">
          <button onClick={handleLogout} className="flex items-center gap-3 px-3 py-2.5 w-full rounded-xl text-text-muted hover:bg-danger-soft hover:text-danger transition-colors font-body-sm group">
            <span className="material-symbols-outlined text-[20px] opacity-70 group-hover:opacity-100">logout</span>
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:pl-[260px] flex flex-col min-h-screen w-full">
        <header className="sticky top-0 h-[72px] bg-surface/90 backdrop-blur-xl border-b border-border/60 z-30 flex items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-3 md:gap-2 font-body-sm text-text-muted">
            <button onClick={() => setIsMobileMenuOpen(true)} className="md:hidden text-text p-1 bg-surface-subtle rounded-md">
               <span className="material-symbols-outlined text-[20px]">menu</span>
            </button>
            <span className="hover:text-text transition-colors cursor-pointer hidden sm:block">Class CS-A</span>
            <span className="material-symbols-outlined text-[16px] opacity-40 hidden sm:block">chevron_right</span>
            <span className="font-body-sm-medium text-text">{getBreadcrumb()}</span>
          </div>
          
          <div className="flex items-center gap-4">
            {/* FORCE REFRESH BUTTON */}
            <button 
              onClick={() => {
                router.refresh();
                window.location.reload();
              }} 
              className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:bg-surface-subtle transition-colors"
              title="Force Refresh Data"
            >
              <span className="material-symbols-outlined text-[20px]">refresh</span>
            </button>

            {/* DARK MODE TOGGLE */}
            <button onClick={toggleTheme} className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:bg-surface-subtle transition-colors">
              <span className="material-symbols-outlined text-[20px]">{isDark ? "light_mode" : "dark_mode"}</span>
            </button>
            
            <div className="h-6 w-px bg-border/80"></div>
            
            <div className="flex items-center gap-3">
              <span className="font-body-sm-medium text-text hidden sm:block">{me.full_name}</span>
              <div className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-title text-sm md:text-base">
                {me.full_name.charAt(0)}
              </div>
            </div>
          </div>
        </header>
        
        <main className="flex-1 p-4 md:p-8 max-w-[1400px] mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
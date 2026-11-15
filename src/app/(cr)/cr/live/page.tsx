"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function LiveSessionHub() {
  const router = useRouter();
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const { data, error: sessionsError } = await supabaseBrowser
          .from("sessions")
          .select("id, status, started_at, ends_at, subjects(name, code)")
          .eq("status", "live")
          .order("started_at", { ascending: false });
        if (sessionsError) throw sessionsError;

        const validLive = (data || []).filter(s => new Date(s.ends_at) > new Date());
        const sessionIds = validLive.map((session) => session.id);
        const { data: secrets, error: secretsError } = sessionIds.length > 0
          ? await supabaseBrowser.from("session_secrets").select("session_id, passkey").in("session_id", sessionIds)
          : { data: [], error: null };
        if (secretsError) throw secretsError;
        const passkeys = new Map((secrets || []).map((secret) => [secret.session_id, secret.passkey]));
        const sessionsWithPasskeys = validLive.map((session) => ({
          ...session,
          passkey: passkeys.get(session.id) ?? "",
        }));

        if (sessionsWithPasskeys.length === 1) {
          router.replace(`/cr/live/${sessionsWithPasskeys[0].id}`);
        } else {
          setSessions(sessionsWithPasskeys);
        }
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Could not load live sessions.");
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  if (loading) {
    return <div className="min-h-[60vh] flex items-center justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>;
  }

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-[28px] font-semibold text-text tracking-tight">Live Sessions</h1>
        <p className="text-base text-text-muted mt-1">Manage your active attendance sessions.</p>
      </div>
      {error && <div role="alert" className="rounded-xl border border-danger bg-danger-soft p-3 text-sm text-danger">{error}</div>}

      {sessions.length === 0 ? (
        <div className="p-16 rounded-2xl border border-border border-dashed bg-surface flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-full bg-surface-subtle flex items-center justify-center text-text-muted mb-4">
            <span className="material-symbols-outlined text-[32px]">sensors_off</span>
          </div>
          <h3 className="text-lg font-medium text-text mb-1">No Live Sessions</h3>
          <p className="text-sm text-text-muted mb-6 max-w-sm">There are currently no active attendance sessions running for your class.</p>
          <button onClick={() => router.push("/cr/start-session")} className="h-10 px-6 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-container transition-all shadow-sm">
            Start a Session
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sessions.map(session => (
            <div key={session.id} className="bg-surface rounded-xl border border-border shadow-sm p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> LIVE NOW
                  </span>
                  <span className="text-xs text-text-muted">{session.subjects?.code}</span>
                </div>
                <h3 className="text-lg font-semibold text-text">{session.subjects?.name}</h3>
                <div className="flex items-center gap-4 mt-3 text-sm text-text-muted">
                  <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[16px]">key</span> {session.passkey}</span>
                  <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[16px]">schedule</span> Ends {new Date(session.ends_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
              <button onClick={() => router.push(`/cr/live/${session.id}`)} className="mt-6 h-10 w-full rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-container transition-colors">
                Open Live Board
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, erpToEmail } from "@/lib/supabase";

export type UserRow = {
  id: string;
  erp_id: string;
  serial_no: number;
  name: string;
  role: "student" | "cr";
  must_change_password: boolean;
  profile_completed: boolean;
  first_login_at: string | null;
};

type AuthState = {
  session: Session | null;
  profile: UserRow | null;
  loading: boolean;
  profileError: string | null;
  signIn: (erpId: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

async function fetchProfile(userId?: string): Promise<UserRow | null> {
  let resolvedUserId = userId;
  if (!resolvedUserId) {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError) throw userError;
    if (!user) return null;
    resolvedUserId = user.id;
  }

  const { data, error } = await supabase
    .from("students")
    .select("id, erp_id, class_roll, full_name, is_cr, must_change_password, profile_completed, created_at")
    .eq("auth_user_id", resolvedUserId)
    .maybeSingle();

  if (error) throw new Error(`Database Error: ${error.message}`);
  if (!data) throw new Error("No student profile is linked to this account.");

  return {
    id: data.id,
    erp_id: data.erp_id,
    serial_no: data.class_roll,
    name: data.full_name,
    role: data.is_cr ? "cr" : "student",
    must_change_password: data.must_change_password,
    profile_completed: data.profile_completed,
    first_login_at: data.created_at,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const profileRequestId = useRef(0);

  const refreshProfile = useCallback(async () => {
    const requestId = ++profileRequestId.current;
    try {
      const nextProfile = await fetchProfile();
      if (requestId === profileRequestId.current) {
        setProfile(nextProfile);
        setProfileError(null);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not load your profile.";
      console.error("[AuthProvider] Could not refresh the account profile.", error);
      if (requestId === profileRequestId.current) setProfileError(message);
      throw error;
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadSession = async () => {
      const sessionRequestId = profileRequestId.current;
      let requestId = sessionRequestId;
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!active || sessionRequestId !== profileRequestId.current) return;
        setSession(data.session);
        if (data.session) {
          requestId = ++profileRequestId.current;
          const nextProfile = await fetchProfile(data.session.user.id);
          if (!active || requestId !== profileRequestId.current) return;
          setProfile(nextProfile);
          setProfileError(null);
        }
      } catch (error) {
        if (active && requestId === profileRequestId.current) {
          console.error("[AuthProvider] Could not load the signed-in account.", error);
          setProfileError(error instanceof Error ? error.message : "Could not load your account.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadSession();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      const requestId = ++profileRequestId.current;
      setSession(newSession);
      if (newSession) {
        setProfile(null);
        void fetchProfile(newSession.user.id).then((nextProfile) => {
          if (!active || requestId !== profileRequestId.current) return;
          setProfile(nextProfile);
          setProfileError(null);
        }).catch((error) => {
          if (!active || requestId !== profileRequestId.current) return;
          console.error("[AuthProvider] Could not load the signed-in profile.", error);
          setProfileError(error instanceof Error ? error.message : "Could not load your profile.");
        });
      } else {
        setProfile(null);
        setProfileError(null);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (erpId: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: erpToEmail(erpId),
      password,
    });
    if (error) throw error;
    await refreshProfile();
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    profileRequestId.current += 1;
    setSession(null);
    setProfile(null);
    setProfileError(null);
  };

  return (
    <Ctx.Provider value={{ session, profile, loading, signIn, signOut, refreshProfile, profileError }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
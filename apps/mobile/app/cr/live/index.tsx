import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";

type LiveSession = {
  id: string;
  started_at: string;
  ends_at: string;
  subjects: { name: string; code: string }[] | { name: string; code: string } | null;
};

export default function LiveSessionsScreen() {
  const router = useRouter();
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from("sessions")
      .select("id, started_at, ends_at, subjects(name, code)")
      .eq("status", "live")
      .order("started_at", { ascending: false });
    if (queryError) setError(queryError.message);
    else {
      setSessions((data ?? []).filter((session) => new Date(session.ends_at) > new Date()));
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadSessions(); }, [loadSessions]);
  useEffect(() => {
    const channel = supabase.channel("mobile-cr-live-sessions")
      .on("postgres_changes", { event: "*", schema: "public", table: "sessions" }, () => { void loadSessions(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadSessions]);

  return (
    <MobilePage title="Live Sessions" subtitle="Monitor attendance and manage sessions currently in progress.">
      {error && <Text className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</Text>}
      {loading ? <ActivityIndicator size="large" color="#4F46E5" /> : sessions.length === 0 ? (
        <EmptyState title="No live sessions" message="Start a session to see its live attendance board here." />
      ) : sessions.map((session) => (
        (() => {
          const subject = Array.isArray(session.subjects) ? session.subjects[0] : session.subjects;
          return (
            <Pressable
              key={session.id}
              onPress={() => router.push(`/cr/live/${session.id}`)}
              className="flex-row items-center gap-3 rounded-2xl border border-border bg-surface p-4"
            >
              <View className="h-11 w-11 items-center justify-center rounded-xl bg-success-soft">
                <MaterialIcons name="sensors" size={23} color="#16A34A" />
              </View>
              <View className="flex-1">
                <Text className="font-semibold text-text">{subject?.name ?? "Class session"}</Text>
                <Text className="mt-1 text-xs text-text-muted">{subject?.code} · Started {new Date(session.started_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Text>
              </View>
              <View className="flex-row items-center gap-1">
                <View className="h-2 w-2 rounded-full bg-success" />
                <Text className="text-xs font-semibold text-success">LIVE</Text>
              </View>
              <MaterialIcons name="chevron-right" size={22} color="#64748B" />
            </Pressable>
          );
        })()
      ))}
    </MobilePage>
  );
}

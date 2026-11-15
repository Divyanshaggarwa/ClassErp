import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { startLiveSession } from "@/lib/backend";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";

type Subject = { id: string; name: string; code: string; faculty: string | null };
type LiveSession = { id: string; ends_at: string };
const durations = [5, 10, 15, 20, 30, 45];

export default function StartSessionScreen() {
  const router = useRouter();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [duration, setDuration] = useState(15);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [liveSession, setLiveSession] = useState<LiveSession | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSetup = useCallback(async () => {
    setLoading(true);
    const [subjectResult, liveResult] = await Promise.all([
      supabase.from("subjects").select("id, name, code, faculty").order("code"),
      supabase.from("sessions")
        .select("id, ends_at")
        .eq("status", "live")
        .gt("ends_at", new Date().toISOString())
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    const loadError = subjectResult.error ?? liveResult.error;
    if (loadError) {
      setError(loadError.message);
    } else {
      const availableSubjects = (subjectResult.data ?? []) as Subject[];
      setSubjects(availableSubjects);
      setSelectedId((current) => current && availableSubjects.some((subject) => subject.id === current)
        ? current
        : availableSubjects[0]?.id ?? null);
      setLiveSession(liveResult.data);
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadSetup(); }, [loadSetup]);

  const handleStart = async () => {
    if (!selectedId || starting || liveSession) return;
    setError(null);
    setStarting(true);
    try {
      const sessionId = await startLiveSession(selectedId, duration);
      router.replace(`/cr/live/${sessionId}` as any);
    } catch (startError) {
      const message = startError instanceof Error ? startError.message : "Could not start the session.";
      await loadSetup();
      setError(message);
      setStarting(false);
    }
  };

  const selectedSubject = subjects.find((subject) => subject.id === selectedId);

  return (
    <MobilePage title="Start Attendance" subtitle="Choose a subject and set the attendance window for your class.">
      {error && (
        <View className="flex-row items-start gap-2 rounded-xl border border-danger/20 bg-danger-soft p-3">
          <MaterialIcons name="error-outline" size={19} color="#DC2626" />
          <Text className="flex-1 text-sm leading-5 text-danger">{error}</Text>
          <Pressable onPress={() => { void loadSetup(); }} accessibilityRole="button" accessibilityLabel="Retry loading session setup">
            <MaterialIcons name="refresh" size={20} color="#DC2626" />
          </Pressable>
        </View>
      )}

      {loading ? (
        <View className="items-center gap-3 rounded-2xl border border-border bg-surface py-10">
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text className="text-sm text-text-muted">Loading subjects...</Text>
        </View>
      ) : liveSession ? (
        <View className="items-center gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-5">
          <View className="h-12 w-12 items-center justify-center rounded-full bg-warning/10">
            <MaterialIcons name="sensors" size={25} color="#D97706" />
          </View>
          <Text className="text-center text-base font-semibold text-text">A session is already live</Text>
          <Text className="text-center text-sm text-text-muted">End the current session before starting another one.</Text>
          <Pressable onPress={() => router.push(`/cr/live/${liveSession.id}` as any)} className="h-11 flex-row items-center justify-center gap-2 rounded-xl bg-warning px-5">
            <Text className="font-semibold text-white">Open live board</Text>
            <MaterialIcons name="arrow-forward" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      ) : subjects.length === 0 ? (
        <EmptyState title="No subjects available" message="Ask your administrator to add the class subjects before starting attendance." />
      ) : (
        <>
          <View className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-bold uppercase tracking-wide text-text-muted">Choose subject</Text>
              <Text className="text-xs text-text-muted">{subjects.length} available</Text>
            </View>
            {subjects.map((subject) => {
              const isSelected = selectedId === subject.id;
              return (
                <Pressable
                  key={subject.id}
                  onPress={() => setSelectedId(subject.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  className={`flex-row items-center gap-3 rounded-2xl border p-4 ${isSelected ? "border-primary bg-primary/5" : "border-border bg-surface"}`}
                >
                  <View className={`h-11 w-11 items-center justify-center rounded-xl ${isSelected ? "bg-primary" : "bg-surface-subtle"}`}>
                    <MaterialIcons name="menu-book" size={22} color={isSelected ? "#FFFFFF" : "#64748B"} />
                  </View>
                  <View className="flex-1">
                    <Text className={`font-semibold ${isSelected ? "text-primary" : "text-text"}`}>{subject.name}</Text>
                    <Text className="mt-1 text-xs text-text-muted">{subject.code}{subject.faculty ? ` · ${subject.faculty}` : ""}</Text>
                  </View>
                  <MaterialIcons name={isSelected ? "check-circle" : "radio-button-unchecked"} size={22} color={isSelected ? "#4F46E5" : "#94A3B8"} />
                </Pressable>
              );
            })}
          </View>

          <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
            <View className="flex-row items-center justify-between">
              <View>
                <Text className="font-semibold text-text">Session duration</Text>
                <Text className="mt-1 text-xs text-text-muted">Students can join before time expires.</Text>
              </View>
              <View className="rounded-lg bg-primary/10 px-3 py-1.5">
                <Text className="font-bold text-primary">{duration} min</Text>
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {durations.map((minutes) => {
                const active = duration === minutes;
                return (
                  <Pressable key={minutes} onPress={() => setDuration(minutes)} className={`min-w-14 items-center rounded-lg border px-3 py-2.5 ${active ? "border-primary bg-primary" : "border-border bg-surface-subtle"}`}>
                    <Text className={`text-sm font-semibold ${active ? "text-white" : "text-text-muted"}`}>{minutes}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-success-soft">
                <MaterialIcons name="verified-user" size={21} color="#16A34A" />
              </View>
              <View className="flex-1">
                <Text className="font-semibold text-text">Ready to start</Text>
                <Text className="mt-1 text-xs text-text-muted">{selectedSubject ? `${selectedSubject.name} · ${duration} minutes` : "Select a subject to continue"}</Text>
              </View>
            </View>
            <Text className="text-xs leading-5 text-text-muted">Starting creates a live attendance board and a six-digit code for your students.</Text>
            <Pressable
              onPress={() => { void handleStart(); }}
              disabled={!selectedSubject || starting}
              className="h-12 flex-row items-center justify-center gap-2 rounded-xl bg-primary disabled:opacity-50"
            >
              {starting ? <ActivityIndicator color="#FFFFFF" /> : <MaterialIcons name="play-circle-outline" size={21} color="#FFFFFF" />}
              <Text className="font-semibold text-white">{starting ? "Starting session..." : "Start live session"}</Text>
            </Pressable>
          </View>
        </>
      )}
    </MobilePage>
  );
}

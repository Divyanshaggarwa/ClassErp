import { useEffect, useState, useCallback } from "react";
import { View, Text, ScrollView, Pressable, ActivityIndicator, TextInput, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { endLiveSession, extendLiveSession, loadLiveSession, LiveRosterStudent, LiveSession, updateAttendanceStatus } from "@/lib/backend";
import { supabase } from "@/lib/supabase";
import { MaterialIcons } from "@expo/vector-icons";
import { useAuth } from "@/providers/AuthProvider";

export default function LiveBoardScreen() {
  const { id: routeId } = useLocalSearchParams<{ id: string }>();
  const id = routeId;
  const router = useRouter();
  const { profile } = useAuth();
  
  const [session, setSession] = useState<LiveSession | null>(null);
  const [roster, setRoster] = useState<LiveRosterStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<string>("00:00");
  const [activeTab, setActiveTab] = useState<"present" | "absent">("present");
  const [search, setSearch] = useState("");

  const fetchSessionData = useCallback(async () => {
    try {
      setError(null);
      const data = await loadLiveSession(id);
      setSession(data.session);
      setRoster(data.students ?? []);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Could not load this session.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchSessionData(); }, [fetchSessionData]);

  useEffect(() => {
    const channel = supabase.channel(`board:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance', filter: `session_id=eq.${id}` }, () => {
        void fetchSessionData();
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [fetchSessionData, id]);

  useEffect(() => {
    if (!session) return;
    const interval = setInterval(() => {
      const diff = new Date(session.ends_at).getTime() - new Date().getTime();
      if (diff <= 0) {
        setTimeLeft("00:00");
        clearInterval(interval);
      } else {
        const mins = Math.floor(diff / 60000);
        const secs = Math.floor((diff % 60000) / 1000);
        setTimeLeft(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [session]);

  const endSession = async () => {
    setActionLoading(true);
    try {
      await endLiveSession(id);
      router.replace("/cr/dashboard" as any);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Could not end session.");
      setActionLoading(false);
    }
  };

  const handleEndSession = () => {
    Alert.alert("End Session", "Are you sure you want to end this session?", [
      { text: "Cancel", style: "cancel" },
      { text: "End", style: "destructive", onPress: () => { void endSession(); } },
    ]);
  };

  const handleExtend = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const newEndsAt = await extendLiveSession(id, 5);
      setSession((current) => current ? { ...current, ends_at: newEndsAt } : current);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Could not extend session.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleOverride = async (studentId: string, currentlyPresent: boolean) => {
    setError(null);
    setSavingStudentId(studentId);
    const status = currentlyPresent ? "absent" : "present";
    setRoster((current) => current.map((student) => student.id === studentId
      ? { ...student, attendance: [{ status }] }
      : student
    ));
    try {
      await updateAttendanceStatus(id, studentId, status);
    } catch (actionError) {
      const message = actionError instanceof Error ? actionError.message : "Could not update attendance.";
      await fetchSessionData();
      setError(message);
    } finally {
      setSavingStudentId(null);
    }
  };

  if (loading) return <View className="flex-1 bg-bg items-center justify-center"><ActivityIndicator size="large" color="#4F46E5" /></View>;
  if (!session) {
    return (
      <SafeAreaView edges={["bottom"]} className="flex-1 bg-bg items-center justify-center p-6">
        <Text className="mb-4 text-center text-danger">{error ?? "Session not found."}</Text>
        <Pressable onPress={() => router.back()} className="rounded-xl bg-primary px-5 py-3">
          <Text className="font-semibold text-on-primary">Go back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const isLive = session.status === "live" && new Date(session.ends_at) > new Date();
  const myRecord = roster.find((student) => student.id === profile?.id);
  const isMePresent = myRecord?.attendance[0]?.status === "present" || myRecord?.attendance[0]?.status === "late";

  const displayRoster = roster.filter(r => {
    const isPresent = r.attendance?.[0]?.status === "present" || r.attendance?.[0]?.status === "late";
    const matchesTab = activeTab === "present" ? isPresent : !isPresent;
    const term = search.trim().toLowerCase();
    const matchesSearch = r.full_name.toLowerCase().includes(term) || r.erp_id.toLowerCase().includes(term);
    return matchesTab && matchesSearch;
  });

  const presentCount = roster.filter(r => r.attendance?.[0]?.status === "present" || r.attendance?.[0]?.status === "late").length;
  const absentCount = roster.length - presentCount;

  return (
    <SafeAreaView edges={["bottom"]} className="flex-1 bg-bg">
      {/* Header */}
      <View className="bg-surface border-b border-border p-4">
        <View className="flex-row justify-between items-start mb-4">
          <View>
            <View className="flex-row items-center gap-2 mb-1">
              {isLive ? (
                <View className="bg-success-soft px-2 py-0.5 rounded-full flex-row items-center gap-1">
                  <View className="w-1.5 h-1.5 rounded-full bg-success" />
                  <Text className="text-success text-[10px] font-bold">LIVE</Text>
                </View>
              ) : (
                <View className="bg-surface-subtle px-2 py-0.5 rounded-full">
                  <Text className="text-text-muted text-[10px] font-bold">ENDED</Text>
                </View>
              )}
              <Text className="text-text-muted text-xs font-mono">{session.subjects?.code}</Text>
            </View>
            <Text className="text-2xl font-bold text-text">{session.subjects?.name}</Text>
          </View>
          
          {isLive && (
            <View className="items-center bg-surface-subtle px-3 py-1.5 rounded-xl border border-border">
              <Text className="text-[20px] font-bold text-primary">{timeLeft}</Text>
              <Text className="text-[10px] text-text-muted">Left</Text>
            </View>
          )}
        </View>

        {error && (
          <View className="mx-4 mt-3 rounded-xl border border-danger bg-danger-soft p-3">
            <Text className="text-sm text-danger">{error}</Text>
          </View>
        )}

        {/* Passkey Display */}
        {isLive && (
          <View className="bg-surface-subtle rounded-xl p-3 flex-row justify-between items-center border border-border">
            <View>
              <Text className="text-xs text-text-muted mb-1">Active Passkey</Text>
              <Text className="text-2xl font-mono font-bold text-primary" style={{ letterSpacing: 4 }}>{session.passkey}</Text>
            </View>
            <MaterialIcons name="visibility" size={24} color="#4F46E5" />
          </View>
        )}
      </View>

      {/* Tabs & Search */}
      <View className="p-4 bg-surface">
        <View className="flex-row bg-surface-subtle p-1 rounded-xl mb-3">
          <Pressable onPress={() => setActiveTab("present")} className={`flex-1 py-2 rounded-lg items-center ${activeTab === 'present' ? 'bg-surface shadow-sm' : ''}`}>
            <Text className={`font-semibold ${activeTab === 'present' ? 'text-success' : 'text-text-muted'}`}>Present ({presentCount})</Text>
          </Pressable>
          <Pressable onPress={() => setActiveTab("absent")} className={`flex-1 py-2 rounded-lg items-center ${activeTab === 'absent' ? 'bg-surface shadow-sm' : ''}`}>
            <Text className={`font-semibold ${activeTab === 'absent' ? 'text-danger' : 'text-text-muted'}`}>Absent ({absentCount})</Text>
          </Pressable>
        </View>

        <View className="flex-row items-center bg-surface-subtle rounded-lg px-3 h-10 border border-border">
          <MaterialIcons name="search" size={20} color="#475569" />
          <TextInput 
            placeholder="Search name or ERP ID..." 
            value={search}
            onChangeText={setSearch}
            className="flex-1 ml-2 text-text"
            placeholderTextColor="#9AA6D1"
          />
        </View>
        {isLive && profile?.role === "cr" && myRecord && !isMePresent && (
          <Pressable
            onPress={() => { void handleOverride(myRecord.id, false); }}
            disabled={savingStudentId !== null}
            className="mt-3 h-10 flex-row items-center justify-center gap-2 rounded-lg bg-success"
          >
            <MaterialIcons name="how-to-reg" size={18} color="#FFFFFF" />
            <Text className="font-semibold text-white">{savingStudentId === myRecord.id ? "Saving…" : "Mark me present"}</Text>
          </Pressable>
        )}
      </View>

      {/* Roster List */}
      <ScrollView className="flex-1 px-4">
        {displayRoster.map((student, idx) => {
          const isPresent = student.attendance?.[0]?.status === "present" || student.attendance?.[0]?.status === "late";
          return (
            <View key={student.id || idx} className="flex-row items-center justify-between py-3 border-b border-border">
              <View className="flex-row items-center gap-3">
                <View className="w-8 h-8 rounded-full bg-surface-subtle items-center justify-center border border-border">
                  <Text className="text-text-muted text-xs font-bold">{student.class_roll}</Text>
                </View>
                <View>
                  <Text className="text-text font-medium">{student.full_name}</Text>
                  <Text className="text-text-muted text-xs font-mono">{student.erp_id}</Text>
                </View>
              </View>
              
              <Pressable 
                onPress={() => handleOverride(student.id, isPresent)}
                disabled={savingStudentId !== null}
                className={`px-3 py-1.5 rounded-lg border ${isPresent ? 'border-danger bg-danger-soft' : 'border-success bg-success-soft'}`}
              >
                <Text className={`text-xs font-semibold ${isPresent ? 'text-danger' : 'text-success'}`}>
                  {isPresent ? "Mark Absent" : "Mark Present"}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>

      {/* Controls */}
      {isLive && (
        <View className="p-4 bg-surface border-t border-border flex-row gap-3">
          <Pressable onPress={handleEndSession} disabled={actionLoading} className="flex-1 h-12 rounded-xl bg-danger-soft border border-danger items-center justify-center">
            <Text className="text-danger font-semibold">End Session</Text>
          </Pressable>
          <Pressable onPress={handleExtend} disabled={actionLoading} className="flex-1 h-12 rounded-xl bg-surface-subtle border border-border items-center justify-center">
            <Text className="text-text font-semibold">{actionLoading ? "Saving…" : "+5 Min"}</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}
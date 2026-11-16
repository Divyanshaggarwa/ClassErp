import { useCallback, useEffect, useState } from "react";
import { View, Text, ScrollView, ActivityIndicator, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";

type Announcement = {
  id: string;
  title: string;
  message: string;
  is_emergency: boolean;
  created_at: string;
  cr_name: string;
};

export default function StudentAnnouncements() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const { data, error: queryError } = await supabase
        .from("announcement_feed")
        .select("id, title, message, is_emergency, created_at, cr_name")
        .order("created_at", { ascending: false });
      if (queryError) throw queryError;
      setAnnouncements((data ?? []) as Announcement[]);
    } catch (loadError) {
      console.error("[StudentAnnouncements] Could not load announcements.", loadError);
      setError(loadError instanceof Error ? loadError.message : "Could not load announcements.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
    const channel = supabase.channel("public:announcements")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "announcements" }, () => { void loadData(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadData]);

  if (loading) return <View className="flex-1 bg-bg items-center justify-center"><ActivityIndicator size="large" color="#4F46E5" /></View>;

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="p-4" contentContainerStyle={{ gap: 16, paddingBottom: 40 }}>
        <Text className="text-2xl font-bold text-text">Announcements</Text>

        {error && (
          <View className="gap-2 rounded-xl border border-danger/20 bg-danger-soft p-3">
            <Text className="text-sm text-danger">{error}</Text>
            <Pressable onPress={() => { void loadData(); }} accessibilityRole="button">
              <Text className="font-semibold text-danger">Retry</Text>
            </Pressable>
          </View>
        )}

        {announcements.length === 0 && !error && <Text className="text-text-muted text-center mt-10">No announcements yet.</Text>}

        {announcements.map((item) => {
          const isEmergency = item.is_emergency;
          return (
            <View
              key={item.id}
              className={`p-4 rounded-2xl border ${
                isEmergency
                  ? 'bg-danger-soft border-danger'
                  : 'bg-surface border-border'
              }`}
            >
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center gap-2">
                  {isEmergency && <MaterialIcons name="warning" size={20} style={{ color: "#DC2626" }} />}
                  <Text className={`text-lg font-bold ${isEmergency ? 'text-danger' : 'text-text'}`}>
                    {item.title}
                  </Text>
                </View>
                <Text className={`text-xs ${isEmergency ? 'text-danger font-bold' : 'text-text-muted'}`}>
                  {new Date(item.created_at).toLocaleDateString()}
                </Text>
              </View>

              <Text className={`text-base mb-3 ${isEmergency ? 'text-danger' : 'text-text'}`}>
                {item.message}
              </Text>
              <Text className={`text-xs mt-2 ${isEmergency ? 'text-danger font-semibold' : 'text-text-muted'}`}>
                Posted by {item.cr_name || "CR"}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
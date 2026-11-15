import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";
import { supabase } from "@/lib/supabase";

type Announcement = {
  id: string;
  title: string;
  message: string;
  is_emergency: boolean;
  created_at: string;
  cr_name: string;
};

export default function StudentAnnouncementsScreen() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnnouncements = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from("announcement_feed")
      .select("id, title, message, is_emergency, created_at, cr_name")
      .order("created_at", { ascending: false });
    if (queryError) setError(queryError.message);
    else {
      setAnnouncements((data ?? []) as Announcement[]);
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadAnnouncements(); }, [loadAnnouncements]);

  useEffect(() => {
    const channel = supabase.channel("student-announcements")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "announcements",
      }, () => { void loadAnnouncements(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadAnnouncements]);

  return (
    <MobilePage title="Announcements" subtitle="Important updates and emergency alerts from your CR.">
      {error && (
        <View className="gap-2 rounded-xl border border-danger bg-danger-soft p-3">
          <Text className="text-sm text-danger">{error}</Text>
          <Pressable onPress={() => { void loadAnnouncements(); }}>
            <Text className="font-semibold text-danger">Try again</Text>
          </Pressable>
        </View>
      )}
      {loading ? <ActivityIndicator size="large" color="#4F46E5" /> : announcements.length === 0 ? (
        <EmptyState title="No announcements" message="New updates from your CR will appear here." />
      ) : announcements.map((announcement) => (
        <View
          key={announcement.id}
          className={`gap-3 rounded-2xl border p-4 ${announcement.is_emergency ? "border-danger bg-danger-soft" : "border-border bg-surface"}`}
        >
          <View className="flex-row items-start gap-3">
            {announcement.is_emergency && (
              <MaterialIcons name="warning" size={22} color="#DC2626" />
            )}
            <View className="flex-1 gap-1">
              <Text className={`text-base font-bold ${announcement.is_emergency ? "text-danger" : "text-text"}`}>
                {announcement.is_emergency ? "EMERGENCY: " : ""}{announcement.title}
              </Text>
              <Text className={`text-sm leading-5 ${announcement.is_emergency ? "font-semibold text-danger" : "text-text"}`}>
                {announcement.message}
              </Text>
            </View>
          </View>
          <Text className={`text-xs ${announcement.is_emergency ? "text-danger" : "text-text-muted"}`}>
            {announcement.cr_name} · {new Date(announcement.created_at).toLocaleString()}
          </Text>
        </View>
      ))}
    </MobilePage>
  );
}

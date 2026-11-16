import { useState } from "react";
import { View, Text, TextInput, Pressable, Switch, ScrollView, Alert, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

export default function CRAnnouncements() {
  const { profile } = useAuth();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [isEmergency, setIsEmergency] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    if (!title.trim() || !message.trim()) return Alert.alert("Error", "Title and message are required.");
    if (!profile) return Alert.alert("Error", "Your account profile is not available. Please sign in again.");
    setLoading(true);

    try {
      const { error } = await supabase.from("announcements").insert({
        title: title.trim(),
        message: message.trim(),
        is_emergency: isEmergency,
        created_by: profile.id,
      });

      if (error) throw error;

      Alert.alert("Success", "Announcement sent!");
      setTitle("");
      setMessage("");
      setIsEmergency(false);
    } catch (error) {
      console.error("[CRAnnouncements] Could not publish announcement.", error);
      Alert.alert("Error", error instanceof Error ? error.message : "Could not publish the announcement.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="p-4" contentContainerStyle={{ gap: 16 }}>
        <Text className="text-2xl font-bold text-text">Create Announcement</Text>

        <View className="bg-surface p-4 rounded-xl border border-border gap-4">
          <View className="gap-1">
            <Text className="text-xs font-bold text-text-muted uppercase">Title</Text>
            <TextInput value={title} onChangeText={setTitle} placeholder="E.g., Exam Postponed" placeholderTextColor="#94A3B8" className="h-11 bg-surface-subtle border border-border rounded-lg px-3 text-text" />
          </View>

          <View className="gap-1">
            <Text className="text-xs font-bold text-text-muted uppercase">Message</Text>
            <TextInput value={message} onChangeText={setMessage} multiline numberOfLines={4} placeholder="Type your message here..." placeholderTextColor="#94A3B8" className="min-h-[100px] bg-surface-subtle border border-border rounded-lg p-3 text-text" />
          </View>

          <View className="flex-row items-center justify-between bg-danger-soft p-3 rounded-lg border border-danger mt-2">
            <View className="flex-1 pr-4">
              <Text className="font-bold text-danger">Emergency Alert?</Text>
              <Text className="text-xs text-danger mt-0.5">Marks this announcement as an emergency for students.</Text>
            </View>
            <Switch value={isEmergency} onValueChange={setIsEmergency} trackColor={{ true: "#DC2626" }} />
          </View>

          <Pressable onPress={handleSend} disabled={loading} className="h-12 bg-primary rounded-xl items-center justify-center mt-2">
            {loading ? <ActivityIndicator color="#FFF" /> : <Text className="text-white font-bold">Push Announcement</Text>}
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
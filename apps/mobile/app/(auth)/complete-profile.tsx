import { useState } from "react";
import { View, Text, ScrollView, Pressable, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { MaterialIcons } from "@expo/vector-icons";

export default function CompleteProfileScreen() {
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();

  const [father, setFather] = useState("");
  const [mobile, setMobile] = useState("");
  const [uniRoll, setUniRoll] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setErr(null);
    if (!father.trim()) return setErr("Father's name is required.");
    if (!/^[0-9+\-\s]{10,15}$/.test(mobile)) return setErr("Enter a valid mobile number.");
    if (!uniRoll.trim()) return setErr("University roll number is required.");
    setLoading(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Please sign in again to complete your profile.");

      const { error } = await supabase.from("students").update({
        father_name: father.trim(),
        mobile: mobile.trim(),
        university_roll: uniRoll.trim(),
        profile_completed: true,
      }).eq("auth_user_id", user.id);
      if (error) throw error;

      await refreshProfile();
      router.replace("/");
    } catch (saveError) {
      setErr(saveError instanceof Error ? saveError.message : "Could not save your profile.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView contentContainerStyle={{ padding: 24 }}>
        <View className="bg-surface p-6 rounded-[24px] border border-border shadow-sm flex-col gap-6">
          
          <View>
            <View className="px-3 py-1 rounded-full bg-success-soft w-fit mb-2">
              <Text className="text-success font-bold text-[11px]">Step 2 of 2</Text>
            </View>
            <Text className="text-[28px] font-bold text-text">Confirm details</Text>
            <View className="flex-row items-start gap-2 p-3 mt-3 rounded-xl bg-warning-soft border border-warning/20">
              <MaterialIcons name="info-outline" size={18} color="#D97706" />
              <Text className="text-warning text-[13px] leading-tight flex-1 mt-0.5 font-medium">
                Please ensure all details are filled exactly as per your official university records.
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-4 p-4 rounded-2xl bg-primary/5 border border-primary/10">
            <View className="w-14 h-14 rounded-full bg-primary items-center justify-center shadow-sm">
              <Text className="text-on-primary text-[24px] font-bold">{profile?.name?.charAt(0)}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-[20px] text-text font-bold tracking-tight">{profile?.name}</Text>
              <View className="flex-row items-center gap-3 mt-1.5 flex-wrap">
                <Text className="text-[13px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md">Roll #{String(profile?.serial_no).padStart(2, '0')}</Text>
                <Text className="text-[13px] text-text-muted font-mono">ERP: {profile?.erp_id}</Text>
              </View>
            </View>
          </View>

          {err && (
            <View className="px-4 py-3 rounded-xl bg-danger-soft border border-danger/20 flex-row items-center gap-2">
              <MaterialIcons name="error-outline" size={20} color="#DC2626" />
              <Text className="text-danger text-sm font-medium">{err}</Text>
            </View>
          )}

          <View className="gap-4">
            <View className="gap-1.5">
              <Text className="text-[11px] text-text-muted font-bold uppercase tracking-wider">Father's Name</Text>
              <TextInput value={father} onChangeText={setFather} placeholder="Enter name" className="h-11 px-3 rounded-xl bg-surface-subtle border border-border text-text" />
            </View>

            <View className="gap-1.5">
              <Text className="text-[11px] text-text-muted font-bold uppercase tracking-wider">Mobile Number</Text>
              <TextInput value={mobile} onChangeText={setMobile} keyboardType="phone-pad" placeholder="10-digit number" className="h-11 px-3 rounded-xl bg-surface-subtle border border-border text-text" />
            </View>

            <View className="gap-1.5">
              <Text className="text-[11px] text-text-muted font-bold uppercase tracking-wider">University Roll No</Text>
              <TextInput value={uniRoll} onChangeText={setUniRoll} placeholder="Enter Exam Roll No." className="h-11 px-3 rounded-xl bg-surface-subtle border border-border text-text font-mono" />
            </View>

            <Pressable onPress={submit} disabled={loading} className="h-12 mt-3 rounded-xl bg-primary items-center justify-center flex-row gap-2 shadow-sm disabled:opacity-60">
              <Text className="text-on-primary font-medium">{loading ? "Saving…" : "Finish Setup"}</Text>
              {!loading && <MaterialIcons name="check-circle" size={20} color="#FFFFFF" />}
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
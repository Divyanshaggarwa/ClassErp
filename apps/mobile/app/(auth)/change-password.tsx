import { useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { erpToEmail, supabase } from "@/lib/supabase";
import { MaterialIcons } from "@expo/vector-icons";

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setErr(null);
    if (!current) return setErr("Enter your current password.");
    if (next.length < 8) return setErr("Password must be at least 8 characters.");
    if (next !== confirm) return setErr("Passwords do not match.");
    if (next === current) return setErr("New password must be different.");

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) throw new Error("Please sign in again before changing your password.");
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: erpToEmail(user.email.split("@")[0]),
        password: current,
      });
      if (verifyError) throw new Error("Current password is incorrect.");

      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) throw error;
      
      const { error: profileError } = await supabase.from("students").update({ must_change_password: false }).eq("auth_user_id", user.id);
      if (profileError) throw profileError;
      
      await refreshProfile();
      router.replace("/");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not update your password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView contentContainerStyle={{ padding: 24 }}>
        <View className="bg-surface p-6 rounded-[24px] border border-border shadow-sm flex-col gap-6">
          
          <View>
            <View className="px-3 py-1 rounded-full bg-warning-soft w-fit mb-2">
              <Text className="text-warning font-bold text-[11px]">Step 1 of 2</Text>
            </View>
            <Text className="text-[28px] font-bold text-text">Set new password</Text>
            <Text className="text-sm text-text-muted mt-1">Replace your temporary password before continuing.</Text>
          </View>

          {err && (
            <View className="px-4 py-3 rounded-xl bg-danger-soft border border-danger/20 flex-row items-center gap-2">
              <MaterialIcons name="error-outline" size={20} color="#DC2626" />
              <Text className="text-danger text-sm font-medium">{err}</Text>
            </View>
          )}

          <View className="gap-4">
            {[{ label: "Current Password", val: current, set: setCurrent, icon: "lock" },
              { label: "New Password", val: next, set: setNext, icon: "key" },
              { label: "Confirm Password", val: confirm, set: setConfirm, icon: "verified-user" }
            ].map((field, idx) => (
              <View key={idx} className="gap-1.5">
                <Text className="text-[11px] text-text-muted font-bold uppercase tracking-wider">{field.label}</Text>
                <View className="relative justify-center">
                  <View className="absolute left-4 z-10"><MaterialIcons name={field.icon as any} size={20} color="#475569" /></View>
                  <TextInput
                    value={field.val}
                    onChangeText={field.set}
                    secureTextEntry
                    className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface-subtle border border-border text-text"
                  />
                </View>
              </View>
            ))}

            <Pressable onPress={submit} disabled={loading} className="h-12 mt-4 rounded-xl bg-primary items-center justify-center flex-row gap-2 shadow-sm disabled:opacity-60">
              <Text className="text-on-primary font-medium">{loading ? "Updating…" : "Update Password"}</Text>
              {!loading && <MaterialIcons name="arrow-forward" size={20} color="#FFFFFF" />}
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
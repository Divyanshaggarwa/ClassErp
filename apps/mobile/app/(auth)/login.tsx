import { useState } from "react";
import { View, Text, TextInput, Pressable, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { Logo } from "@/components/ui/Logo";
import { MaterialIcons } from "@expo/vector-icons";

export default function LoginScreen() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [pwd, setPwd] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setErr(null);
    setLoading(true);
    try {
      await signIn(identifier.trim(), pwd);
      router.replace("/");
    } catch (error: any) {
      setErr(error.message === "Invalid login credentials" 
        ? "Invalid ERP ID or password. (Note: Initial password is your ERP ID)." 
        : error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} className="p-6">
          
          {/* Mobile Branding Header (Replaces Left Panel) */}
          <View className="bg-primary-container rounded-[24px] p-6 mb-8 overflow-hidden relative">
            <View className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/30 blur-2xl rounded-full translate-x-1/2 -translate-y-1/2" />
            <Logo isWhite={true} />
            <Text className="text-white text-[24px] font-bold mt-6 mb-2">Calm, trustworthy attendance.</Text>
            <Text className="text-white/70 text-sm">A modern, paperless approach to university attendance.</Text>
          </View>

          {/* Form Container */}
          <View className="bg-surface p-6 rounded-[24px] border border-border shadow-sm flex-col gap-6">
            <View>
              <Text className="text-[28px] font-bold text-text">Welcome back</Text>
              <Text className="text-sm text-text-muted mt-1">Enter your credentials to access your dashboard.</Text>
            </View>

            {err && (
              <View className="px-4 py-3 rounded-xl bg-danger-soft border border-danger/20 flex-row items-start gap-2">
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text className="text-danger text-sm font-medium flex-1">{err}</Text>
              </View>
            )}

            <View className="gap-4">
              <View className="gap-1.5">
                <Text className="text-[11px] text-text-muted font-bold uppercase tracking-wider">ERP ID</Text>
                <View className="relative justify-center">
                  <View className="absolute left-4 z-10"><MaterialIcons name="badge" size={20} color="#475569" /></View>
                  <TextInput
                    value={identifier}
                    onChangeText={setIdentifier}
                    placeholder="E.g. 26101000"
                    placeholderTextColor="#9AA6D1"
                    className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface-subtle border border-border text-text font-mono"
                  />
                </View>
              </View>

              <View className="gap-1.5">
                <View className="flex-row justify-between items-center">
                  <Text className="text-[11px] text-text-muted font-bold uppercase tracking-wider">Password</Text>
                  <Pressable onPress={() => router.push("/(auth)/forgot-password" as any)}>
                    <Text className="text-xs font-semibold text-primary">Forgot password?</Text>
                  </Pressable>
                </View>
                <View className="relative justify-center">
                  <View className="absolute left-4 z-10"><MaterialIcons name="lock" size={20} color="#475569" /></View>
                  <TextInput
                    value={pwd}
                    onChangeText={setPwd}
                    secureTextEntry
                    placeholder="Password"
                    placeholderTextColor="#9AA6D1"
                    className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface-subtle border border-border text-text"
                  />
                </View>
              </View>

              <Pressable
                onPress={submit}
                disabled={loading}
                className="h-12 mt-2 rounded-xl bg-primary items-center justify-center flex-row gap-2 shadow-sm disabled:opacity-60"
              >
                <Text className="text-on-primary font-medium text-[15px]">
                  {loading ? "Signing in…" : "Sign in"}
                </Text>
                {!loading && <MaterialIcons name="arrow-forward" size={20} color="#FFFFFF" />}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
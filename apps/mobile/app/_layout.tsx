import "../global.css";
import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { AuthProvider, useAuth } from "@/providers/AuthProvider";
import { queryClient } from "@/lib/queryClient";
import { nextRoute } from "@/lib/routing";
import { usePushNotifications } from "@/hooks/usePushNotifications";

function Guard({ children }: { children: React.ReactNode }) {
  const { loading, session, profile, profileError, refreshProfile } = useAuth();
  usePushNotifications(session?.user.id);
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === "(auth)";
    const inStudentGroup = segments[0] === "student"; // Updated
    const inCrGroup = segments[0] === "cr";           // Updated

    if (!session && !inAuthGroup) {
      router.replace("/(auth)/login");
      return;
    }

    if (session && profile) {
      const onLogin = segments[1] === "login";
      const onChangePw = segments[1] === "change-password";
      const onProfile = segments[1] === "complete-profile";

      // 1. Force Onboarding
      if (profile.must_change_password && !onChangePw) {
        router.replace("/(auth)/change-password");
        return;
      }
      if (!profile.must_change_password && !profile.profile_completed && !onProfile) {
        router.replace("/(auth)/complete-profile");
        return;
      }

      // 2. Prevent going back to auth
      if (profile.profile_completed && (onLogin || onChangePw || onProfile)) {
        router.replace(nextRoute(profile) as any);
        return;
      }

      // 3. Strict Role Security
      if (profile.profile_completed) {
        if (profile.role === "cr" && inStudentGroup) {
          router.replace("/cr/dashboard");
        }
        if (profile.role === "student" && inCrGroup) {
          router.replace("/student/dashboard");
        }
      }
    }
  }, [loading, session, profile, segments, router]);

  if (!loading && session && profileError) {
    return (
      <View className="flex-1 items-center justify-center bg-bg p-6">
        <Text className="mb-4 text-center text-danger">{profileError}</Text>
        <Pressable onPress={() => { void refreshProfile().catch(() => undefined); }} className="rounded-xl bg-primary px-5 py-3">
          <Text className="font-semibold text-on-primary">Retry</Text>
        </Pressable>
      </View>
    );
  }

  return <>{children}</>;
}

function Root() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="cr" />       {/* Updated */}
      <Stack.Screen name="student" />  {/* Updated */}
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <Guard>
              <StatusBar style="auto" />
              <Root />
            </Guard>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
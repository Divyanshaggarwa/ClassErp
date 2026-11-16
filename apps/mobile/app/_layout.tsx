import "../global.css";
import { useEffect, useState } from "react";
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
import * as SplashScreen from "expo-splash-screen";
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";
import { JetBrainsMono_500Medium } from "@expo-google-fonts/jetbrains-mono";

SplashScreen.preventAutoHideAsync();

function Guard({ children }: { children: React.ReactNode }) {
  const { loading, session, profile, profileError, refreshProfile } = useAuth();
  usePushNotifications(session?.user.id);

  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === "(auth)";
    const inStudentGroup = segments[0] === "student";
    const inCrGroup = segments[0] === "cr";

    if (!session && !inAuthGroup) {
      router.replace("/(auth)/login");
      return;
    }

    if (session && profile) {
      const onLogin = segments[1] === "login";
      const onChangePw = segments[1] === "change-password";
      const onProfile = segments[1] === "complete-profile";

      if (profile.must_change_password && !onChangePw) {
        router.replace("/(auth)/change-password");
        return;
      }
      if (!profile.must_change_password && !profile.profile_completed && !onProfile) {
        router.replace("/(auth)/complete-profile");
        return;
      }

      if (profile.profile_completed && (onLogin || onChangePw || onProfile)) {
        router.replace(nextRoute(profile) as any);
        return;
      }

      if (profile.profile_completed) {
        if (profile.role === "cr" && inStudentGroup) router.replace("/cr/dashboard");
        if (profile.role === "student" && inCrGroup) router.replace("/student/dashboard");
      }
    }
  }, [loading, session, profile, segments, router]);

  if (!loading && session && profileError) {
    return (
      <View className="flex-1 items-center justify-center bg-bg p-6">
        <Text className="mb-4 text-center text-danger font-bold">Backend Connection Failed</Text>
        <Text className="mb-6 text-center text-text-muted">{profileError}</Text>
        <Pressable onPress={() => { void refreshProfile().catch(() => undefined); }} className="rounded-xl bg-primary px-5 py-3">
          <Text className="font-semibold text-on-primary">Retry Connection</Text>
        </Pressable>
      </View>
    );
  }

  if (!loading && session && !profile) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <Text className="text-primary font-bold text-lg">Loading your account...</Text>
      </View>
    );
  }

  return <>{children}</>;
}

function Root() {
  const { loading } = useAuth();
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_500Medium,
  });

  // FAILSAFE: Force hide splash after 5 seconds even if fonts/auth are stuck
  useEffect(() => {
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (fontsLoaded && !loading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, loading]);

  if (!fontsLoaded || loading) {
    return (
      <View className="flex-1 bg-bg items-center justify-center">
         {/* Fallback loading UI if stuck */}
         <Text className="text-primary font-bold text-lg">Connecting to ClassERP...</Text>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="cr" />
      <Stack.Screen name="student" />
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
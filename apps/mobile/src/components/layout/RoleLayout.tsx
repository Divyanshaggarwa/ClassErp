import { useState } from "react";
import { Modal, Pressable, ScrollView, Switch, Text, View, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { Stack, usePathname, useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { Logo } from "@/components/ui/Logo";
import { useAuth } from "@/providers/AuthProvider";
import { useThemePref } from "@/providers/ThemeProvider";

type Role = "cr" | "student";

const navigation = {
  cr: [
    { path: "/cr/dashboard", label: "Dashboard", icon: "dashboard" },
    { path: "/cr/start-session", label: "Start Session", icon: "play-circle-outline" },
    { path: "/cr/live", label: "Live Session", icon: "sensors" },
    { path: "/cr/history", label: "History", icon: "history" },
    { path: "/cr/students", label: "Students", icon: "groups" },
    { path: "/cr/vault", label: "Digital Vault", icon: "folder-shared" },
    { path: "/cr/forms", label: "Data Collection", icon: "assignment" },
    { path: "/cr/export-data", label: "Global Export", icon: "download" },
    { path: "/cr/manage-students", label: "Master Database", icon: "storage" },
  ],
  student: [
    { path: "/student/dashboard", label: "Dashboard", icon: "dashboard" },
    { path: "/student/live", label: "Live Session", icon: "sensors" },
    { path: "/student/announcements", label: "Announcements", icon: "campaign" },
    { path: "/student/vault", label: "Class Vault", icon: "folder-shared" },
    { path: "/student/analytics", label: "My Analytics", icon: "bar-chart" },
    { path: "/student/forms", label: "Data Collection", icon: "assignment" },
  ],
} as const;

export function RoleLayout({ role }: { role: Role }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { profile, signOut } = useAuth();
  const { setPref } = useThemePref();
  const { colorScheme } = useColorScheme();
  const items = navigation[role];
  const isDark = colorScheme === "dark";
  const currentPage = items.find((item) =>
    pathname === item.path || pathname.startsWith(`${item.path}/`)
  );

  const handleSignOut = async () => {
    try {
      await signOut();
      router.replace("/(auth)/login");
      setMenuOpen(false);
    } catch (error) {
      Alert.alert("Could not sign out", error instanceof Error ? error.message : "Try again.");
    }
  };

  return (
    <>
      <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
        <View className="h-16 flex-row items-center justify-between border-b border-border bg-surface px-4">
          <View className="flex-row items-center gap-3">
            <Pressable
              onPress={() => setMenuOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Open navigation"
              className="h-10 w-10 items-center justify-center rounded-xl bg-surface-subtle"
            >
              <MaterialIcons name="menu" size={23} color="#475569" />
            </Pressable>
            <Logo
              className="h-9 w-9"
              subtitle={currentPage?.label ?? (role === "cr" ? "Class representative" : "Student portal")}
            />
          </View>
          <Pressable
            onPress={() => setMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open profile and settings"
            className="h-10 w-10 items-center justify-center rounded-full border border-primary/20 bg-primary/10"
          >
            <Text className="font-semibold text-primary">{profile?.name?.charAt(0) ?? "U"}</Text>
          </Pressable>
        </View>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "transparent" } }} />
      </SafeAreaView>

      <Modal visible={menuOpen} animationType="fade" transparent onRequestClose={() => setMenuOpen(false)}>
        <View className="flex-1 flex-row bg-black/40">
          <SafeAreaView edges={["top", "bottom"]} className="w-[86%] max-w-[340px] flex-1 bg-surface">
            <View className="flex-row items-center justify-between border-b border-border px-5 py-4">
              <Logo />
              <Pressable onPress={() => setMenuOpen(false)} className="h-9 w-9 items-center justify-center rounded-full bg-surface-subtle">
                <MaterialIcons name="close" size={20} color="#475569" />
              </Pressable>
            </View>

            <View className="mx-4 mt-4 flex-row items-center gap-3 rounded-2xl border border-border bg-surface-subtle/60 p-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <MaterialIcons name="badge" size={21} color="#4F46E5" />
              </View>
              <View className="flex-1">
                <Text numberOfLines={1} className="font-semibold text-text">{profile?.name}</Text>
                <Text className="mt-0.5 text-xs text-text-muted">
                  Roll #{String(profile?.serial_no ?? "").padStart(2, "0")} · {profile?.erp_id}
                </Text>
              </View>
            </View>

            <ScrollView className="mt-3 flex-1 px-4" contentContainerStyle={{ gap: 4, paddingBottom: 16 }}>
              {items.map((item) => {
                const active = pathname === item.path || pathname.startsWith(`${item.path}/`);
                return (
                  <Pressable
                    key={item.path}
                    onPress={() => {
                      setMenuOpen(false);
                      router.push(item.path as any);
                    }}
                    className={`min-h-12 flex-row items-center gap-3 rounded-xl px-3 ${active ? "bg-primary" : "bg-transparent"}`}
                  >
                    <MaterialIcons name={item.icon as any} size={21} color={active ? "#FFFFFF" : "#64748B"} />
                    <Text className={`text-sm font-medium ${active ? "text-white" : "text-text-muted"}`}>{item.label}</Text>
                    {active && <MaterialIcons name="chevron-right" size={19} color="#FFFFFF" style={{ marginLeft: "auto" }} />}
                  </Pressable>
                );
              })}
            </ScrollView>

            <View className="border-t border-border px-5 pt-4">
              <View className="mb-3 flex-row items-center justify-between">
                <View className="flex-row items-center gap-3">
                  <MaterialIcons name={isDark ? "dark-mode" : "light-mode"} size={20} color="#64748B" />
                  <Text className="text-sm font-medium text-text">Dark mode</Text>
                </View>
                <Switch value={isDark} onValueChange={(value) => setPref(value ? "dark" : "light")} />
              </View>
              <Pressable onPress={() => { void handleSignOut(); }} className="mb-2 min-h-11 flex-row items-center gap-3 rounded-xl px-3">
                <MaterialIcons name="logout" size={20} color="#DC2626" />
                <Text className="text-sm font-semibold text-danger">Sign out</Text>
              </Pressable>
            </View>
          </SafeAreaView>
          <Pressable accessibilityLabel="Close navigation" onPress={() => setMenuOpen(false)} className="flex-1" />
        </View>
      </Modal>
    </>
  );
}

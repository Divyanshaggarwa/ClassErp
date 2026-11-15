import type { ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function MobilePage({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <SafeAreaView edges={["bottom"]} className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 36, gap: 16 }}>
        <View className="gap-1">
          <Text className="text-2xl font-bold tracking-tight text-text">{title}</Text>
          <Text className="text-sm leading-5 text-text-muted">{subtitle}</Text>
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <View className="items-center rounded-2xl border border-dashed border-border bg-surface px-6 py-10">
      <Text className="text-base font-semibold text-text">{title}</Text>
      <Text className="mt-1 text-center text-sm text-text-muted">{message}</Text>
    </View>
  );
}

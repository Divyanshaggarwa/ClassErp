import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";

export default function ForgotPasswordScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <View className="flex-1 justify-center gap-5 p-6">
        <View className="items-center gap-3 rounded-2xl border border-border bg-surface p-6">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-primary/10">
            <MaterialIcons name="support-agent" size={29} color="#4F46E5" />
          </View>
          <Text className="text-center text-2xl font-bold text-text">Forgot your password?</Text>
          <Text className="text-center text-sm leading-6 text-text-muted">
            For account security, student passwords are reset by your CR in the Master Database. Ask your CR to reset your account; your temporary password will be your ERP ID.
          </Text>
          <Text className="text-center text-sm leading-6 text-text-muted">
            Sign in with that temporary password, then follow the prompt to choose a new one. CRs should contact their system administrator.
          </Text>
          <Pressable
            onPress={() => router.replace("/(auth)/login" as any)}
            className="mt-2 h-11 w-full flex-row items-center justify-center gap-2 rounded-xl bg-primary"
          >
            <MaterialIcons name="arrow-back" size={18} color="#FFFFFF" />
            <Text className="font-semibold text-white">Back to sign in</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

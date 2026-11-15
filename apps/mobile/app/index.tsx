import { View, ActivityIndicator } from "react-native";
import { Redirect } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { nextRoute } from "@/lib/routing";

export default function Index() {
  const { loading, session, profile } = useAuth();
  
  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color="#4F46E5" />
      </View>
    );
  }
  
  // We cast as any because nextRoute returns a generic string
  return <Redirect href={nextRoute(session ? profile : null) as any} />;
}
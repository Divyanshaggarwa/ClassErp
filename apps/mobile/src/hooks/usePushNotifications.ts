import { useEffect } from "react";
import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { supabase } from "@/lib/supabase";

export function usePushNotifications(userId?: string) {
  useEffect(() => {
    if (!userId || Platform.OS === "web") return;
    let active = true;

    const register = async () => {
      try {
        // 1. HARD BYPASS FOR EXPO GO (Prevents Java NullPointerException)
        const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
        if (isExpoGo && Platform.OS === "android") {
          console.log("[Push] Skipped: Expo Go does not support Android Push.");
          return;
        }

        if (!Device.isDevice) return;

        const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
        if (!projectId) {
          console.warn("[Push] Registration skipped: the Expo project ID is not configured.");
          return;
        }

        // 2. Only run native channel setup on Standalone APK
        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync("emergency-alerts", {
            name: "Emergency Alerts",
            importance: Notifications.AndroidImportance.MAX,
            bypassDnd: true,
            sound: "default",
            vibrationPattern: [0, 250, 250, 250],
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
          });
          await Notifications.setNotificationChannelAsync("standard-alerts", {
            name: "Standard Alerts",
            importance: Notifications.AndroidImportance.HIGH,
            sound: "default",
          });
        }

        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;
        if (existingStatus !== "granted") {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }
        if (finalStatus !== "granted") return;

        const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
        if (!active) return;

        const { error } = await supabase.from("push_tokens").upsert({
          user_id: userId,
          token: token,
          platform: Platform.OS,
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id,token" });
        if (error) throw error;

      } catch (error) {
        console.error("[Push] Registration failed.", error);
      }
    };

    void register();
    return () => { active = false; };
  }, [userId]);
}
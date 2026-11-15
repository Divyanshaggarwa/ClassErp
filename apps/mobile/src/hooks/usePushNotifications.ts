import { useEffect } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { supabase } from "@/lib/supabase";

export function usePushNotifications(userId?: string) {
  useEffect(() => {
    if (!userId || Platform.OS === "web") return;

    const register = async () => {
      if (!Device.isDevice) {
        console.warn("Push notifications require a physical device.");
        return;
      }

      const projectId = Constants.easConfig?.projectId
        ?? Constants.expoConfig?.extra?.eas?.projectId;
      if (!projectId) {
        console.warn("Push notifications are disabled until this app is linked to an EAS project.");
        return;
      }

      if (Platform.OS === "android" && Number(Platform.Version) >= 26) {
        const channels = [
          {
            id: "standard-alerts",
            options: {
              name: "Standard alerts",
              importance: Notifications.AndroidImportance.HIGH,
            },
          },
          {
            id: "emergency-alerts",
            options: {
              name: "Emergency alerts",
              importance: Notifications.AndroidImportance.MAX,
              bypassDnd: true,
              vibrationPattern: [0, 250, 250, 250],
            },
          },
        ];

        for (const channel of channels) {
          try {
            const existing = await Notifications.getNotificationChannelAsync(channel.id);
            if (!existing) {
              await Notifications.setNotificationChannelAsync(channel.id, channel.options);
            }
          } catch (error) {
            console.warn(`Could not configure Android notification channel "${channel.id}". Rebuild the app with the current Expo native modules.`, error);
          }
        }
      }

      let permission = await Notifications.getPermissionsAsync();
      if (permission.status !== "granted") {
        permission = await Notifications.requestPermissionsAsync();
      }
      if (permission.status !== "granted") {
        console.warn("Push notification permission was not granted.");
        return;
      }

      const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId });
      const { error } = await supabase.from("push_tokens").upsert({
        user_id: userId,
        token: tokenResult.data,
        platform: Platform.OS,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,token" });
      if (error) throw error;
    };

    void register().catch((error: unknown) => {
      console.error("Could not register push notifications:", error);
    });
  }, [userId]);
}

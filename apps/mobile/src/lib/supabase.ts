import "react-native-url-polyfill/auto"; // if not already in entry
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!url || !anonKey) {
  throw new Error("Missing EXPO_PUBLIC_SUPABASE_* env vars");
}

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export const ERP_EMAIL_DOMAIN =
  process.env.EXPO_PUBLIC_ERP_EMAIL_DOMAIN ?? "classerp.local"; // Set default to classerp.local

export const erpToEmail = (erpId: string) => {
  let email = erpId.trim().toLowerCase();
  
  // Exact same logic as your web app
  if (!email.includes("@")) {
    email = `${email}@${ERP_EMAIL_DOMAIN}`;
  }
  
  return email;
};
import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error("Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY.");
}

let parsedUrl: URL;
try {
  parsedUrl = new URL(url);
} catch {
  throw new Error("EXPO_PUBLIC_SUPABASE_URL must be a valid URL.");
}
const isLocalDevelopmentUrl =
  parsedUrl.protocol === "http:" &&
  ["localhost", "127.0.0.1"].includes(parsedUrl.hostname);
if (parsedUrl.protocol !== "https:" && !isLocalDevelopmentUrl) {
  throw new Error("EXPO_PUBLIC_SUPABASE_URL must use HTTPS except for a local development server.");
}
if (parsedUrl.username || parsedUrl.password) {
  throw new Error("EXPO_PUBLIC_SUPABASE_URL must not contain embedded credentials.");
}

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export const ERP_EMAIL_DOMAIN = process.env.EXPO_PUBLIC_ERP_EMAIL_DOMAIN ?? "classerp.local";

export const erpToEmail = (erpId: string) => {
  let email = erpId.trim().toLowerCase();
  if (!email.includes("@")) {
    email = `${email}@${ERP_EMAIL_DOMAIN}`;
  }
  return email;
};
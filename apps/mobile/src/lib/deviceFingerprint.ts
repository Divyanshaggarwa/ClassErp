import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";

const fingerprintKey = "classerp-device-fingerprint-v1";
let fingerprintPromise: Promise<string> | null = null;

export function getDeviceFingerprint(): Promise<string> {
  if (!fingerprintPromise) {
    fingerprintPromise = (async () => {
      const savedFingerprint = await SecureStore.getItemAsync(fingerprintKey);
      if (savedFingerprint) return savedFingerprint;

      const fingerprint = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        [
          Device.modelName ?? "unknown-model",
          Device.osVersion ?? "unknown-os",
          Constants.sessionId ?? "unknown-session",
          Crypto.randomUUID(),
        ].join("|"),
      );
      await SecureStore.setItemAsync(fingerprintKey, fingerprint);
      return fingerprint;
    })().catch((error: unknown) => {
      fingerprintPromise = null;
      throw error;
    });
  }
  return fingerprintPromise;
}

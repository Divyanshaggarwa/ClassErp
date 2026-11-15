import { useRef, useState } from "react";
import { ActivityIndicator, Text, TextInput, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { getDeviceFingerprint } from "@/lib/deviceFingerprint";

type AttendanceResult = {
  ok: boolean;
  code?: string;
  attempts_left?: number;
};

function messageForResult(result: AttendanceResult): string {
  switch (result.code) {
    case "WRONG_PASSKEY":
      return `Incorrect code. ${result.attempts_left ?? 0} attempts left.`;
    case "LOCKED":
      return "Too many attempts. Ask your CR to mark you present.";
    case "SESSION_ENDED":
      return "This session has ended.";
    case "PROFILE_INCOMPLETE":
      return "Finish your profile to mark attendance.";
    case "REVOKED_BY_CR":
      return "Your CR has marked you absent. Talk to them to resolve it.";
    case "DEVICE_ALREADY_USED":
      return "This device has already marked attendance for another student in this session.";
    case "DEVICE_CHANGED":
      return "Use the same device you started with, or ask your CR for help.";
    case "SESSION_UNAVAILABLE":
      return "Session verification is unavailable. Ask your CR for help.";
    case "INVALID_DEVICE":
      return "Could not verify this device. Please restart the app and try again.";
    default:
      return "Could not mark attendance. Please try again.";
  }
}

export function PasskeyEntry({
  sessionId,
  onSuccess,
}: {
  sessionId: string;
  onSuccess?: () => void;
}) {
  const [passkey, setPasskey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const submit = async (value: string) => {
    if (submittingRef.current || success || locked || value.length !== 6) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const deviceFingerprint = await getDeviceFingerprint();
      const { data, error: rpcError } = await supabase.rpc("mark_attendance", {
        p_session_id: sessionId,
        p_passkey: value,
        p_device_fingerprint: deviceFingerprint,
      });
      if (rpcError) throw rpcError;

      const result = data as AttendanceResult;
      if (result?.ok) {
        setSuccess(true);
        onSuccess?.();
        return;
      }

      setError(messageForResult(result ?? {}));
      setLocked(result?.code === "LOCKED" || result?.code === "SESSION_ENDED" || result?.code === "REVOKED_BY_CR");
      setPasskey("");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not mark attendance.");
      setPasskey("");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleChange = (input: string) => {
    const value = input.replace(/\D/g, "").slice(0, 6);
    setPasskey(value);
    if (error) setError(null);
    if (value.length === 6) void submit(value);
  };

  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-2">
        <TextInput
          value={passkey}
          onChangeText={handleChange}
          keyboardType="number-pad"
          maxLength={6}
          editable={!success && !locked && !submitting}
          placeholder="6-digit code"
          placeholderTextColor="#94A3B8"
          accessibilityLabel="Six digit attendance passkey"
          className="h-12 flex-1 rounded-xl border border-border bg-surface-subtle px-3 text-center font-mono text-lg tracking-[5px] text-text"
        />
        {submitting && <ActivityIndicator size="small" color="#4F46E5" />}
      </View>
      {error && <Text accessibilityRole="alert" className="text-sm text-danger">{error}</Text>}
      {success && <Text accessibilityRole="text" className="text-sm font-semibold text-success">Attendance Recorded</Text>}
    </View>
  );
}

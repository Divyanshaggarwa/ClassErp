import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";

type FormField = { key: string; label: string; type: "text" | "email" | "number" };
type DataForm = { id: string; title: string; description: string | null; fields: FormField[] };

export default function StudentFormsScreen() {
  const { profile } = useAuth();
  const [forms, setForms] = useState<DataForm[]>([]);
  const [submittedIds, setSubmittedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<DataForm | null>(null);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const loadData = useCallback(async () => {
    if (!profile) return;
    const [formsResult, responsesResult] = await Promise.all([
      supabase.from("forms").select("id, title, description, fields").eq("is_active", true).order("created_at", { ascending: false }),
      supabase.from("form_responses").select("form_id").eq("student_id", profile.id),
    ]);
    const failure = formsResult.error ?? responsesResult.error;
    if (failure) setError(failure.message);
    else {
      setForms((formsResult.data ?? []) as DataForm[]);
      setSubmittedIds((responsesResult.data ?? []).map((response) => response.form_id));
      setError(null);
    }
    setLoading(false);
  }, [profile]);

  useEffect(() => { void loadData(); }, [loadData]);
  useEffect(() => {
    const channel = supabase.channel("mobile-student-forms")
      .on("postgres_changes", { event: "*", schema: "public", table: "forms" }, () => { void loadData(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "form_responses", filter: profile ? `student_id=eq.${profile.id}` : undefined }, () => { void loadData(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadData, profile]);

  const submit = async () => {
    if (!active || !profile) return;
    if (active.fields.some((field) => !formData[field.key]?.trim())) {
      setError("Complete each required field before submitting.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const { error: responseError } = await supabase.from("form_responses").insert({
      form_id: active.id,
      student_id: profile.id,
      answers: formData,
    });
    if (responseError) {
      setError(`Your responses could not be submitted: ${responseError.message}`);
      setSubmitting(false);
      return;
    }
    setActive(null);
    setFormData({});
    setSuccess(true);
    await loadData();
    setSubmitting(false);
  };

  return (
    <MobilePage title="Data Collection" subtitle="Provide the information your CR has requested.">
      {success && (
        <View className="flex-row items-center gap-2 rounded-xl border border-success/20 bg-success-soft p-3">
          <MaterialIcons name="check-circle" size={19} color="#16A34A" />
          <Text className="text-sm font-medium text-success">Your information was submitted successfully.</Text>
        </View>
      )}
      {error && <Text className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</Text>}
      {loading ? <ActivityIndicator size="large" color="#4F46E5" /> : forms.length === 0 ? (
        <EmptyState title="No active forms" message="There are no data collection requests right now." />
      ) : forms.map((form) => {
        const submitted = submittedIds.includes(form.id);
        return (
          <View key={form.id} className="gap-3 rounded-2xl border border-border bg-surface p-4">
            <View className="flex-row items-center gap-2">
              <MaterialIcons name={submitted ? "check-circle" : "assignment"} size={18} color={submitted ? "#16A34A" : "#D97706"} />
              <Text className={`text-xs font-semibold ${submitted ? "text-success" : "text-warning"}`}>{submitted ? "Submitted" : "Action required"}</Text>
            </View>
            <Text className="text-base font-semibold text-text">{form.title}</Text>
            <Text className="text-sm leading-5 text-text-muted">{form.description || "Please provide the requested information."}</Text>
            <Pressable
              disabled={submitted}
              onPress={() => { setActive(form); setFormData({}); setError(null); }}
              className={`h-10 items-center justify-center rounded-lg ${submitted ? "bg-surface-subtle" : "bg-primary"}`}
            >
              <Text className={`text-sm font-semibold ${submitted ? "text-text-muted" : "text-white"}`}>{submitted ? "Already submitted" : "Fill form"}</Text>
            </Pressable>
          </View>
        );
      })}

      <Modal visible={active !== null} transparent animationType="slide" onRequestClose={() => setActive(null)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="max-h-[90%] rounded-t-3xl bg-surface">
            <View className="flex-row items-center justify-between border-b border-border p-4">
              <Text className="flex-1 pr-3 text-lg font-bold text-text">{active?.title}</Text>
              <Pressable onPress={() => setActive(null)}><MaterialIcons name="close" size={23} color="#64748B" /></Pressable>
            </View>
            <ScrollView className="px-4" contentContainerStyle={{ gap: 14, paddingVertical: 16 }}>
              <Text className="text-sm text-text-muted">{active?.description}</Text>
              {active?.fields.map((field) => (
                <View key={field.key} className="gap-1.5">
                  <Text className="text-xs font-semibold uppercase tracking-wide text-text-muted">{field.label}</Text>
                  <TextInput
                    value={formData[field.key] ?? ""}
                    onChangeText={(value) => setFormData((current) => ({ ...current, [field.key]: value }))}
                    keyboardType={field.type === "number" ? "numeric" : field.type === "email" ? "email-address" : "default"}
                    autoCapitalize={field.type === "email" ? "none" : "sentences"}
                    placeholder={`Enter ${field.label.toLowerCase()}`}
                    placeholderTextColor="#94A3B8"
                    className="h-11 rounded-xl border border-border bg-surface-subtle px-3 text-sm text-text"
                  />
                </View>
              ))}
              {error && <Text className="text-sm text-danger">{error}</Text>}
            </ScrollView>
            <View className="flex-row gap-2 border-t border-border p-4">
              <Pressable onPress={() => setActive(null)} className="h-11 flex-1 items-center justify-center rounded-xl border border-border"><Text className="font-semibold text-text">Cancel</Text></Pressable>
              <Pressable disabled={submitting} onPress={() => { void submit(); }} className="h-11 flex-1 items-center justify-center rounded-xl bg-primary disabled:opacity-50"><Text className="font-semibold text-white">{submitting ? "Submitting..." : "Submit data"}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </MobilePage>
  );
}

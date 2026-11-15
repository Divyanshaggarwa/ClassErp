import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { createAndSharePdf } from "@/lib/reports";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";

type FormField = { key: string; label: string; type: "text" | "number" | "email" };
type DataForm = { id: string; title: string; description: string | null; fields: FormField[]; is_active: boolean };
type Student = { id: string; full_name: string; erp_id: string; class_roll: number; custom_data: Record<string, string> | null };
type FormAnswers = Record<string, string>;

const initialField = (): FormField => ({ key: "", label: "", type: "text" });

export default function CRFormsScreen() {
  const [forms, setForms] = useState<DataForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [fields, setFields] = useState<FormField[]>([initialField()]);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<DataForm | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [submittedIds, setSubmittedIds] = useState<string[]>([]);
  const [answersByStudent, setAnswersByStudent] = useState<Record<string, FormAnswers | null>>({});
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [showPending, setShowPending] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFields, setExportFields] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);

  const answerForStudent = (student: Student, fieldKey: string) => {
    const answers = answersByStudent[student.id];
    const value = answers === null || answers === undefined
      ? student.custom_data?.[fieldKey]
      : answers[fieldKey];
    return value || "-";
  };

  const loadForms = useCallback(async () => {
    const { data, error: queryError } = await supabase.from("forms").select("*").order("created_at", { ascending: false });
    if (queryError) setError(queryError.message);
    else {
      setForms((data ?? []) as DataForm[]);
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadForms(); }, [loadForms]);
  useEffect(() => {
    const channel = supabase.channel("mobile-cr-forms")
      .on("postgres_changes", { event: "*", schema: "public", table: "forms" }, () => { void loadForms(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadForms]);

  const loadTracking = useCallback(async (form: DataForm) => {
    setTrackingLoading(true);
    const [studentResult, responseResult] = await Promise.all([
      supabase.from("students").select("id, full_name, erp_id, class_roll, custom_data").order("class_roll"),
      supabase.from("form_responses").select("student_id, answers").eq("form_id", form.id),
    ]);
    const failure = studentResult.error ?? responseResult.error;
    if (failure) setError(failure.message);
    else {
      setStudents((studentResult.data ?? []) as Student[]);
      const responses = responseResult.data ?? [];
      setSubmittedIds(responses.map((response) => response.student_id));
      setAnswersByStudent(Object.fromEntries(responses.map((response) => [response.student_id, response.answers])));
      setError(null);
    }
    setTrackingLoading(false);
  }, []);

  useEffect(() => {
    if (!selected) return;
    const channel = supabase.channel(`mobile-form-responses-${selected.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "form_responses", filter: `form_id=eq.${selected.id}` }, () => { void loadTracking(selected); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [selected, loadTracking]);

  const openTracking = (form: DataForm) => {
    setSelected(form);
    setShowPending(false);
    setExportFields(["roll", "name", "erp", ...form.fields.map((field) => field.key)]);
    void loadTracking(form);
  };
  const submittedStudents = useMemo(() => students.filter((student) => submittedIds.includes(student.id)), [students, submittedIds]);
  const pendingStudents = useMemo(() => students.filter((student) => !submittedIds.includes(student.id)), [students, submittedIds]);

  const createForm = async () => {
    if (!title.trim()) {
      setError("Enter a title for this form.");
      return;
    }
    const cleanFields = fields.filter((field) => field.label.trim()).map((field) => ({
      ...field,
      key: field.label.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""),
    }));
    if (!cleanFields.length) {
      setError("Add at least one field before publishing.");
      return;
    }
    if (cleanFields.some((field) => !field.key)) {
      setError("Field labels must include at least one letter or number.");
      return;
    }
    if (new Set(cleanFields.map((field) => field.key)).size !== cleanFields.length) {
      setError("Field labels must be unique.");
      return;
    }
    setSaving(true);
    const { error: insertError } = await supabase.from("forms").insert({
      title: title.trim(),
      description: description.trim() || null,
      fields: cleanFields,
      is_active: true,
    });
    setSaving(false);
    if (insertError) setError(insertError.message);
    else {
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setFields([initialField()]);
      setError(null);
      await loadForms();
    }
  };

  const toggleActive = async () => {
    if (!selected) return;
    const next = !selected.is_active;
    const { error: updateError } = await supabase.from("forms").update({ is_active: next }).eq("id", selected.id);
    if (updateError) setError(updateError.message);
    else {
      setSelected({ ...selected, is_active: next });
      await loadForms();
    }
  };

  const exportPdf = async () => {
    if (!selected || exportFields.length === 0) return;
    setExporting(true);
    try {
      const { data: responses, error: responseError } = await supabase
        .from("form_responses")
        .select("student_id, answers")
        .eq("form_id", selected.id);
      if (responseError) throw responseError;
      const studentIds = (responses ?? []).map((response) => response.student_id);
      const answersByStudent = new Map((responses ?? []).map((response) => [response.student_id, response.answers]));
      const { data: submitted, error: studentsError } = studentIds.length > 0
        ? await supabase.from("students").select("id, full_name, erp_id, class_roll, custom_data").in("id", studentIds).order("class_roll")
        : { data: [], error: null };
      if (studentsError) throw studentsError;

      const headers = exportFields.map((field) => {
        if (field === "roll") return "Class Roll";
        if (field === "name") return "Student Name";
        if (field === "erp") return "ERP ID";
        return selected.fields.find((item) => item.key === field)?.label ?? field;
      });
      const rows = (submitted ?? []).map((student) => exportFields.map((field) => {
        const answers = answersByStudent.get(student.id);
        const value = field === "roll"
          ? String(student.class_roll).padStart(2, "0")
          : field === "name"
            ? student.full_name
            : field === "erp"
              ? student.erp_id
              : answers === null || answers === undefined
                ? student.custom_data?.[field]
                : answers[field];
        return value === null || value === undefined || value === "" ? "-" : String(value);
      }));
      await createAndSharePdf(
        `${selected.title} - Report`,
        `Generated on ${new Date().toLocaleDateString()} · ${rows.length} submissions`,
        headers,
        rows,
        `${selected.title.replace(/[^a-z0-9_-]/gi, "_")}.pdf`,
      );
      setExportOpen(false);
      setError(null);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "Could not export this form.");
    } finally {
      setExporting(false);
    }
  };

  const toggleExportField = (field: string) => {
    setExportFields((current) => current.includes(field) ? current.filter((value) => value !== field) : [...current, field]);
  };

  return (
    <MobilePage title="Data Collection" subtitle="Create forms, track submissions, and export collected data.">
      <Pressable onPress={() => setCreateOpen(true)} className="h-12 flex-row items-center justify-center gap-2 rounded-xl bg-primary">
        <MaterialIcons name="add-task" size={20} color="#FFFFFF" />
        <Text className="font-semibold text-white">Create new form</Text>
      </Pressable>
      {error && <Text className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</Text>}
      {loading ? <ActivityIndicator size="large" color="#4F46E5" /> : forms.length === 0 ? (
        <EmptyState title="No forms yet" message="Create a data collection form for your class." />
      ) : forms.map((form) => (
        <View key={form.id} className="gap-3 rounded-2xl border border-border bg-surface p-4">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1">
              <Text className="text-base font-semibold text-text">{form.title}</Text>
              <Text className="mt-1 text-sm text-text-muted">{form.description || "No description provided."}</Text>
            </View>
            <View className={`rounded-full px-2.5 py-1 ${form.is_active ? "bg-success-soft" : "bg-surface-subtle"}`}>
              <Text className={`text-xs font-semibold ${form.is_active ? "text-success" : "text-text-muted"}`}>{form.is_active ? "Active" : "Closed"}</Text>
            </View>
          </View>
          <Pressable onPress={() => openTracking(form)} className="h-10 flex-row items-center justify-center gap-2 rounded-lg border border-border bg-surface-subtle">
            <MaterialIcons name="monitor" size={18} color="#4F46E5" />
            <Text className="text-sm font-semibold text-text">View live tracker</Text>
          </Pressable>
        </View>
      ))}

      <Modal visible={createOpen} transparent animationType="slide" onRequestClose={() => setCreateOpen(false)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="max-h-[90%] rounded-t-3xl bg-surface">
            <View className="flex-row items-center justify-between border-b border-border p-4">
              <Text className="text-lg font-bold text-text">Create data form</Text>
              <Pressable onPress={() => setCreateOpen(false)}><MaterialIcons name="close" size={23} color="#64748B" /></Pressable>
            </View>
            <ScrollView className="px-4" contentContainerStyle={{ gap: 12, paddingVertical: 16 }}>
              <TextInput value={title} onChangeText={setTitle} placeholder="Form title" placeholderTextColor="#94A3B8" className="h-11 rounded-xl border border-border bg-surface-subtle px-3 text-sm text-text" />
              <TextInput value={description} onChangeText={setDescription} placeholder="Instructions for students" placeholderTextColor="#94A3B8" multiline className="min-h-20 rounded-xl border border-border bg-surface-subtle px-3 py-3 text-sm text-text" />
              <View className="flex-row items-center justify-between">
                <Text className="font-semibold text-text">Fields to collect</Text>
                <Pressable onPress={() => setFields((current) => [...current, initialField()])}><Text className="font-semibold text-primary">+ Add field</Text></Pressable>
              </View>
              {fields.map((field, index) => (
                <View key={index} className="gap-2 rounded-xl border border-border p-3">
                  <View className="flex-row items-center gap-2">
                    <TextInput
                      value={field.label}
                      onChangeText={(label) => setFields((current) => current.map((entry, i) => i === index ? { ...entry, label } : entry))}
                      placeholder="Field label"
                      placeholderTextColor="#94A3B8"
                      className="h-10 flex-1 rounded-lg border border-border bg-surface-subtle px-3 text-sm text-text"
                    />
                    <Pressable onPress={() => setFields((current) => current.length > 1 ? current.filter((_, i) => i !== index) : current)} className="h-10 w-10 items-center justify-center rounded-lg bg-danger-soft">
                      <MaterialIcons name="delete-outline" size={19} color="#DC2626" />
                    </Pressable>
                  </View>
                  <Pressable onPress={() => setFields((current) => current.map((entry, i) => i === index ? { ...entry, type: entry.type === "text" ? "email" : entry.type === "email" ? "number" : "text" } : entry))} className="self-start rounded-full bg-primary/10 px-3 py-1.5">
                    <Text className="text-xs font-semibold text-primary">Input type: {field.type} · tap to change</Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
            <View className="flex-row gap-2 border-t border-border p-4">
              <Pressable onPress={() => setCreateOpen(false)} className="h-11 flex-1 items-center justify-center rounded-xl border border-border"><Text className="font-semibold text-text">Cancel</Text></Pressable>
              <Pressable disabled={saving} onPress={() => { void createForm(); }} className="h-11 flex-1 items-center justify-center rounded-xl bg-primary disabled:opacity-50"><Text className="font-semibold text-white">{saving ? "Publishing..." : "Publish form"}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={selected !== null} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="max-h-[92%] rounded-t-3xl bg-surface">
            <View className="flex-row items-start justify-between border-b border-border p-4">
              <View className="flex-1 pr-3">
                <Text className="text-lg font-bold text-text">{selected?.title}</Text>
                <Text className="mt-1 text-xs text-text-muted">{submittedIds.length} of {students.length} submitted</Text>
              </View>
              <Pressable onPress={() => setSelected(null)}><MaterialIcons name="close" size={23} color="#64748B" /></Pressable>
            </View>
            <View className="flex-row gap-2 p-4">
              <Pressable onPress={() => { void toggleActive(); }} className="h-10 flex-1 flex-row items-center justify-center gap-1 rounded-lg border border-border bg-surface-subtle">
                <MaterialIcons name={selected?.is_active ? "lock" : "lock-open"} size={17} color="#475569" />
                <Text className="text-xs font-semibold text-text">{selected?.is_active ? "Close form" : "Reopen form"}</Text>
              </Pressable>
              <Pressable onPress={() => setExportOpen(true)} className="h-10 flex-1 flex-row items-center justify-center gap-1 rounded-lg bg-primary">
                <MaterialIcons name="picture-as-pdf" size={17} color="#FFFFFF" />
                <Text className="text-xs font-semibold text-white">Export PDF</Text>
              </Pressable>
            </View>
            <View className="flex-row gap-2 px-4 pb-3">
              <Pressable onPress={() => setShowPending(false)} className={`flex-1 rounded-lg py-2.5 ${!showPending ? "bg-primary" : "bg-surface-subtle"}`}><Text className={`text-center text-sm font-semibold ${!showPending ? "text-white" : "text-text-muted"}`}>Submitted ({submittedStudents.length})</Text></Pressable>
              <Pressable onPress={() => setShowPending(true)} className={`flex-1 rounded-lg py-2.5 ${showPending ? "bg-primary" : "bg-surface-subtle"}`}><Text className={`text-center text-sm font-semibold ${showPending ? "text-white" : "text-text-muted"}`}>Pending ({pendingStudents.length})</Text></Pressable>
            </View>
            <ScrollView className="px-4" contentContainerStyle={{ gap: 8, paddingBottom: 24 }}>
              {trackingLoading ? <ActivityIndicator size="large" color="#4F46E5" /> : (showPending ? pendingStudents : submittedStudents).map((student) => (
                <View key={student.id} className="rounded-xl border border-border bg-surface-subtle/50 p-3">
                  <Text className="font-semibold text-text">{student.full_name}</Text>
                  <Text className="mt-0.5 text-xs text-text-muted">{student.erp_id} · Roll #{student.class_roll}</Text>
                  {!showPending && selected?.fields.map((field) => (
                    <Text key={field.key} className="mt-2 text-xs text-text-muted">{field.label}: <Text className="text-text">{answerForStudent(student, field.key)}</Text></Text>
                  ))}
                </View>
              ))}
              {!trackingLoading && (showPending ? pendingStudents : submittedStudents).length === 0 && <Text className="py-8 text-center text-sm text-text-muted">{showPending ? "Everyone has submitted." : "No submissions yet."}</Text>}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={exportOpen} transparent animationType="fade" onRequestClose={() => setExportOpen(false)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="max-h-[80%] rounded-t-3xl bg-surface">
            <View className="flex-row items-center justify-between border-b border-border p-4">
              <Text className="text-lg font-bold text-text">Export form data</Text>
              <Pressable onPress={() => setExportOpen(false)}><MaterialIcons name="close" size={22} color="#64748B" /></Pressable>
            </View>
            <ScrollView className="px-4" contentContainerStyle={{ gap: 5, paddingVertical: 12 }}>
              {["roll", "name", "erp", ...(selected?.fields.map((field) => field.key) ?? [])].map((field) => {
                const label = selected?.fields.find((item) => item.key === field)?.label ?? ({ roll: "Class roll", name: "Student name", erp: "ERP ID" }[field] ?? field);
                const checked = exportFields.includes(field);
                return (
                  <Pressable key={field} onPress={() => toggleExportField(field)} className="flex-row items-center gap-3 rounded-lg px-2 py-2.5">
                    <MaterialIcons name={checked ? "check-box" : "check-box-outline-blank"} size={21} color={checked ? "#4F46E5" : "#94A3B8"} />
                    <Text className="text-sm text-text">{label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View className="flex-row gap-2 border-t border-border p-4">
              <Pressable onPress={() => setExportOpen(false)} className="h-11 flex-1 items-center justify-center rounded-xl border border-border"><Text className="font-semibold text-text">Cancel</Text></Pressable>
              <Pressable disabled={!exportFields.length || exporting} onPress={() => { void exportPdf(); }} className="h-11 flex-1 items-center justify-center rounded-xl bg-primary disabled:opacity-50"><Text className="font-semibold text-white">{exporting ? "Preparing..." : "Share PDF"}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </MobilePage>
  );
}

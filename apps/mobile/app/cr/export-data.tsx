import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { createAndSharePdf } from "@/lib/reports";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";

const standardFields = [
  { id: "roll", label: "Class roll number" },
  { id: "name", label: "Student full name" },
  { id: "erp", label: "ERP ID" },
  { id: "mobile", label: "Mobile number" },
  { id: "email", label: "Personal email" },
  { id: "father", label: "Father's name" },
  { id: "univ_roll", label: "University roll number" },
];

export default function GlobalExportScreen() {
  const [customKeys, setCustomKeys] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>(["roll", "name", "erp"]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const { data, error: queryError } = await supabase.from("students").select("custom_data");
      if (queryError) setError(queryError.message);
      else {
        const keys = new Set<string>();
        (data ?? []).forEach((student) => {
          if (student.custom_data && typeof student.custom_data === "object") {
            Object.keys(student.custom_data).forEach((key) => keys.add(key));
          }
        });
        setCustomKeys(Array.from(keys).sort());
      }
      setLoading(false);
    })();
  }, []);

  const toggle = (field: string) => {
    setSelected((current) => current.includes(field) ? current.filter((value) => value !== field) : [...current, field]);
  };
  const fields = useMemo(() => [...standardFields, ...customKeys.map((key) => ({ id: key, label: key.replace(/_/g, " ") }))], [customKeys]);
  const exportPdf = async () => {
    if (!selected.length) return;
    setExporting(true);
    try {
      const { data: students, error: queryError } = await supabase
        .from("students")
        .select("*")
        .order("class_roll");
      if (queryError) throw queryError;

      const selectedFields = selected.map((id) => fields.find((field) => field.id === id) ?? { id, label: id });
      const rows = (students ?? []).map((student) => selectedFields.map((field) => {
        const standardValues: Record<string, unknown> = {
          roll: String(student.class_roll).padStart(2, "0"),
          name: student.full_name,
          erp: student.erp_id,
          mobile: student.mobile,
          email: student.email,
          father: student.father_name,
          univ_roll: student.university_roll,
        };
        const value = field.id in standardValues
          ? standardValues[field.id]
          : student.custom_data?.[field.id];
        return value === null || value === undefined || value === "" ? "-" : String(value);
      }));
      await createAndSharePdf(
        "Master Student Data Export",
        `Generated on ${new Date().toLocaleDateString()} · ${students?.length ?? 0} students`,
        selectedFields.map((field) => field.label),
        rows,
        "ClassERP_Student_Data.pdf",
      );
      setError(null);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "Could not generate the PDF.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <MobilePage title="Global Data Export" subtitle="Select student fields and share a custom PDF report.">
      {error && <Text className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</Text>}
      <Pressable disabled={!selected.length || exporting} onPress={() => { void exportPdf(); }} className="h-12 flex-row items-center justify-center gap-2 rounded-xl bg-primary disabled:opacity-50">
        <MaterialIcons name={exporting ? "hourglass-top" : "picture-as-pdf"} size={20} color="#FFFFFF" />
        <Text className="font-semibold text-white">{exporting ? "Preparing PDF..." : "Generate and share PDF"}</Text>
      </Pressable>
      {loading ? <ActivityIndicator size="large" color="#4F46E5" /> : fields.length === 0 ? (
        <EmptyState title="No export fields" message="There are no student fields available to export." />
      ) : (
        <>
          <View className="rounded-2xl border border-border bg-surface p-4">
            <Text className="mb-2 text-sm font-bold uppercase tracking-wide text-text-muted">Standard database fields</Text>
            {fields.slice(0, standardFields.length).map((field) => (
              <Pressable key={field.id} onPress={() => toggle(field.id)} className="flex-row items-center gap-3 border-t border-border/60 py-3">
                <MaterialIcons name={selected.includes(field.id) ? "check-box" : "check-box-outline-blank"} size={21} color={selected.includes(field.id) ? "#4F46E5" : "#94A3B8"} />
                <Text className="text-sm text-text">{field.label}</Text>
              </Pressable>
            ))}
          </View>
          <View className="rounded-2xl border border-border bg-surface p-4">
            <Text className="mb-2 text-sm font-bold uppercase tracking-wide text-text-muted">Collected custom data</Text>
            {customKeys.length === 0 ? (
              <Text className="py-4 text-center text-sm text-text-muted">No custom data collected yet.</Text>
            ) : customKeys.map((key) => (
              <Pressable key={key} onPress={() => toggle(key)} className="flex-row items-center gap-3 border-t border-border/60 py-3">
                <MaterialIcons name={selected.includes(key) ? "check-box" : "check-box-outline-blank"} size={21} color={selected.includes(key) ? "#4F46E5" : "#94A3B8"} />
                <Text className="text-sm capitalize text-text">{key.replace(/_/g, " ")}</Text>
              </Pressable>
            ))}
          </View>
          <View className="flex-row items-center justify-between px-1">
            <Text className="text-sm text-text-muted">{selected.length} fields selected</Text>
            <Pressable onPress={() => setSelected(fields.map((field) => field.id))}><Text className="text-sm font-semibold text-primary">Select all</Text></Pressable>
          </View>
        </>
      )}
    </MobilePage>
  );
}

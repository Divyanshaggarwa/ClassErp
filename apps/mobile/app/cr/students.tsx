import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";

type Student = {
  id: string;
  class_roll: number;
  full_name: string;
  erp_id: string;
  mobile: string | null;
  email: string | null;
  profile_completed: boolean;
};

export default function StudentDirectoryScreen() {
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from("students")
      .select("id, class_roll, full_name, erp_id, mobile, email, profile_completed")
      .order("class_roll");
    if (queryError) setError(queryError.message);
    else {
      setStudents(data ?? []);
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadStudents(); }, [loadStudents]);
  useEffect(() => {
    const channel = supabase.channel("mobile-cr-students")
      .on("postgres_changes", { event: "*", schema: "public", table: "students" }, () => { void loadStudents(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadStudents]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return students.filter((student) => student.full_name.toLowerCase().includes(term) || student.erp_id.toLowerCase().includes(term));
  }, [search, students]);
  const completed = students.filter((student) => student.profile_completed).length;

  const remind = async (student: Student) => {
    const phone = (student.mobile ?? "").replace(/\D/g, "");
    if (!phone) return;
    const message = encodeURIComponent(`Hello ${student.full_name}, please complete your ClassERP profile. Your ERP ID is ${student.erp_id}.`);
    const url = `https://wa.me/${phone.length === 10 ? `91${phone}` : phone}?text=${message}`;
    try {
      await Linking.openURL(url);
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : "Could not open WhatsApp.");
    }
  };

  return (
    <MobilePage title="Students Directory" subtitle={`${students.length} enrolled students · ${completed} profiles completed`}>
      <View className="flex-row items-center gap-2 rounded-xl border border-border bg-surface px-3">
        <MaterialIcons name="search" size={20} color="#64748B" />
        <TextInput value={search} onChangeText={setSearch} placeholder="Search name or ERP ID" placeholderTextColor="#94A3B8" className="h-11 flex-1 text-sm text-text" />
      </View>
      {error && <Text className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</Text>}
      {loading ? <ActivityIndicator size="large" color="#4F46E5" /> : filtered.length === 0 ? (
        <EmptyState title="No matching students" message="Try a different name or ERP ID." />
      ) : filtered.map((student) => (
        <View key={student.id} className="gap-3 rounded-2xl border border-border bg-surface p-4">
          <View className="flex-row items-start gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Text className="font-bold text-primary">{String(student.class_roll).padStart(2, "0")}</Text>
            </View>
            <View className="flex-1">
              <Text className="font-semibold text-text">{student.full_name}</Text>
              <Text className="mt-0.5 font-mono text-xs text-text-muted">{student.erp_id}</Text>
              <Text className="mt-2 text-sm text-text-muted">{student.mobile ?? "No mobile"} · {student.email ?? "No email"}</Text>
            </View>
            <View className={`rounded-full px-2.5 py-1 ${student.profile_completed ? "bg-success-soft" : "bg-warning-soft"}`}>
              <Text className={`text-[10px] font-semibold ${student.profile_completed ? "text-success" : "text-warning"}`}>
                {student.profile_completed ? "Complete" : "Pending"}
              </Text>
            </View>
          </View>
          {!student.profile_completed && student.mobile && (
            <Pressable onPress={() => { void remind(student); }} className="flex-row items-center justify-center gap-2 rounded-lg bg-success-soft py-2.5">
              <MaterialIcons name="chat" size={17} color="#16A34A" />
              <Text className="text-sm font-semibold text-success">Send WhatsApp reminder</Text>
            </Pressable>
          )}
        </View>
      ))}
    </MobilePage>
  );
}

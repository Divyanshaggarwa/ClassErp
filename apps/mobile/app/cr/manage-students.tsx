import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { callMobileAdmin } from "@/lib/backend";
import { supabase } from "@/lib/supabase";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";

type Student = {
  id: string;
  class_roll: number;
  full_name: string;
  erp_id: string;
  father_name: string | null;
  mobile: string | null;
  email: string | null;
  university_roll: string | null;
  custom_data: Record<string, unknown> | null;
  profile_completed: boolean;
};

const emptyAddForm = {
  fullName: "",
  erpId: "",
  classRoll: "",
  fatherName: "",
  mobile: "",
  email: "",
  univRoll: "",
};

export default function MasterDatabaseScreen() {
  const [unlocked, setUnlocked] = useState(false);
  const [password, setPassword] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Student | null>(null);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState(emptyAddForm);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    if (!unlocked) return;
    setLoading(true);
    const { data, error: queryError } = await supabase.from("students").select("*").order("class_roll");
    if (queryError) setError(queryError.message);
    else {
      setStudents((data ?? []) as Student[]);
      setError(null);
    }
    setLoading(false);
  }, [unlocked]);

  useEffect(() => { void loadStudents(); }, [loadStudents]);
  useEffect(() => {
    if (!unlocked) return;
    const channel = supabase.channel("mobile-cr-master-students")
      .on("postgres_changes", { event: "*", schema: "public", table: "students" }, () => { void loadStudents(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadStudents, unlocked]);

  const unlock = async () => {
    if (!password) {
      setError("Enter the Master Database password.");
      return;
    }
    setUnlocking(true);
    setError(null);
    try {
      const result = await callMobileAdmin<{ success: boolean }>("verify-master-password", { password });
      if (!result.success) throw new Error("Master Database password verification failed.");
      setError(null);
      setUnlocked(true);
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Could not verify the Master Database password.");
    } finally {
      setUnlocking(false);
      setPassword("");
    }
  };

  const openEditor = (student: Student) => {
    setEditing(student);
    setEditForm({
      full_name: student.full_name,
      class_roll: String(student.class_roll),
      father_name: student.father_name ?? "",
      mobile: student.mobile ?? "",
      email: student.email ?? "",
      university_roll: student.university_roll ?? "",
      custom_data: JSON.stringify(student.custom_data ?? {}, null, 2),
    });
  };

  const saveStudent = async () => {
    if (!editing) return;
    let customData: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(editForm.custom_data || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Custom data must be a JSON object.");
      }
      customData = parsed as Record<string, unknown>;
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "Custom data must be valid JSON.");
      return;
    }
    const roll = Number(editForm.class_roll);
    if (!Number.isInteger(roll) || roll < 1) {
      setError("Enter a valid positive class roll number.");
      return;
    }
    setSaving(true);
    try {
      await callMobileAdmin("update-student", {
        studentId: editing.id,
        updates: {
          full_name: editForm.full_name.trim(),
          class_roll: roll,
          father_name: editForm.father_name.trim() || null,
          mobile: editForm.mobile.trim() || null,
          email: editForm.email.trim() || null,
          university_roll: editForm.university_roll.trim() || null,
          custom_data: customData,
        },
      });
      setEditing(null);
      setError(null);
      await loadStudents();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update this student.");
    } finally {
      setSaving(false);
    }
  };

  const addStudent = async () => {
    setAddError(null);
    const fullName = addForm.fullName.trim();
    const erpId = addForm.erpId.trim();
    const classRoll = Number(addForm.classRoll);
    if (!fullName || !erpId || !addForm.classRoll) {
      setAddError("Name, ERP ID, and class roll are required.");
      return;
    }
    if (!Number.isInteger(classRoll) || classRoll < 1) {
      setAddError("Enter a valid positive class roll number.");
      return;
    }
    setAdding(true);
    try {
      const result = await callMobileAdmin<{ success: boolean }>("create-student", {
        ...addForm,
        fullName,
        erpId,
        classRoll,
      });
      if (!result?.success) throw new Error("The server did not confirm the student was created.");
      setAddOpen(false);
      setAddForm(emptyAddForm);
      setError(null);
      await loadStudents();
      Alert.alert("Student added", `Initial password: ${erpId}`);
    } catch (addError) {
      const message = addError instanceof Error ? addError.message : "Could not add this student.";
      setAddError(message);
      Alert.alert("Could not add student", message);
    } finally {
      setAdding(false);
    }
  };

  const resetPassword = (student: Student) => {
    Alert.alert("Reset student password?", `${student.full_name} will need to sign in with their ERP ID and set a new password.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Reset password",
        style: "destructive",
        onPress: () => {
          void callMobileAdmin("reset-student-password", { studentId: student.id })
            .then(() => Alert.alert("Password reset", "The student must change their password at next sign in."))
            .catch((resetError) => setError(resetError instanceof Error ? resetError.message : "Could not reset the password."));
        },
      },
    ]);
  };

  const deleteStudent = (student: Student) => {
    Alert.alert("Delete student?", `This permanently deletes ${student.full_name}'s record.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void callMobileAdmin("delete-student", { studentId: student.id })
            .then(() => loadStudents())
            .catch((deleteError) => setError(deleteError instanceof Error ? deleteError.message : "Could not delete the student."));
        },
      },
    ]);
  };

  const updateEdit = (key: string, value: string) => setEditForm((current) => ({ ...current, [key]: value }));
  const updateAdd = (key: keyof typeof emptyAddForm, value: string) => setAddForm((current) => ({ ...current, [key]: value }));

  if (!unlocked) {
    return (
      <MobilePage title="Master Database" subtitle="Enter the Master Database password to access sensitive student records.">
        <View className="items-center gap-4 rounded-2xl border border-border bg-surface p-6">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-danger-soft">
            <MaterialIcons name="lock" size={27} color="#DC2626" />
          </View>
          <Text className="text-center text-base font-semibold text-text">CR access · password required</Text>
          <Text className="text-center text-sm text-text-muted">The password is verified securely by the ClassERP backend.</Text>
          <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="Master Database password" placeholderTextColor="#94A3B8" className="h-12 w-full rounded-xl border border-border bg-surface-subtle px-3 text-center text-text" />
          {error && <Text className="text-center text-sm text-danger">{error}</Text>}
          <Pressable disabled={unlocking} onPress={() => { void unlock(); }} className="h-11 w-full items-center justify-center rounded-xl bg-primary disabled:opacity-50">
            <Text className="font-semibold text-white">{unlocking ? "Verifying..." : "Unlock database"}</Text>
          </Pressable>
        </View>
      </MobilePage>
    );
  }

  return (
    <MobilePage title="Master Database" subtitle={`${students.length} student records · sensitive information`}>
      <View className="flex-row gap-2">
        <Pressable onPress={() => { setAddError(null); setAddOpen(true); }} className="h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-primary">
          <MaterialIcons name="person-add" size={19} color="#FFFFFF" />
          <Text className="font-semibold text-white">Add student</Text>
        </Pressable>
        <Pressable onPress={() => setUnlocked(false)} className="h-11 flex-row items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4">
          <MaterialIcons name="lock" size={18} color="#64748B" />
          <Text className="font-semibold text-text">Lock</Text>
        </Pressable>
      </View>
      {error && <Text className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</Text>}
      {loading ? <ActivityIndicator size="large" color="#4F46E5" /> : students.length === 0 ? (
        <EmptyState title="No student records" message="Add students to the class database." />
      ) : students.map((student) => (
        <View key={student.id} className="gap-3 rounded-2xl border border-border bg-surface p-4">
          <View className="flex-row items-start gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary/10"><Text className="font-bold text-primary">{String(student.class_roll).padStart(2, "0")}</Text></View>
            <View className="flex-1">
              <Text className="font-semibold text-text">{student.full_name}</Text>
              <Text className="mt-0.5 font-mono text-xs text-text-muted">{student.erp_id}</Text>
              <Text className="mt-2 text-xs text-text-muted">{student.mobile ?? "No mobile"} · {student.email ?? "No email"}</Text>
              <Text className="mt-1 text-[11px] text-text-muted">{Object.keys(student.custom_data ?? {}).length} custom fields · {student.profile_completed ? "Profile complete" : "Profile pending"}</Text>
            </View>
          </View>
          <View className="flex-row gap-2 border-t border-border pt-3">
            <Pressable onPress={() => openEditor(student)} className="h-9 flex-1 flex-row items-center justify-center gap-1 rounded-lg border border-border">
              <MaterialIcons name="edit" size={16} color="#475569" /><Text className="text-xs font-semibold text-text">Edit</Text>
            </Pressable>
            <Pressable onPress={() => resetPassword(student)} className="h-9 flex-1 flex-row items-center justify-center gap-1 rounded-lg bg-warning-soft">
              <MaterialIcons name="key" size={16} color="#D97706" /><Text className="text-xs font-semibold text-warning">Reset password</Text>
            </Pressable>
            <Pressable onPress={() => deleteStudent(student)} className="h-9 w-10 items-center justify-center rounded-lg bg-danger-soft">
              <MaterialIcons name="delete-outline" size={18} color="#DC2626" />
            </Pressable>
          </View>
        </View>
      ))}

      <Modal visible={editing !== null} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="max-h-[92%] rounded-t-3xl bg-surface">
            <View className="flex-row items-center justify-between border-b border-border p-4">
              <Text className="text-lg font-bold text-text">Edit student record</Text>
              <Pressable onPress={() => setEditing(null)}><MaterialIcons name="close" size={23} color="#64748B" /></Pressable>
            </View>
            <ScrollView className="px-4" contentContainerStyle={{ gap: 11, paddingVertical: 15 }}>
              {[
                ["full_name", "Full name"],
                ["class_roll", "Class roll"],
                ["father_name", "Father's name"],
                ["mobile", "Mobile"],
                ["email", "Email"],
                ["university_roll", "University roll"],
                ["custom_data", "Custom data (JSON)"],
              ].map(([key, label]) => (
                <View key={key} className="gap-1">
                  <Text className="text-xs font-semibold text-text-muted">{label}</Text>
                  <TextInput
                    value={editForm[key] ?? ""}
                    onChangeText={(value) => updateEdit(key, value)}
                    multiline={key === "custom_data"}
                    keyboardType={key === "class_roll" ? "number-pad" : "default"}
                    className={`rounded-xl border border-border bg-surface-subtle px-3 text-sm text-text ${key === "custom_data" ? "min-h-28 py-3 font-mono" : "h-11"}`}
                  />
                </View>
              ))}
            </ScrollView>
            <View className="flex-row gap-2 border-t border-border p-4">
              <Pressable onPress={() => setEditing(null)} className="h-11 flex-1 items-center justify-center rounded-xl border border-border"><Text className="font-semibold text-text">Cancel</Text></Pressable>
              <Pressable disabled={saving} onPress={() => { void saveStudent(); }} className="h-11 flex-1 items-center justify-center rounded-xl bg-primary disabled:opacity-50"><Text className="font-semibold text-white">{saving ? "Saving..." : "Save changes"}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={addOpen} transparent animationType="slide" onRequestClose={() => setAddOpen(false)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="max-h-[92%] rounded-t-3xl bg-surface">
            <View className="flex-row items-center justify-between border-b border-border p-4">
              <Text className="text-lg font-bold text-text">Add student</Text>
              <Pressable onPress={() => setAddOpen(false)}><MaterialIcons name="close" size={23} color="#64748B" /></Pressable>
            </View>
            <ScrollView className="px-4" contentContainerStyle={{ gap: 11, paddingVertical: 15 }}>
              {[
                ["classRoll", "Class roll *"],
                ["erpId", "ERP ID *"],
                ["fullName", "Full name *"],
                ["fatherName", "Father's name"],
                ["mobile", "Mobile"],
                ["email", "Personal email"],
                ["univRoll", "University roll"],
              ].map(([key, label]) => (
                <View key={key} className="gap-1">
                  <Text className="text-xs font-semibold text-text-muted">{label}</Text>
                  <TextInput
                    value={addForm[key as keyof typeof emptyAddForm]}
                    onChangeText={(value) => updateAdd(key as keyof typeof emptyAddForm, value)}
                    keyboardType={key === "classRoll" || key === "mobile" ? "number-pad" : "default"}
                    autoCapitalize={key === "email" ? "none" : "sentences"}
                    className="h-11 rounded-xl border border-border bg-surface-subtle px-3 text-sm text-text"
                  />
                  {key === "email" && <Text className="text-[11px] text-text-muted">Contact email only; the student signs in with their ERP ID.</Text>}
                </View>
              ))}
            </ScrollView>
            {addError && <Text className="mx-4 mb-3 rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{addError}</Text>}
            <View className="flex-row gap-2 border-t border-border p-4">
              <Pressable onPress={() => setAddOpen(false)} className="h-11 flex-1 items-center justify-center rounded-xl border border-border"><Text className="font-semibold text-text">Cancel</Text></Pressable>
              <Pressable disabled={adding} onPress={() => { void addStudent(); }} className="h-11 flex-1 items-center justify-center rounded-xl bg-primary disabled:opacity-50"><Text className="font-semibold text-white">{adding ? "Adding..." : "Create account"}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </MobilePage>
  );
}

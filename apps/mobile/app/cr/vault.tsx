import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, Text, TextInput, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { MobilePage, EmptyState } from "@/components/ui/MobilePage";

type VaultItem = {
  id: string;
  parent_id: string | null;
  name: string;
  type: "folder" | "file";
  file_url: string | null;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
};
type Breadcrumb = { id: string | null; name: string };

export default function CRVaultScreen() {
  const { profile } = useAuth();
  const [items, setItems] = useState<VaultItem[]>([]);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>([{ id: null, name: "Vault" }]);
  const [folderName, setFolderName] = useState("");
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    let query = supabase.from("vault_items").select("*").order("type", { ascending: false }).order("name");
    query = folderId ? query.eq("parent_id", folderId) : query.is("parent_id", null);
    const { data, error: queryError } = await query;
    if (queryError) setError(queryError.message);
    else {
      setItems(data ?? []);
      setError(null);
    }
    setLoading(false);
  }, [folderId]);

  useEffect(() => { void loadItems(); }, [loadItems]);
  useEffect(() => {
    const channel = supabase.channel("mobile-cr-vault")
      .on("postgres_changes", { event: "*", schema: "public", table: "vault_items" }, () => { void loadItems(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadItems]);

  const createFolder = async () => {
    if (!folderName.trim() || !profile) return;
    setCreating(true);
    const { error: insertError } = await supabase.from("vault_items").insert({
      parent_id: folderId,
      name: folderName.trim(),
      type: "folder",
      uploaded_by: profile.id,
    });
    setCreating(false);
    if (insertError) setError(insertError.message);
    else {
      setFolderName("");
      setError(null);
      await loadItems();
    }
  };

  const uploadFile = async () => {
    if (!profile) return;
    try {
      const selection = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, type: "*/*" });
      if (selection.canceled) return;
      const asset = selection.assets[0];
      setUploading(true);
      const localFile = await fetch(asset.uri);
      if (!localFile.ok) throw new Error("Could not read the selected file.");
      const file = await localFile.blob();
      const extension = asset.name.includes(".") ? asset.name.split(".").pop() : "";
      const objectName = `${Date.now()}-${Math.random().toString(36).slice(2)}${extension ? `.${extension}` : ""}`;
      const { error: uploadError } = await supabase.storage.from("vault").upload(objectName, file, {
        contentType: asset.mimeType ?? "application/octet-stream",
        upsert: false,
      });
      if (uploadError) throw uploadError;

      const { data: publicUrl } = supabase.storage.from("vault").getPublicUrl(objectName);
      const { error: insertError } = await supabase.from("vault_items").insert({
        parent_id: folderId,
        name: asset.name,
        type: "file",
        file_url: publicUrl.publicUrl,
        file_type: extension?.toUpperCase() ?? null,
        file_size: asset.size ?? null,
        uploaded_by: profile.id,
      });
      if (insertError) {
        const { error: cleanupError } = await supabase.storage.from("vault").remove([objectName]);
        if (cleanupError) throw new Error(`${insertError.message} The uploaded file could not be removed: ${cleanupError.message}`);
        throw insertError;
      }
      setError(null);
      await loadItems();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Could not upload the selected file.");
    } finally {
      setUploading(false);
    }
  };

  const openFolder = (item: VaultItem) => {
    setFolderId(item.id);
    setBreadcrumbs((current) => [...current, { id: item.id, name: item.name }]);
  };
  const goToBreadcrumb = (index: number) => {
    const crumb = breadcrumbs[index];
    setFolderId(crumb.id);
    setBreadcrumbs((current) => current.slice(0, index + 1));
  };
  const openFile = async (item: VaultItem) => {
    if (!item.file_url) return;
    try {
      await Linking.openURL(item.file_url);
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : "Could not open this file.");
    }
  };

  return (
    <MobilePage title="Digital Vault" subtitle="Organize and share resources with the class.">
      <View className="flex-row gap-2">
        <TextInput value={folderName} onChangeText={setFolderName} placeholder="New folder name" placeholderTextColor="#94A3B8" className="h-11 flex-1 rounded-xl border border-border bg-surface px-3 text-sm text-text" />
        <Pressable disabled={!folderName.trim() || creating} onPress={() => { void createFolder(); }} className="h-11 flex-row items-center gap-1 rounded-xl border border-border bg-surface px-3 disabled:opacity-50">
          <MaterialIcons name="create-new-folder" size={18} color="#4F46E5" />
          <Text className="text-xs font-semibold text-primary">{creating ? "..." : "Folder"}</Text>
        </Pressable>
      </View>
      <Pressable disabled={uploading} onPress={() => { void uploadFile(); }} className="h-11 flex-row items-center justify-center gap-2 rounded-xl bg-primary disabled:opacity-50">
        <MaterialIcons name={uploading ? "hourglass-top" : "upload-file"} size={19} color="#FFFFFF" />
        <Text className="font-semibold text-white">{uploading ? "Uploading..." : "Choose and upload file"}</Text>
      </Pressable>

      <View className="flex-row flex-wrap items-center gap-1 rounded-xl border border-border bg-surface px-3 py-2">
        {breadcrumbs.map((crumb, index) => (
          <View key={crumb.id ?? "root"} className="flex-row items-center">
            {index > 0 && <MaterialIcons name="chevron-right" size={17} color="#94A3B8" />}
            <Pressable onPress={() => goToBreadcrumb(index)}>
              <Text className={`text-xs ${index === breadcrumbs.length - 1 ? "font-semibold text-text" : "text-text-muted"}`}>{crumb.name}</Text>
            </Pressable>
          </View>
        ))}
      </View>

      {error && <Text className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</Text>}
      {loading ? <ActivityIndicator size="large" color="#4F46E5" /> : items.length === 0 ? (
        <EmptyState title="This folder is empty" message="Create a folder or upload a file to get started." />
      ) : items.map((item) => {
        const isFolder = item.type === "folder";
        const icon = isFolder ? "folder" : item.file_type === "PDF" ? "picture-as-pdf" : "insert-drive-file";
        return (
          <Pressable
            key={item.id}
            onPress={() => { if (isFolder) openFolder(item); else void openFile(item); }}
            className="flex-row items-center gap-3 rounded-xl border border-border bg-surface p-3"
          >
            <View className={`h-10 w-10 items-center justify-center rounded-xl ${isFolder ? "bg-warning-soft" : "bg-primary/10"}`}>
              <MaterialIcons name={icon} size={21} color={isFolder ? "#D97706" : "#4F46E5"} />
            </View>
            <View className="flex-1">
              <Text numberOfLines={1} className="font-medium text-text">{item.name}</Text>
              <Text className="mt-1 text-xs text-text-muted">
                {isFolder ? "Folder" : `${item.file_type ?? "File"} · ${item.file_size ? `${(item.file_size / 1024 / 1024).toFixed(1)} MB` : "Size unknown"}`}
              </Text>
            </View>
            <MaterialIcons name={isFolder ? "chevron-right" : "open-in-new"} size={20} color="#64748B" />
          </Pressable>
        );
      })}
    </MobilePage>
  );
}

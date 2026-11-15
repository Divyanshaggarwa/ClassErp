import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { MobilePage } from "@/components/ui/MobilePage";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

type VaultItem = {
  id: string;
  parent_id: string | null;
  name: string;
  type: "folder" | "file";
  file_url: string | null;
  file_type: string | null;
  file_size: number | null;
};
type Breadcrumb = { id: string | null; name: string };

export default function StudentVaultScreen() {
  const [items, setItems] = useState<VaultItem[]>([]);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>([{ id: null, name: "Class Vault" }]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openingFileId, setOpeningFileId] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    let query = supabase.from("vault_items").select("id, parent_id, name, type, file_url, file_type, file_size").order("type", { ascending: false }).order("name");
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
  const openFolder = (item: VaultItem) => {
    setFolderId(item.id);
    setBreadcrumbs((current) => [...current, { id: item.id, name: item.name }]);
  };
  const goToBreadcrumb = (index: number) => {
    setFolderId(breadcrumbs[index].id);
    setBreadcrumbs((current) => current.slice(0, index + 1));
  };
  const openFile = async (item: VaultItem) => {
    if (!item.file_url) {
      setError("This file does not have a download link.");
      return;
    }
    try {
      setError(null);
      setOpeningFileId(item.id);
      const cacheDirectory = FileSystem.cacheDirectory;
      if (!cacheDirectory) throw new Error("The device cache is unavailable.");
      const safeName = item.name.replace(/[^\w.-]+/g, "_") || item.id;
      const localUri = `${cacheDirectory}${encodeURIComponent(item.id)}-${safeName}`;
      const download = await FileSystem.downloadAsync(item.file_url, localUri);
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error("File sharing is not available on this device.");
      }
      await Sharing.shareAsync(download.uri, {
        mimeType: item.file_type?.toLowerCase().includes("pdf") ? "application/pdf" : undefined,
        dialogTitle: item.name,
      });
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : "Could not open this file.");
    } finally {
      setOpeningFileId(null);
    }
  };

  return (
    <MobilePage title="Class Vault" subtitle="Access notes, files, and resources shared by your CR.">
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
        <View className="items-center rounded-2xl border border-dashed border-border bg-surface px-6 py-10">
          <MaterialIcons name="folder-open" size={30} color="#64748B" />
          <Text className="mt-3 text-base font-semibold text-text">This folder is empty.</Text>
          <Text className="mt-1 text-center text-sm text-text-muted">Your CR has not shared any resources here yet.</Text>
        </View>
      ) : items.map((item) => {
        const isFolder = item.type === "folder";
        return (
          <Pressable
            key={item.id}
            onPress={() => isFolder ? openFolder(item) : void openFile(item)}
            disabled={!isFolder && openingFileId !== null}
            className="flex-row items-center gap-3 rounded-xl border border-border bg-surface p-3"
          >
            <View className={`h-10 w-10 items-center justify-center rounded-xl ${isFolder ? "bg-warning-soft" : "bg-primary/10"}`}>
              <MaterialIcons name={isFolder ? "folder" : item.file_type === "PDF" ? "picture-as-pdf" : "insert-drive-file"} size={21} color={isFolder ? "#D97706" : "#4F46E5"} />
            </View>
            <View className="flex-1">
              <Text numberOfLines={1} className="font-medium text-text">{item.name}</Text>
              <Text className="mt-1 text-xs text-text-muted">{isFolder ? "Folder" : `${item.file_type ?? "File"} · ${item.file_size ? `${(item.file_size / 1024 / 1024).toFixed(1)} MB` : "Size unknown"}`}</Text>
            </View>
            {openingFileId === item.id
              ? <ActivityIndicator size="small" color="#4F46E5" />
              : <MaterialIcons name={isFolder ? "chevron-right" : "file-download"} size={20} color="#64748B" />}
          </Pressable>
        );
      })}
    </MobilePage>
  );
}

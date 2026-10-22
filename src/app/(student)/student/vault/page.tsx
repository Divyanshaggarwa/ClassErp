"use client";
import { useEffect, useState, useCallback } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type VaultItem = {
  id: string;
  parent_id: string | null;
  name: string;
  type: 'folder' | 'file';
  file_url: string | null;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
};

export default function StudentVaultPage() {
  const [items, setItems] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<{id: string | null, name: string}[]>([{ id: null, name: "Class Vault" }]);

    const fetchItems = useCallback(async () => {
    setLoading(true);
    
    let query = supabaseBrowser
      .from("vault_items")
      .select("*")
      .order("type", { ascending: false })
      .order("name", { ascending: true });

    if (currentFolderId) {
      query = query.eq("parent_id", currentFolderId);
    } else {
      query = query.is("parent_id", null);
    }

    const { data, error } = await query;

    if (data) setItems(data);
    if (error) console.error("Error fetching items:", error);
    
    setLoading(false);
  }, [currentFolderId]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const handleOpenFolder = (folder: VaultItem) => {
    setCurrentFolderId(folder.id);
    setBreadcrumbs(prev => [...prev, { id: folder.id, name: folder.name }]);
  };

  const handleBreadcrumbClick = (id: string | null, index: number) => {
    setCurrentFolderId(id);
    setBreadcrumbs(prev => prev.slice(0, index + 1));
  };

  const formatSize = (bytes: number | null) => {
    if (!bytes) return '0 B';
    const k = 1024, sizes = ['B', 'KB', 'MB', 'GB'], i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getFileIcon = (ext: string | null) => {
    if (!ext) return "draft";
    if (['PDF'].includes(ext)) return "picture_as_pdf";
    if (['DOC', 'DOCX'].includes(ext)) return "description";
    if (['XLS', 'XLSX', 'CSV'].includes(ext)) return "table_chart";
    if (['PPT', 'PPTX'].includes(ext)) return "slideshow";
    if (['ZIP', 'RAR'].includes(ext)) return "folder_zip";
    if (['PNG', 'JPG', 'JPEG', 'WEBP'].includes(ext)) return "image";
    return "insert_drive_file";
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-[28px] font-semibold text-text tracking-tight">Class Vault</h1>
        <p className="text-base text-text-muted mt-1">Access notes and resources uploaded by your CR.</p>
      </div>

      {/* Breadcrumbs */}
      <div className="flex items-center gap-2 text-sm text-text-muted bg-surface px-4 py-3 rounded-xl border border-border shadow-sm overflow-x-auto whitespace-nowrap">
        {breadcrumbs.map((bc, i) => (
          <div key={bc.id || 'root'} className="flex items-center gap-2">
            <button onClick={() => handleBreadcrumbClick(bc.id, i)} className={`hover:text-primary transition-colors ${i === breadcrumbs.length - 1 ? 'font-semibold text-text' : ''}`}>
              {bc.name}
            </button>
            {i < breadcrumbs.length - 1 && <span className="material-symbols-outlined text-[16px] opacity-50">chevron_right</span>}
          </div>
        ))}
      </div>

      {loading ? (
        <div className="py-20 flex justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>
      ) : items.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center bg-surface border border-border border-dashed rounded-2xl">
          <span className="material-symbols-outlined text-[40px] text-text-muted opacity-40 mb-2">folder_open</span>
          <p className="text-sm text-text-muted">No resources available in this folder yet.</p>
        </div>
      ) : (
        <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="grid grid-cols-12 px-5 py-3 text-xs uppercase text-text-muted font-semibold border-b border-border/60 bg-surface-subtle/50">
            <div className="col-span-6 sm:col-span-5">Name</div>
            <div className="col-span-3 hidden sm:block">Size/Type</div>
            <div className="col-span-3 hidden sm:block">Date</div>
            <div className="col-span-6 sm:col-span-1 text-right">Action</div>
          </div>
          
          <div className="divide-y divide-border/40">
            {items.map(item => (
              <div key={item.id} className="grid grid-cols-12 items-center px-5 py-3 hover:bg-surface-subtle/30 transition-colors group">
                <div className="col-span-6 sm:col-span-5 flex items-center gap-3 cursor-pointer" onClick={() => item.type === 'folder' && handleOpenFolder(item)}>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.type === 'folder' ? 'bg-amber-500/10 text-amber-500' : 'bg-primary/10 text-primary'}`}>
                    <span className="material-symbols-outlined text-[18px]">
                      {item.type === 'folder' ? 'folder' : getFileIcon(item.file_type)}
                    </span>
                  </div>
                  <span className={`text-sm font-medium truncate ${item.type === 'folder' ? 'text-text group-hover:text-primary transition-colors' : 'text-text'}`}>
                    {item.name}
                  </span>
                </div>

                <div className="col-span-3 hidden sm:block text-xs text-text-muted">
                  {item.type === 'folder' ? 'Folder' : `${item.file_type} • ${formatSize(item.file_size)}`}
                </div>

                <div className="col-span-3 hidden sm:block text-xs text-text-muted">
                  {new Date(item.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                </div>

                <div className="col-span-6 sm:col-span-1 text-right">
                  {item.type === 'file' ? (
                    <a href={item.file_url!} target="_blank" rel="noreferrer" className="inline-flex h-7 px-3 items-center rounded-md text-primary bg-primary/5 hover:bg-primary/10 text-xs font-medium transition-colors">
                      Open
                    </a>
                  ) : (
                    <button onClick={() => handleOpenFolder(item)} className="inline-flex h-7 px-3 items-center rounded-md text-text-muted bg-surface-subtle hover:bg-surface-container text-xs font-medium transition-colors">
                      Open
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
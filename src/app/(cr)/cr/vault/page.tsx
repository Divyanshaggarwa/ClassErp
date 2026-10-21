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

export default function CRVaultPage() {
  const [items, setItems] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<{id: string | null, name: string}[]>([{ id: null, name: "Root" }]);

  // Modals state
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [isFileModalOpen, setIsFileModalOpen] = useState(false);
  
  // Form state
  const [newFolderName, setNewFolderName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

    const fetchItems = useCallback(async () => {
    setLoading(true);
    
    // Build the query
    let query = supabaseBrowser
      .from("vault_items")
      .select("*")
      .order("type", { ascending: false }) // Folders first
      .order("name", { ascending: true });

    // If we are inside a folder, look for items matching that folder ID
    // If we are at the root (null), look for items where parent_id IS NULL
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

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    const { data: { user } } = await supabaseBrowser.auth.getUser();
    const { data: student } = await supabaseBrowser.from("students").select("id").eq("auth_user_id", user?.id).single();

    const { error } = await supabaseBrowser.from("vault_items").insert({
      parent_id: currentFolderId,
      name: newFolderName.trim(),
      type: 'folder',
      uploaded_by: student?.id
    });

    if (error) alert(error.message);
    else {
      setIsFolderModalOpen(false);
      setNewFolderName("");
      fetchItems();
    }
  };

  const handleUploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      
      // Upload to storage
      const { error: uploadError } = await supabaseBrowser.storage.from("vault").upload(fileName, file);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabaseBrowser.storage.from("vault").getPublicUrl(fileName);
      const { data: { user } } = await supabaseBrowser.auth.getUser();
      const { data: student } = await supabaseBrowser.from("students").select("id").eq("auth_user_id", user?.id).single();

      // Save to DB
      const { error: dbError } = await supabaseBrowser.from("vault_items").insert({
        parent_id: currentFolderId,
        name: file.name,
        type: 'file',
        file_url: publicUrl,
        file_type: fileExt?.toUpperCase(),
        file_size: file.size,
        uploaded_by: student?.id
      });
      if (dbError) throw dbError;

      setIsFileModalOpen(false);
      setFile(null);
      fetchItems();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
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
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold text-text tracking-tight">Digital Vault</h1>
          <p className="text-base text-text-muted mt-1">Manage class resources, notes, and files.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setIsFolderModalOpen(true)} className="h-10 px-4 rounded-lg bg-surface border border-border text-text text-sm font-medium flex items-center gap-2 hover:bg-surface-subtle transition-all shadow-sm">
            <span className="material-symbols-outlined text-[18px] text-text-muted">create_new_folder</span> New Folder
          </button>
          <button onClick={() => setIsFileModalOpen(true)} className="h-10 px-4 rounded-lg bg-primary text-on-primary text-sm font-medium flex items-center gap-2 hover:bg-primary-container transition-all shadow-sm">
            <span className="material-symbols-outlined text-[18px]">upload_file</span> Upload File
          </button>
        </div>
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

      {/* File/Folder Grid */}
      {loading ? (
        <div className="py-20 flex justify-center"><span className="material-symbols-outlined animate-spin text-primary text-[28px]">progress_activity</span></div>
      ) : items.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center bg-surface border border-border border-dashed rounded-2xl">
          <span className="material-symbols-outlined text-[40px] text-text-muted opacity-40 mb-2">folder_open</span>
          <p className="text-sm text-text-muted">This folder is empty.</p>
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
                
                {/* Name & Icon */}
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

                {/* Size/Type */}
                <div className="col-span-3 hidden sm:block text-xs text-text-muted">
                  {item.type === 'folder' ? 'Folder' : `${item.file_type} • ${formatSize(item.file_size)}`}
                </div>

                {/* Date */}
                <div className="col-span-3 hidden sm:block text-xs text-text-muted">
                  {new Date(item.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                </div>

                {/* Action */}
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

      {/* Create Folder Modal */}
      {isFolderModalOpen && (
        <div className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-sm overflow-hidden p-6">
            <h3 className="text-[18px] font-semibold text-text mb-4">Create New Folder</h3>
            <form onSubmit={handleCreateFolder} className="flex flex-col gap-4">
              <input required autoFocus value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="Folder Name (e.g. Unit 1)" className="h-10 px-3 rounded-lg bg-surface-subtle border border-border text-sm focus:outline-none focus:border-primary" />
              <div className="flex justify-end gap-3 mt-2">
                <button type="button" onClick={() => setIsFolderModalOpen(false)} className="h-9 px-4 rounded-lg border border-border text-text text-sm hover:bg-surface-subtle">Cancel</button>
                <button type="submit" className="h-9 px-5 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-container">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload File Modal */}
      {isFileModalOpen && (
        <div className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-md overflow-hidden p-6">
            <h3 className="text-[18px] font-semibold text-text mb-4">Upload File</h3>
            <form onSubmit={handleUploadFile} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">Select File</span>
                <input required type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-sm text-text-muted file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20 transition-all" />
              </label>
              <div className="flex justify-end gap-3 mt-4">
                <button type="button" onClick={() => setIsFileModalOpen(false)} className="h-9 px-4 rounded-lg border border-border text-text text-sm hover:bg-surface-subtle">Cancel</button>
                <button type="submit" disabled={uploading || !file} className="h-9 px-5 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-container disabled:opacity-60 flex items-center gap-2">
                  {uploading ? <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span> : "Upload"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
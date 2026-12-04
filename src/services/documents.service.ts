import { api } from './api';
import type { UploadJob } from './uploadJobs.service';

export interface BackendDocument {
  id: string;
  title: string;
  description?: string | null;
  file_name: string;
  file_type: string;
  file_size: number;
  file_path: string;
  folder_id?: string | null;
  folder_name?: string | null;
  owner_id: string;
  owner_name?: string | null;
  department?: string | null;
  status: 'draft' | 'published' | 'archived' | 'pending_review';
  is_starred: boolean;
  version: number;
  last_accessed?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentFilters {
  folder_id?: string;
  department?: string;
  status?: string;
  starred?: boolean;
  owner_id?: string;
  search?: string;
  limit?: number;
  page?: number;
}

function buildQuery(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '');
  if (!entries.length) return '';
  return '?' + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v as string)}`).join('&');
}

export const documentsService = {
  async list(filters?: DocumentFilters): Promise<BackendDocument[]> {
    const query: Record<string, string | undefined> = {
      folder_id: filters?.folder_id,
      department: filters?.department,
      status: filters?.status,
      owner_id: filters?.owner_id,
      search: filters?.search,
      starred: filters?.starred ? 'true' : undefined,
      limit: filters?.limit !== undefined ? String(filters.limit) : undefined,
      page: filters?.page !== undefined ? String(filters.page) : undefined,
    };
    const data = await api.get<{ documents: BackendDocument[] }>(`/documents${buildQuery(query)}`);
    return data.documents ?? [];
  },

  async get(id: string): Promise<BackendDocument> {
    const data = await api.get<{ document: BackendDocument }>(`/documents/${id}`);
    return data.document;
  },

  async getPreviewBlob(id: string): Promise<Blob> {
    return api.getBlob(`/documents/${id}/stream`);
  },

  async upload(file: File, meta: {
    title?: string;
    description?: string;
    folder_id?: string;
    department?: string;
    status?: string;
  }): Promise<BackendDocument> {
    const formData = new FormData();
    formData.append('file', file);
    if (meta.title) formData.append('title', meta.title);
    if (meta.description) formData.append('description', meta.description);
    if (meta.folder_id) formData.append('folder_id', meta.folder_id);
    if (meta.department) formData.append('department', meta.department);
    if (meta.status) formData.append('status', meta.status);

    const data = await api.upload<{ document: BackendDocument }>('/documents', formData);
    return data.document;
  },

  // Uploads a batch (optionally with folder structure) in one request. Each
  // entry's relativePath carries its destination — e.g. "ProjectX/Sub/a.pdf"
  // (matching File.webkitRelativePath) — and the server creates any missing
  // subfolders under meta.folder_id. Heavy processing (AV scan for big
  // files, RAG indexing) continues in the background after this resolves;
  // poll the returned job via uploadJobsService for progress.
  async bulkUpload(
    entries: { file: File; relativePath: string; title?: string }[],
    meta: { folder_id?: string; department?: string; status?: string },
  ): Promise<{ job: UploadJob; documents: BackendDocument[]; errors: { relative_path: string; error: string }[] }> {
    const formData = new FormData();

    const manifest = entries.map((entry, i) => ({
      id: String(i),
      relative_path: entry.relativePath,
      title: entry.title ?? '',
    }));
    formData.append('manifest', JSON.stringify(manifest));

    entries.forEach((entry, i) => {
      formData.append(`file_${i}`, entry.file, entry.file.name);
    });

    if (meta.folder_id) formData.append('folder_id', meta.folder_id);
    if (meta.department) formData.append('department', meta.department);
    if (meta.status) formData.append('status', meta.status);

    return api.upload('/documents/bulk-upload', formData);
  },

  async update(id: string, payload: Partial<BackendDocument>): Promise<BackendDocument> {
    const data = await api.patch<{ document: BackendDocument }>(`/documents/${id}`, payload);
    return data.document;
  },

  async moveToFolder(id: string, folderId: string | null): Promise<BackendDocument> {
    const data = await api.patch<{ document: BackendDocument }>(`/documents/${id}`, { folder_id: folderId });
    return data.document;
  },

  async copy(id: string, folderId?: string | null): Promise<BackendDocument> {
    const data = await api.post<{ document: BackendDocument }>(`/documents/${id}/copy`, { folder_id: folderId ?? null });
    return data.document;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/documents/${id}`);
  },

  async toggleStar(id: string): Promise<boolean> {
    const data = await api.post<{ is_starred: boolean }>(`/documents/${id}/star`);
    return data.is_starred;
  },

  async getPresignedUrl(id: string): Promise<{ url: string; file_name: string }> {
    return api.get<{ url: string; file_name: string }>(`/documents/${id}/download`);
  },

  async download(id: string, fileName: string): Promise<void> {
    const { url, file_name } = await this.getPresignedUrl(id);
    const a = globalThis.document.createElement('a');
    a.href = url;
    a.download = file_name || fileName;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  },
};
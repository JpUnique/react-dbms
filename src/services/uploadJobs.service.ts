import { api } from './api';

export interface UploadJobItem {
  id: string;
  job_id: string;
  document_id?: string | null;
  relative_path: string;
  file_name: string;
  file_size: number;
  content_type?: string | null;
  needs_scan: boolean;
  status: 'pending' | 'processing' | 'done' | 'failed' | 'skipped';
  attempts: number;
  last_error?: string | null;
  created_at: string;
  updated_at: string;
}

export interface UploadJob {
  id: string;
  owner_id: string;
  kind: 'single' | 'bulk' | 'folder';
  status: 'pending' | 'processing' | 'completed' | 'completed_with_errors' | 'failed' | 'cancelled';
  total_items: number;
  completed_items: number;
  failed_items: number;
  root_folder_id?: string | null;
  label?: string | null;
  created_at: string;
  updated_at: string;
  started_at?: string | null;
  completed_at?: string | null;
  items?: UploadJobItem[];
}

export const TERMINAL_JOB_STATUSES = new Set<UploadJob['status']>([
  'completed', 'completed_with_errors', 'failed', 'cancelled',
]);

export const uploadJobsService = {
  async list(limit = 20): Promise<UploadJob[]> {
    const data = await api.get<{ jobs: UploadJob[] }>(`/upload-jobs?limit=${limit}`);
    return data.jobs ?? [];
  },

  async get(id: string): Promise<UploadJob> {
    const data = await api.get<{ job: UploadJob }>(`/upload-jobs/${id}`);
    return data.job;
  },
};

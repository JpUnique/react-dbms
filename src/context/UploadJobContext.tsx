import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { uploadJobsService, TERMINAL_JOB_STATUSES, type UploadJob } from '@/services';

interface UploadJobContextType {
  activeJobs: UploadJob[];
  startTracking: (jobId: string) => void;
  dismissJob: (jobId: string) => void;
}

const UploadJobContext = createContext<UploadJobContextType | undefined>(undefined);

// Faster than the notification bell's 30s (TopBar.tsx) since this tracks an
// upload the user is actively watching, not a background mailbox check.
const POLL_INTERVAL_MS = 4000;

export const UploadJobProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeJobs, setActiveJobs] = useState<UploadJob[]>([]);
  const trackedIds = useRef<Set<string>>(new Set());

  const poll = useCallback(async () => {
    if (trackedIds.current.size === 0) return;

    const results = await Promise.all(
      Array.from(trackedIds.current).map(id => uploadJobsService.get(id).catch(() => null)),
    );
    const jobs = results.filter((j): j is UploadJob => j !== null);

    setActiveJobs(jobs);

    const finished = jobs.filter(j => TERMINAL_JOB_STATUSES.has(j.status));
    if (finished.some(j => j.kind === 'folder')) {
      // A folder upload may have created new subfolders — let the sidebar's
      // FolderTree (Sidebar.tsx) pick them up via its existing refresh hook.
      window.dispatchEvent(new Event('folders-updated'));
    }
    finished.forEach(j => trackedIds.current.delete(j.id));
  }, []);

  useEffect(() => {
    const id = setInterval(poll, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [poll]);

  const startTracking = useCallback((jobId: string) => {
    trackedIds.current.add(jobId);
    uploadJobsService.get(jobId)
      .then(job => setActiveJobs(prev => [...prev.filter(j => j.id !== jobId), job]))
      .catch(() => {});
  }, []);

  const dismissJob = useCallback((jobId: string) => {
    trackedIds.current.delete(jobId);
    setActiveJobs(prev => prev.filter(j => j.id !== jobId));
  }, []);

  return (
    <UploadJobContext.Provider value={{ activeJobs, startTracking, dismissJob }}>
      {children}
    </UploadJobContext.Provider>
  );
};

export const useUploadJobs = () => {
  const ctx = useContext(UploadJobContext);
  if (!ctx) throw new Error('useUploadJobs must be used within UploadJobProvider');
  return ctx;
};

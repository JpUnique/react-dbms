import React from 'react';
import { useUploadJobs } from '@/context/UploadJobContext';
import { TERMINAL_JOB_STATUSES } from '@/services';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Loader2, CheckCircle2, AlertTriangle, X } from 'lucide-react';

const KIND_LABEL: Record<string, string> = {
  single: 'Uploading',
  bulk: 'Bulk upload',
  folder: 'Folder upload',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Queued',
  processing: 'Processing…',
  completed: 'Completed',
  completed_with_errors: 'Completed with errors',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

// Renders once in MainLayout so background upload progress survives
// navigation between pages — state lives in UploadJobContext, not here.
const UploadTray: React.FC = () => {
  const { activeJobs, dismissJob } = useUploadJobs();

  if (activeJobs.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 w-80 space-y-2">
      {activeJobs.map(job => {
        const total = Math.max(job.total_items, 1);
        const done = job.completed_items + job.failed_items;
        const pct = Math.min(100, Math.round((done / total) * 100));
        const isTerminal = TERMINAL_JOB_STATUSES.has(job.status);

        return (
          <Card key={job.id} className="p-3 shadow-lg">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2 text-sm font-medium">
                {job.status === 'failed' ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                ) : isTerminal ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />
                )}
                {KIND_LABEL[job.kind] ?? 'Uploading'}
              </div>
              {isTerminal && (
                <button
                  type="button"
                  className="h-5 w-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0"
                  onClick={() => dismissJob(job.id)}
                  aria-label="Dismiss"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <Progress value={pct} className="h-1.5" />
            <p className="text-xs text-muted-foreground mt-1">
              {STATUS_LABEL[job.status] ?? job.status} · {done}/{job.total_items}
              {job.failed_items > 0 && ` · ${job.failed_items} failed`}
            </p>
          </Card>
        );
      })}
    </div>
  );
};

export default UploadTray;

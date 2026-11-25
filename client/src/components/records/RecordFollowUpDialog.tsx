import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { api, errorMessage } from '@/lib/api';
import type { RecordDetail } from '@/lib/types';
import { ActionDialog } from './ActionDialog';

/**
 * "Update" from a table row: loads the record's primary follow-up and opens the same
 * Update follow-up dialog as the record page.
 */
export function RecordFollowUpDialog({ recordId, onClose }: { recordId: number; onClose: () => void }) {
  const q = useQuery({ queryKey: ['record', recordId], queryFn: () => api.get<RecordDetail>(`/records/${recordId}`) });
  const primary = q.data?.actions.find((a) => a.isPrimary);

  useEffect(() => {
    if (q.error) {
      toast.error(errorMessage(q.error));
      onClose();
    } else if (q.data && !primary) {
      toast.error('This record has no follow-up to update.');
      onClose();
    }
  }, [q.error, q.data, primary, onClose]);

  if (!primary) return null;
  return <ActionDialog recordId={recordId} action={primary} open onOpenChange={(o) => !o && onClose()} />;
}

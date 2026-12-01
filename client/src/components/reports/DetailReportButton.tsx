import { FileDown, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { download, errorMessage } from '@/lib/api';

/**
 * "Download report" on the detail page of an EOS record or a patching finding (2026-12-01):
 * everything the page shows except Source and provenance, as a PDF (PDF only).
 */
export function DetailReportButton({ path, noun }: { path: string; noun: 'record' | 'finding' }) {
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try {
      await download(path, `${noun}-report.pdf`);
      toast.success('Report downloaded');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button variant="outline" size="sm" disabled={busy} onClick={run} title="PDF of everything on this page except Source">
      {busy ? <Loader2 className="animate-spin" /> : <FileDown />}
      Download report
    </Button>
  );
}

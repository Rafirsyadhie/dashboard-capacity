import { Download, FileUp } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, PageHeader } from '@/components/common/states';
import { ImportDialog } from '@/components/import/ImportDialog';
import { ImportHistoryTable } from '@/components/import/ImportHistoryTable';
import { Button } from '@/components/ui/button';
import { download, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { IMPORT_KIND } from '@/lib/imports';

const cfg = IMPORT_KIND.INVENTORY;

/**
 * Import CMDB (2026-12-11, at the project owner's request): the one place to import the inventory.
 * One file fills every inventory page, so the Operating System, DB and Hardware pages have no
 * Import button of their own. Below: the CMDB imports, each opening its details and results.
 */
export function CmdbImportPage() {
  const { can } = useAuth();
  const [importing, setImporting] = useState(false);
  return (
    <>
      <PageHeader
        eyebrow="Inventory"
        title="Import CMDB"
        description="One file fills the whole inventory; each row appears on Operating System, DB or Hardware according to its columns."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => download(cfg.template.url, cfg.template.file).catch((e) => toast.error(errorMessage(e)))}>
              <Download />
              Download template
            </Button>
            {can('import.run') && (
              <Button size="sm" onClick={() => setImporting(true)}>
                <FileUp />
                Import
              </Button>
            )}
          </>
        }
      />
      <h2 className="mb-2 text-sm font-semibold text-foreground">Imports</h2>
      <ImportHistoryTable
        category="INVENTORY"
        back={{ to: cfg.path, label: cfg.page }}
        empty={<EmptyState icon={FileUp} title="No CMDB imports yet" description="Each import appears here with its results." />}
      />
      {importing && <ImportDialog kind="INVENTORY" open onOpenChange={setImporting} />}
    </>
  );
}

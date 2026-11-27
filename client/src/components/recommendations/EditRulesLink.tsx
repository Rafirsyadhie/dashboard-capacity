import { Settings } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';

/** Settings → Recommendations, opened on the EOS or Patching rules. Shown only to users who may change them. */
export const settingsRulesPath = (type: 'eos' | 'patching') => `/settings?tab=recommendations&type=${type}`;

export function EditRulesLink({ type }: { type: 'eos' | 'patching' }) {
  const { can } = useAuth();
  if (!can('settings.manage')) return null;
  return (
    <div className="flex justify-end border-t pt-3">
      <Button asChild variant="outline" size="sm">
        <Link to={settingsRulesPath(type)}>
          <Settings />
          Edit rules
        </Link>
      </Button>
    </div>
  );
}

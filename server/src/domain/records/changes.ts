import { invalidateCache } from '../../lib/cache';
import { recomputeRecommendations } from '../recommendation/service';

/** Keep derived data in step after records or actions change. */
export async function afterRecordsChanged(recordIds?: number[]): Promise<void> {
  await recomputeRecommendations(recordIds);
  invalidateCache();
}

import { invalidateCache } from '../../lib/cache.js';
import { recomputeRecommendations } from '../recommendation/service.js';

/** Keep derived data in step after records or actions change. */
export async function afterRecordsChanged(recordIds) {
  await recomputeRecommendations(recordIds);
  invalidateCache();
}

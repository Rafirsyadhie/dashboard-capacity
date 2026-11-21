/** Recompute every stored recommendation.   Run: npm run recommendations:recompute -w server */
import '../config/env';
import { recomputeRecommendations } from '../domain/recommendation/service';
import { prisma } from '../lib/prisma';

recomputeRecommendations()
  .then((n) => console.log(`Recomputed recommendations for ${n} records.`))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

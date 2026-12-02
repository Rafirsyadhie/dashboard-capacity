/** Recompute every stored recommendation.   Run: npm run recommendations:recompute -w server */
import '../config/env.js';
import { recomputeRecommendations } from '../domain/recommendation/service.js';
import { prisma } from '../lib/prisma.js';

recomputeRecommendations()
  .then((n) => console.log(`Recomputed recommendations for ${n} records.`))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

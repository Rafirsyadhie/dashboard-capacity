-- A record whose follow-up is completed shows the phase "Completed" (2026-12-09).
-- Existing records move to it at the server's startup recompute.
ALTER TYPE "EosPhase" ADD VALUE 'COMPLETED';

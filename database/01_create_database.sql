-- =============================================================================
-- EOS Monitoring System — database and application user
-- Run once as a MySQL administrator (e.g. root) from DBeaver or the mysql CLI.
-- Replace CHANGE_ME with a strong password and put the same value in server/.env.
-- =============================================================================

CREATE DATABASE IF NOT EXISTS eos_monitoring
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

-- Empty database used by `prisma migrate dev` to validate new migrations.
-- Not needed on production servers (they only run `prisma migrate deploy`).
CREATE DATABASE IF NOT EXISTS eos_monitoring_shadow
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

-- Least-privilege application account: rights on the EOS databases only.
CREATE USER IF NOT EXISTS 'eos_app'@'localhost' IDENTIFIED BY 'CHANGE_ME';
CREATE USER IF NOT EXISTS 'eos_app'@'127.0.0.1' IDENTIFIED BY 'CHANGE_ME';

GRANT ALL PRIVILEGES ON eos_monitoring.*        TO 'eos_app'@'localhost', 'eos_app'@'127.0.0.1';
GRANT ALL PRIVILEGES ON eos_monitoring_shadow.* TO 'eos_app'@'localhost', 'eos_app'@'127.0.0.1';

FLUSH PRIVILEGES;

-- Optional read-only account for people who only inspect data in DBeaver.
-- CREATE USER IF NOT EXISTS 'eos_readonly'@'%' IDENTIFIED BY 'CHANGE_ME';
-- GRANT SELECT ON eos_monitoring.* TO 'eos_readonly'@'%';

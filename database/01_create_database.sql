-- =============================================================================
-- EOS Monitoring System — database and application user (PostgreSQL)
-- Run once as the PostgreSQL superuser (postgres), from DBeaver or psql:
--   psql -U postgres -d postgres -f database/01_create_database.sql
-- Replace CHANGE_ME with a strong password and put the same value in server/.env.
-- On this laptop, scripts/pg-setup.ps1 (npm run local:pg-setup) does the same with a random password.
-- =============================================================================

-- Least-privilege application account: owns the EOS databases, nothing else.
CREATE ROLE eos_app LOGIN PASSWORD 'CHANGE_ME';
-- The app stores dates in UTC; the session time zone must be UTC as well.
ALTER ROLE eos_app SET timezone TO 'UTC';

CREATE DATABASE eos_monitoring OWNER eos_app ENCODING 'UTF8' TEMPLATE template0;
ALTER DATABASE eos_monitoring SET timezone TO 'UTC';

-- Empty database used by `prisma migrate dev` to validate new migrations.
-- Not needed on production servers (they only run `prisma migrate deploy`).
CREATE DATABASE eos_monitoring_shadow OWNER eos_app ENCODING 'UTF8' TEMPLATE template0;
ALTER DATABASE eos_monitoring_shadow SET timezone TO 'UTC';

-- Optional read-only account for people who only inspect data in DBeaver
-- (run the GRANT lines while connected to eos_monitoring).
-- CREATE ROLE eos_readonly LOGIN PASSWORD 'CHANGE_ME';
-- GRANT CONNECT ON DATABASE eos_monitoring TO eos_readonly;
-- GRANT USAGE ON SCHEMA public TO eos_readonly;
-- GRANT SELECT ON ALL TABLES IN SCHEMA public TO eos_readonly;

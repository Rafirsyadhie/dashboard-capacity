import type { EosCategory } from '@prisma/client';
import { clean } from '../lib/text';

/**
 * Derived values used only for filtering and grouping. The original workbook text is
 * always stored alongside, so a wrong derivation never loses information.
 */

/** "Windows Server 2012 R2" -> { name: "Windows Server", version: "2012 R2" } */
export function splitProductVersion(text: string | null | undefined): { name: string | null; version: string | null } {
  const value = clean(text);
  if (!value) return { name: null, version: null };
  const tokens = value.split(' ');
  const idx = tokens.findIndex((t, i) => i > 0 && /^v?\d/i.test(t));
  if (idx === -1) return { name: value, version: null };
  return { name: tokens.slice(0, idx).join(' '), version: tokens.slice(idx).join(' ') };
}

export function parseOs(osNormalized: string | null | undefined) {
  const { name, version } = splitProductVersion(osNormalized);
  if (name && /^rhel$/i.test(name)) return { osName: 'Red Hat Enterprise Linux', osVersion: version };
  return { osName: name, osVersion: version };
}

const DB_TECHNOLOGIES: { pattern: RegExp; name: string }[] = [
  { pattern: /^oracle(\s+database)?\b/i, name: 'Oracle' },
  { pattern: /^(microsoft\s+sql(\s+server)?|ms\s*sql(\s+server)?|mssql|sql\s+server)\b/i, name: 'Microsoft SQL Server' },
  { pattern: /^postgre(s|sql)\b/i, name: 'PostgreSQL' },
  { pattern: /^edb(\s+postgres)?\b/i, name: 'EDB Postgres' },
  { pattern: /^mysql\b/i, name: 'MySQL' },
  { pattern: /^mariadb\b/i, name: 'MariaDB' },
  { pattern: /^mongo(db)?\b/i, name: 'MongoDB' },
  { pattern: /^(ibm\s+)?db2\b/i, name: 'IBM Db2' },
  { pattern: /^(sap\s+)?hana\b/i, name: 'SAP HANA' },
  { pattern: /^(sybase|sap\s+ase)\b/i, name: 'SAP ASE (Sybase)' },
  { pattern: /^informix\b/i, name: 'Informix' },
  { pattern: /^redis\b/i, name: 'Redis' },
  { pattern: /^elastic(search)?\b/i, name: 'Elasticsearch' },
  { pattern: /^teradata\b/i, name: 'Teradata' },
  { pattern: /^cassandra\b/i, name: 'Cassandra' },
];

/** "Oracle 11g Release 2" -> { dbTechnology: "Oracle", dbVersion: "11g Release 2" } */
export function parseDb(dbName: string | null | undefined): { dbTechnology: string | null; dbVersion: string | null } {
  const value = clean(dbName);
  if (!value) return { dbTechnology: null, dbVersion: null };
  for (const t of DB_TECHNOLOGIES) {
    const m = value.match(t.pattern);
    if (m) return { dbTechnology: t.name, dbVersion: clean(value.slice(m[0].length)) };
  }
  const { name, version } = splitProductVersion(value);
  return { dbTechnology: name, dbVersion: version };
}

/** Ya/Tidak decision columns. Anything else (including "0") is treated as unknown. */
export function parseFlag(value: string | null | undefined): boolean | null {
  const v = clean(value)?.toLowerCase();
  if (!v) return null;
  if (['ya', 'yes', 'y', 'true'].includes(v)) return true;
  if (['tidak', 'no', 'n', 'false'].includes(v)) return false;
  return null;
}

export const CATEGORY_LABEL: Record<EosCategory, string> = { OS: 'Operating System', DB: 'Database', HW: 'Hardware' };

import type { EosCategory } from '@prisma/client';

/**
 * Matching keys.
 *
 * Record key (duplicate detection within a category):
 *   OS: name + IP            DB: name + IP + DB name           HW: serial + name + IP
 * The IP part uses the normalised IP when available, otherwise the original text.
 * An IP alone is never enough: a key always combines the identifiers that exist.
 *
 * Asset identity key (linking records of different categories to one asset):
 *   name + IP when a name exists, otherwise serial + IP. Rows with only an IP get
 *   their own asset, so two unrelated rows sharing an IP are never merged.
 */

const low = (v: string | null | undefined) => (v ?? '').trim().toLowerCase();

export interface KeyParts {
  assetName?: string | null;
  ipAddress?: string | null;
  ipAddressNormalized?: string | null;
  serialNumber?: string | null;
  dbName?: string | null;
}

function ipPart(p: KeyParts): string {
  return low(p.ipAddressNormalized) || low(p.ipAddress);
}

export function recordKey(category: EosCategory, p: KeyParts): string | null {
  const name = low(p.assetName);
  const ip = ipPart(p);
  const serial = low(p.serialNumber);
  switch (category) {
    case 'OS':
      if (!name && !ip) return null;
      return `OS|n:${name}|ip:${ip}`;
    case 'DB':
      if (!name && !ip) return null;
      return `DB|n:${name}|ip:${ip}|db:${low(p.dbName)}`;
    case 'HW':
      if (!name && !ip && !serial) return null;
      return `HW|s:${serial}|n:${name}|ip:${ip}`;
  }
}

export function assetIdentityKey(p: KeyParts): string | null {
  const name = low(p.assetName);
  const ip = ipPart(p);
  const serial = low(p.serialNumber);
  if (name) return `n:${name}|ip:${ip}`;
  if (serial && ip) return `s:${serial}|ip:${ip}`;
  return null;
}

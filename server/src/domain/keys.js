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

const low = (v) => (v ?? '').trim().toLowerCase();

function ipPart(p) {
  return low(p.ipAddressNormalized) || low(p.ipAddress);
}

export function recordKey(category, p) {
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

export function assetIdentityKey(p) {
  const name = low(p.assetName);
  const ip = ipPart(p);
  const serial = low(p.serialNumber);
  if (name) return `n:${name}|ip:${ip}`;
  if (serial && ip) return `s:${serial}|ip:${ip}`;
  return null;
}

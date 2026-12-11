import { Prisma } from '@prisma/client';
import { clean, normKey } from '../lib/text.js';
import { EOS_MATCH, viewCondition } from '../modules/inventory/query.js';

export function hwModelKey(model) {
  const c = clean(model);
  return c ? normKey(c).slice(0, 150) : null;
}

/** An EOS Hardware record matching the inventory row `i` (same IP + Application, as on the inventory Hardware tab). */
const HW_RECORD_OF_SERVER = Prisma.sql`
  FROM infrastructure_assets a
  JOIN eos_records r ON r.asset_id = a.id AND r.category = 'HW'
  JOIN applications app ON app.id = r.application_id
  WHERE ${EOS_MATCH}`;

/**
 * Physical inventory servers for the hardware model reference. Scope 'eos' (decided 2026-12-10):
 * only those that match an EOS Hardware record. Scope 'inventory' (2026-12-11): every physical
 * server, record_id NULL when none matches. Each server carries its first matching record
 * (earliest EOS date), as the inventory Hardware tab shows it.
 */
export async function hwInventoryServers(db, scope = 'eos') {
  const join = scope === 'inventory' ? Prisma.sql`LEFT JOIN LATERAL` : Prisma.sql`JOIN LATERAL`;
  return db.$queryRaw`
    SELECT i.id, i.ip_address, i.hostname, i.application, i.vendor_hardware, i.hardware_model, ehw.id AS record_id, ehw.eos_date
    FROM inventory_items i
    ${join} (SELECT r.id, r.eos_date ${HW_RECORD_OF_SERVER} ORDER BY r.eos_date IS NULL, r.eos_date, r.id LIMIT 1) ehw ON TRUE
    WHERE ${viewCondition('hardware')}
    ORDER BY i.ip_address_normalized, i.id`;
}

/** Model keys the reference lists: models of physical inventory servers that match an EOS Hardware record. */
export async function listedHwModelKeys(db) {
  const rows = await db.$queryRaw`
    SELECT DISTINCT i.hardware_model FROM inventory_items i
    WHERE ${viewCondition('hardware')} AND TRIM(COALESCE(i.hardware_model, '')) <> ''
      AND EXISTS (SELECT 1 ${HW_RECORD_OF_SERVER})`;
  return new Set(rows.map((r) => hwModelKey(r.hardware_model)).filter((k) => !!k));
}

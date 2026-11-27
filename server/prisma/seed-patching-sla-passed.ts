import type { Prisma, PrismaClient } from '@prisma/client';
import { patchingKey } from '../src/domain/patching';
import { addDaysUtc } from '../src/lib/dates';

/**
 * Three demo findings whose SLA due has already passed (added 2026-11-26 at the project owner's
 * request), so "SLA passed" is not empty in the demo. The other demo findings stay inside the
 * 6-month report window (§8). Dates are relative to the seed day: SLA due 12, 30 and 55 days ago.
 *
 *   1. Tindak Lanjut blank, no Timeline                          → Critical, Not started
 *   2. Patch with a Timeline that has passed, Status Not Done    → Critical, Overdue
 *   3. Status Not Done, Timeline still ahead (same host as 2)     → High, In progress
 *
 * Idempotent: a finding whose ip + pluginName already exists is skipped.
 */
export function slaPassedFindings(today: Date): Prisma.PatchingItemCreateManyInput[] {
  const sla = 180;
  const row = (p: {
    ip: string;
    appName: string;
    pluginName: string;
    solution: string;
    pic: string;
    department: string;
    slaDueDaysAgo: number;
    priorityCisa: string;
    tindakLanjut: string | null;
    timeline: Date | null;
    status: string | null;
    remark: string | null;
    progressPercent: number;
  }): Prisma.PatchingItemCreateManyInput => {
    const slaDue = addDaysUtc(today, -p.slaDueDaysAgo);
    return {
      ipAddress: p.ip,
      ipAddressNormalized: p.ip,
      appName: p.appName,
      pluginName: p.pluginName,
      solution: p.solution,
      // First Seen keeps a time of day, as in the sheet ("Oct 29, 2026 @ 05:20:17.000").
      firstSeen: new Date(addDaysUtc(slaDue, -sla).getTime() + (6 * 3600 + 14 * 60 + 10) * 1000),
      firstSeenRaw: null,
      pic: p.pic,
      department: p.department,
      agingStatus: 'Overdue',
      slaCisa: sla,
      vulnStatus: 'OPEN',
      priorityCisa: p.priorityCisa,
      tindakLanjut: p.tindakLanjut,
      timeline: p.timeline,
      timelineRaw: null,
      status: p.status,
      dac: null,
      remark: p.remark,
      note: null,
      progressPercent: p.progressPercent,
      identityKey: patchingKey({ ipAddressNormalized: p.ip, pluginName: p.pluginName }) ?? '',
      origin: 'SEED',
    };
  };
  return [
    row({
      ip: '10.160.90.21',
      appName: 'Treasury Dealing',
      pluginName: 'MS15-051: Vulnerabilities in Windows Kernel-Mode Drivers Could Allow Elevation of Privilege',
      solution: 'Microsoft has released a set of patches for Windows Server 2008, 2008 R2, 2012 and 2012 R2.',
      pic: 'dewi.anggraini@example.local',
      department: 'APPS',
      slaDueDaysAgo: 12,
      priorityCisa: 'Priority 1 (High)',
      tindakLanjut: null,
      timeline: null,
      status: null,
      remark: null,
      progressPercent: 0,
    }),
    row({
      ip: '10.160.91.37',
      appName: 'Data Warehouse',
      pluginName: 'RHEL 8 : kernel (RHSA-2024:1404)',
      solution: 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.',
      pic: 'bima.prasetyo@example.local',
      department: 'DATA',
      slaDueDaysAgo: 30,
      priorityCisa: 'Priority 1 (High)',
      tindakLanjut: 'Patch',
      timeline: addDaysUtc(today, -20),
      status: 'Not Done',
      remark: 'Patch tertunda karena menunggu jadwal downtime dari user',
      progressPercent: 40,
    }),
    row({
      ip: '10.160.91.37',
      appName: 'Data Warehouse',
      pluginName: 'OpenSSL 1.1.1 < 1.1.1w Vulnerability',
      solution: 'Upgrade to OpenSSL version 1.1.1w or later.',
      pic: 'bima.prasetyo@example.local',
      department: 'DATA',
      slaDueDaysAgo: 55,
      priorityCisa: 'Priority 2 (Medium)',
      tindakLanjut: 'Patch',
      timeline: addDaysUtc(today, 14),
      status: 'Not Done',
      remark: 'Dijadwalkan pada maintenance window berikutnya',
      progressPercent: 60,
    }),
  ];
}

/** Adds the three findings when they are not there yet; returns how many were added. */
export async function seedSlaPassedFindings(prisma: PrismaClient, today: Date): Promise<number> {
  const rows = slaPassedFindings(today);
  const existing = await prisma.patchingItem.findMany({ where: { identityKey: { in: rows.map((r) => r.identityKey) } }, select: { identityKey: true } });
  const have = new Set(existing.map((e) => e.identityKey));
  const missing = rows.filter((r) => !have.has(r.identityKey));
  if (missing.length) await prisma.patchingItem.createMany({ data: missing });
  return missing.length;
}

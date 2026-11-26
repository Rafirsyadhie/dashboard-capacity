import { describe, expect, it } from 'vitest';
import type { PatchingRow } from '../src/modules/patching/query';
import { findingReasons, priorityOf, recommendFinding, recommendHosts } from '../src/modules/patching/recommendations';

const TODAY = '2026-11-26';
let nextId = 1;
/** A finding with the server-computed fields already set, as mapRow returns it. */
function finding(p: Partial<PatchingRow>): PatchingRow {
  const base: PatchingRow = {
    id: nextId++,
    ipAddress: '10.204.2.248',
    ipAddressNormalized: '10.204.2.248',
    appName: 'DWH Domestik',
    pluginName: 'Plugin',
    solution: null,
    firstSeen: '2026-08-01T06:25:33',
    firstSeenRaw: null,
    pic: 'pic@example.com',
    department: 'DATA',
    agingStatus: null,
    slaCisa: 180,
    vulnStatus: 'OPEN',
    priorityCisa: 'Priority 1 (High)',
    tindakLanjut: 'Patch',
    timeline: null,
    timelineRaw: null,
    countDays: null,
    status: 'Not Done',
    dac: null,
    remark: null,
    note: null,
    progressPercent: 0,
    origin: 'IMPORT',
    updatedAt: null,
    slaDue: '2027-01-28',
    slaStatus: 'LATER',
    priority: 'MEDIUM',
    priorityScore: 30,
    actionStatus: 'IN_PROGRESS',
  };
  const r = { ...base, ...p };
  const score = Math.min(100, findingReasons(r, TODAY).reduce((n, x) => n + x.points, 0));
  return { ...r, priorityScore: score, priority: priorityOf(score) };
}

describe('patching recommendations', () => {
  it('explains the score with the same points as the SQL', () => {
    const r = finding({ slaStatus: 'PASSED', slaDue: '2026-10-01', tindakLanjut: null, timeline: '2026-11-01', status: 'Pending' });
    expect(findingReasons(r, TODAY).map((x) => x.points)).toEqual([35, 30, 15, 15, 5]);
    expect(r.priorityScore).toBe(100);
    expect(r.priority).toBe('CRITICAL');
    expect(findingReasons(finding({ slaStatus: 'RESOLVED', status: 'Done', vulnStatus: 'CLOSED' }), TODAY)).toEqual([]);
  });

  it('groups findings per host; the host takes its highest priority and earliest open SLA due', () => {
    const hosts = recommendHosts(
      [
        finding({ pluginName: 'MS13-037', slaStatus: 'WITHIN_30', slaDue: '2026-12-10' }),
        finding({ pluginName: 'BlueKeep', slaStatus: 'PASSED', slaDue: '2026-11-01', tindakLanjut: null }),
        finding({ pluginName: 'Edge', ipAddress: '10.248.43.47', ipAddressNormalized: '10.248.43.47', appName: 'Jumphost' }),
      ],
      TODAY,
    );
    expect(hosts.map((h) => h.host)).toEqual(['10.204.2.248', '10.248.43.47']);
    const [dwh] = hosts;
    expect(dwh.topFindingName).toBe('BlueKeep');
    expect(dwh.priority).toBe('CRITICAL');
    expect(dwh.slaDue).toBe('2026-11-01');
    expect(dwh.slaStatus).toBe('PASSED');
    expect(dwh.counts).toMatchObject({ total: 2, open: 2, slaPassed: 1, dueSoon: 1, noTindakLanjut: 1 });
    expect(dwh.findings.map((f) => f.pluginName)).toEqual(['BlueKeep', 'MS13-037']);
    expect(dwh.nextSteps[0]).toMatch(/^Patch the 1 finding past SLA first/);
    expect(dwh.nextSteps.at(-1)).toMatch(/one maintenance window/);
  });

  it('flags awaiting verification, a Timeline after the SLA due and old findings', () => {
    const [h] = recommendHosts(
      [
        finding({ status: 'Done', actionStatus: 'AWAITING_VERIFICATION', firstSeen: '2024-05-28T10:53:46' }),
        finding({ timeline: '2027-03-01', slaDue: '2027-01-28' }),
      ],
      TODAY,
    );
    expect(h.counts).toMatchObject({ awaitingVerification: 1, timelineAfterSla: 1 });
    expect(h.nextSteps.join('\n')).toMatch(/ask for a rescan/);
    expect(h.nextSteps.join('\n')).toMatch(/bring it forward/);
    expect(h.nextSteps.join('\n')).toMatch(/first seen on 28 May 2024/);
  });

  it('keeps a fully resolved host (when completed are included) as Low, with no SLA due', () => {
    const [h] = recommendHosts([finding({ status: 'Done', vulnStatus: 'CLOSED', slaStatus: 'RESOLVED', actionStatus: 'COMPLETED' })], TODAY);
    expect(h.allResolved).toBe(true);
    expect(h.priority).toBe('LOW');
    expect(h.slaDue).toBeNull();
    expect(h.slaStatus).toBe('RESOLVED');
    expect(h.nextSteps).toEqual(['All findings on this host are resolved (Status Done and vuln_status CLOSED).']);
  });

  it('puts findings without an ip in one group', () => {
    const hosts = recommendHosts([finding({ ipAddress: null, ipAddressNormalized: null }), finding({ ipAddress: ' ', ipAddressNormalized: null })], TODAY);
    expect(hosts).toHaveLength(1);
    expect(hosts[0].host).toBeNull();
  });

  it('recommends next steps for one finding, most urgent first', () => {
    const late = recommendFinding(finding({ slaStatus: 'PASSED', slaDue: '2026-10-01', tindakLanjut: null, actionStatus: 'OVERDUE', timeline: '2026-11-01' }), TODAY);
    expect(late.nextSteps[0]).toBe('Patch this finding now: its SLA due passed on 1 Oct 2026.');
    expect(late.nextSteps).toContain('The Timeline (1 Nov 2026) has passed: update it or escalate.');
    expect(late.nextSteps).toContain('Decide the Tindak Lanjut (Patch, Terminate or Assessment).');
    expect(late.reasons.map((r) => r.points)).toEqual([35, 30, 15, 15]);

    const done = recommendFinding(finding({ status: 'Done', actionStatus: 'AWAITING_VERIFICATION', slaStatus: 'PASSED', slaDue: '2026-10-01' }), TODAY);
    expect(done.nextSteps[0]).toMatch(/ask for a rescan/);
    expect(done.nextSteps.join(' | ')).not.toMatch(/Patch this finding now/);

    expect(recommendFinding(finding({ slaStatus: 'WITHIN_30', slaDue: '2026-12-06' }), TODAY).nextSteps[0]).toBe('Patch before the SLA due on 6 Dec 2026 (10 days left).');
    expect(recommendFinding(finding({}), TODAY).nextSteps).toEqual(['On track: patch before the SLA due on 28 Jan 2027.']);
    expect(recommendFinding(finding({ status: 'Done', vulnStatus: 'CLOSED', slaStatus: 'RESOLVED', actionStatus: 'COMPLETED' }), TODAY)).toEqual({
      nextSteps: ['Resolved: Status is Done and vuln_status is CLOSED. Nothing more to do.'],
      reasons: [],
    });
  });

  it('does not ask to patch a finding that is already Done and awaiting a rescan', () => {
    const [h] = recommendHosts(
      [
        finding({ slaStatus: 'PASSED', slaDue: '2026-10-27', actionStatus: 'OVERDUE', timeline: '2026-11-06' }),
        finding({ slaStatus: 'PASSED', slaDue: '2026-10-02', status: 'Done', actionStatus: 'AWAITING_VERIFICATION' }),
      ],
      TODAY,
    );
    expect(h.nextSteps[0]).toBe('Patch the 1 finding past SLA first (SLA due since 27 Oct 2026).');
    expect(h.nextSteps.join(' | ')).toMatch(/ask for a rescan/);
  });
});

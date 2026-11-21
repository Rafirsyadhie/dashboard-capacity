import type { EosCategory, MitigationType } from '@prisma/client';
import { formatDisplayDate } from '../../lib/dates';
import type { RecommendationInput, RecommendationOutput } from './engine';

/**
 * Risk assessment if no action is taken.
 *
 * Two kinds of statements are kept strictly apart:
 *  - general risks: what typically happens when this kind of component runs out of
 *    vendor support. They are NOT a finding about this specific asset.
 *  - record facts: statements derived only from data recorded for this asset.
 */

export const GENERAL_RISKS: Record<EosCategory, string[]> = {
  OS: [
    'An unsupported operating system may no longer receive standard security updates.',
    'Exposure to newly disclosed vulnerabilities increases over time.',
    'Newer application, middleware or agent versions may stop supporting it.',
    'Operational, compliance and audit findings become more likely.',
  ],
  DB: [
    'The vendor may no longer provide standard support or patches.',
    'Security exposure increases as vulnerabilities remain unpatched.',
    'Applications and drivers may become incompatible with the database version.',
    'Troubleshooting incidents becomes harder without vendor assistance.',
  ],
  HW: [
    'Vendor maintenance and support services may be limited or unavailable.',
    'Spare parts may become difficult or slow to obtain.',
    'Operational continuity risk increases as components age.',
    'Recovery after a hardware failure may take longer.',
  ],
};

export const MITIGATION_RISKS: Partial<Record<MitigationType, string>> = {
  MANAGE: 'Extended support or exceptions are time-bound and may not cover every component; costs usually rise over time.',
  TERMINATE: 'If decommissioning slips, the asset keeps running unsupported; unresolved dependencies can cause service disruption.',
  UPGRADE: 'Upgrades that slip past EOS leave the asset unsupported during the gap; compatibility issues can delay go-live.',
};

export interface RecordFact {
  severity: 'high' | 'medium' | 'low' | 'info';
  text: string;
}

export interface RiskAssessment {
  general: string[];
  mitigationNote: string | null;
  facts: RecordFact[];
  disclaimer: string;
}

export const RISK_DISCLAIMER =
  'General risks describe what typically happens when this type of component is out of vendor support. ' +
  'They are not a verified finding that this specific asset is vulnerable or likely to fail. ' +
  'Only the record facts are derived from data recorded for this asset.';

export function assessRisk(input: RecommendationInput, rec: RecommendationOutput): RiskAssessment {
  const facts: RecordFact[] = [];
  const completed = input.actionStatus === 'COMPLETED';

  if (rec.daysToEos === null) facts.push({ severity: 'medium', text: 'No EOS date is recorded, so the exposure window is unknown.' });
  else if (rec.daysToEos < 0) facts.push({ severity: completed ? 'info' : 'high', text: `EOS date ${formatDisplayDate(input.eosDate)} has passed (${-rec.daysToEos} days ago).` });
  else facts.push({ severity: rec.phase === 'IMMEDIATE' ? 'high' : 'low', text: `EOS date ${formatDisplayDate(input.eosDate)} is ${rec.daysToEos} days away.` });

  if (input.criticalityLevel === 'HIGH') facts.push({ severity: 'high', text: `The asset is classified "${input.criticalityRaw}", so an incident would have high business impact.` });
  else if (input.criticalityLevel === 'MEDIUM') facts.push({ severity: 'medium', text: `The asset is classified "${input.criticalityRaw}".` });

  if (input.systemEnvironment && /prod/i.test(input.systemEnvironment)) facts.push({ severity: 'medium', text: 'The asset runs in a production environment.' });

  if (!completed) {
    if (input.mitigationType === 'UNDECIDED' || input.flags.noClarity) facts.push({ severity: 'high', text: 'No mitigation decision has been recorded.' });
    if (rec.isOverdue) facts.push({ severity: 'high', text: `The recorded target date ${formatDisplayDate(input.targetDate)} has passed without completion.` });
    if (input.targetDate && input.eosDate && input.targetDate > input.eosDate) facts.push({ severity: 'medium', text: 'The recorded target date is after the EOS date, leaving an unsupported gap.' });
    if (input.flags.waitingProject) facts.push({ severity: 'medium', text: 'Mitigation depends on another project (Menunggu Proyek = Ya).' });
    if (input.escalationTrigger) facts.push({ severity: 'info', text: `Escalation trigger recorded: "${input.escalationTrigger}".` });
  } else {
    facts.push({ severity: 'info', text: 'Mitigation is recorded as completed.' });
  }
  if (input.flags.esuException) facts.push({ severity: 'info', text: 'An ESU or approved exception is recorded (Ada ESU/Eksepsi = Ya).' });
  if (input.actionStatus === 'UNMAPPED') facts.push({ severity: 'low', text: `Status "${input.sourceStatus}" is not mapped, so progress cannot be classified.` });

  return {
    general: GENERAL_RISKS[input.category],
    mitigationNote: completed ? null : (MITIGATION_RISKS[input.mitigationType] ?? null),
    facts,
    disclaimer: RISK_DISCLAIMER,
  };
}

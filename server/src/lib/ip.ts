/**
 * IPv4 helpers.
 *
 * The workbook keeps two IP columns: the original "IP Address" and a normalised one.
 * Some original cells were converted by Excel into numbers with thousands separators
 * ("10,120,160,137" stored as 10120160137). Such values can be rebuilt unambiguously
 * because Excel only performs that conversion when every group after the first has
 * exactly three digits.
 */

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export function isValidIpv4(value: string): boolean {
  return IPV4.test(value.trim());
}

export interface IpNormalization {
  normalized: string | null;
  /** How the normalised value was obtained. */
  method: 'empty' | 'valid' | 'cleaned' | 'thousands-separated' | 'invalid';
}

export function normalizeIpv4(input: string | null | undefined): IpNormalization {
  if (input === null || input === undefined) return { normalized: null, method: 'empty' };
  const raw = String(input).trim();
  if (raw === '' || raw === '-') return { normalized: null, method: 'empty' };
  if (isValidIpv4(raw)) return { normalized: raw, method: 'valid' };

  // Leading zeros / spaces: "010.120.004.171" or "10.120.4.171 "
  const parts = raw.split('.').map((p) => p.trim());
  if (parts.length === 4 && parts.every((p) => /^\d{1,3}$/.test(p))) {
    const candidate = parts.map((p) => String(Number(p))).join('.');
    if (isValidIpv4(candidate)) return { normalized: candidate, method: 'cleaned' };
  }

  // "10,120,160,137" or the bare number 10120160137
  const digitsWithCommas = raw.replace(/\s/g, '');
  const groups = digitsWithCommas.includes(',')
    ? digitsWithCommas.split(',')
    : /^\d{7,12}$/.test(digitsWithCommas)
      ? splitThousands(digitsWithCommas)
      : null;
  if (groups && groups.length === 4 && groups.slice(1).every((g) => /^\d{3}$/.test(g)) && /^\d{1,3}$/.test(groups[0])) {
    const candidate = groups.map((g) => String(Number(g))).join('.');
    if (isValidIpv4(candidate)) return { normalized: candidate, method: 'thousands-separated' };
  }

  return { normalized: null, method: 'invalid' };
}

function splitThousands(digits: string): string[] {
  const groups: string[] = [];
  let rest = digits;
  while (rest.length > 3) {
    groups.unshift(rest.slice(-3));
    rest = rest.slice(0, -3);
  }
  groups.unshift(rest);
  return groups;
}

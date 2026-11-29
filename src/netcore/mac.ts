// MAC address helpers for the simulated network. Pure TypeScript: no React, no I/O.
//
// The canonical form is lowercase, colon-separated, two digits per group:
// `00:00:5e:00:53:01`. Every function accepts any form `parseMac` accepts.

export const BROADCAST_MAC = 'ff:ff:ff:ff:ff:ff';
export const ZERO_MAC = '00:00:00:00:00:00';

export type MacStyle = 'windows' | 'windows-arp' | 'unix' | 'macos' | 'cisco';

// `[0-9a-fA-F]` (not `\d`) so lookalike digits from other scripts never match;
// no `m` flag, so `$` does not tolerate a trailing newline.
const COLON =
  /^([0-9a-fA-F]{1,2}):([0-9a-fA-F]{1,2}):([0-9a-fA-F]{1,2}):([0-9a-fA-F]{1,2}):([0-9a-fA-F]{1,2}):([0-9a-fA-F]{1,2})$/;
const HYPHEN =
  /^([0-9a-fA-F]{2})-([0-9a-fA-F]{2})-([0-9a-fA-F]{2})-([0-9a-fA-F]{2})-([0-9a-fA-F]{2})-([0-9a-fA-F]{2})$/;
const DOTTED = /^([0-9a-fA-F]{4})\.([0-9a-fA-F]{4})\.([0-9a-fA-F]{4})$/;

// "00:00:5e:00:53:01" is 17 characters; anything longer is refused up front.
const MAX_MAC_LENGTH = 17;

/**
 * Parse a MAC address in colon (1 or 2 digits per group), hyphen (2 digits) or
 * Cisco dotted (4 digits per group) form, in any case. Returns the canonical
 * form, or `null` for anything else (mixed separators, wrong group count,
 * non-hex, whitespace, too long, non-string). Never throws.
 */
export function parseMac(s: string): string | null {
  if (typeof (s as unknown) !== 'string' || s.length > MAX_MAC_LENGTH) {
    return null;
  }
  const dotted = DOTTED.exec(s);
  if (dotted !== null) {
    const pairs = [1, 2, 3].flatMap((i) => {
      const g = (dotted[i] ?? '').toLowerCase();
      return [g.slice(0, 2), g.slice(2)];
    });
    return pairs.join(':');
  }
  const m = COLON.exec(s) ?? HYPHEN.exec(s);
  if (m === null) return null;
  return [1, 2, 3, 4, 5, 6]
    .map((i) => (m[i] ?? '').toLowerCase().padStart(2, '0'))
    .join(':');
}

/** Short, safe text for an error message about any runtime value. */
export function preview(x: unknown): string {
  return String(x).slice(0, 40);
}

function mustParse(mac: string, who: string): string {
  const parsed = parseMac(mac);
  if (parsed === null) {
    throw new RangeError(
      `${who} needs a valid MAC address, got ${preview(mac)}`,
    );
  }
  return parsed;
}

function firstOctet(mac: string, who: string): number {
  return parseInt(mustParse(mac, who).slice(0, 2), 16);
}

/**
 * Format a MAC the way each system prints it.
 * @throws RangeError for an unparseable MAC or an unknown style.
 */
export function formatMac(mac: string, style: MacStyle): string {
  const groups = mustParse(mac, 'formatMac').split(':');
  switch (style) {
    case 'windows':
      return groups.join('-').toUpperCase();
    case 'windows-arp':
      return groups.join('-');
    case 'unix':
      return groups.join(':');
    case 'macos':
      return groups.map((g) => (g.startsWith('0') ? g.slice(1) : g)).join(':');
    case 'cisco':
      return [0, 2, 4]
        .map((i) => `${groups[i] ?? ''}${groups[i + 1] ?? ''}`)
        .join('.');
    default:
      throw new RangeError(
        `formatMac does not know the style ${String(style)}`,
      );
  }
}

/** True for ff:ff:ff:ff:ff:ff. @throws RangeError for an invalid MAC. */
export function isBroadcast(mac: string): boolean {
  return mustParse(mac, 'isBroadcast') === BROADCAST_MAC;
}

/** I/G bit (least significant bit of the first octet) is 1; broadcast counts. */
export function isMulticast(mac: string): boolean {
  return (firstOctet(mac, 'isMulticast') & 1) === 1;
}

/** U/L bit (second least significant bit of the first octet) is 1. */
export function isLocallyAdministered(mac: string): boolean {
  return (firstOctet(mac, 'isLocallyAdministered') & 2) === 2;
}

/** The first three octets, canonical, e.g. `00:00:5e`. */
export function ouiOf(mac: string): string {
  return mustParse(mac, 'ouiOf').slice(0, 8);
}

/** The 48 bits of the address, most significant first. */
export function macToBits(mac: string): string {
  return mustParse(mac, 'macToBits')
    .split(':')
    .map((g) => parseInt(g, 16).toString(2).padStart(8, '0'))
    .join('');
}

/**
 * Documentation MAC addresses of RFC 7042 (00-00-5E-00-53-00 to -FF), so the
 * course never shows a real vendor's address.
 * @throws RangeError unless n is an integer from 1 to 255.
 */
export function macForIndex(n: number): string {
  if (
    typeof (n as unknown) !== 'number' ||
    !Number.isInteger(n) ||
    n < 1 ||
    n > 255
  ) {
    throw new RangeError(
      `macForIndex needs an integer from 1 to 255, got ${String(n)}`,
    );
  }
  return `00:00:5e:00:53:${n.toString(16).padStart(2, '0')}`;
}

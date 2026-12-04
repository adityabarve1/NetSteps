// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { glossary } from './index';
import { level1 } from './level1';
import { level2Core } from './level2Core';
import { level3Core } from './level3Core';

const CORE_IDS = [
  'ipv4',
  'ipv6',
  'cidr',
  'prefix-length',
  'network-address',
  'broadcast-address',
  'usable-address',
  'routing-table',
  'next-hop',
  'default-route',
  'connected-route',
  'static-route',
  'longest-prefix-match',
  'interface',
  'ttl',
  'icmp',
  'nat',
  'dhcp',
  'lease',
  'link-local-address',
  'dns',
];

// Defined earlier and reused, never redefined here.
const REUSED_IDS = [
  'router',
  'route',
  'default-gateway',
  'subnet',
  'subnet-mask',
  'ip-address',
  'private-address',
  'hop',
  'loopback-address',
  'proxy-arp',
  'ndp',
  'ping',
  'arp-cache',
  'octet',
  'bit',
  'hexadecimal',
  'broadcast',
  'multicast',
  'unicast',
  'mtu',
  'header',
  'packet',
];

describe('the Level 3 core glossary', () => {
  it('defines exactly the agreed ids', () => {
    expect(Object.keys(level3Core).sort()).toEqual([...CORE_IDS].sort());
  });

  it.each(CORE_IDS)('defines %s with a term and a definition', (id) => {
    const entry = Object.hasOwn(glossary, id) ? glossary[id] : undefined;
    expect(entry, id).toBeDefined();
    expect(entry?.term.trim(), id).not.toBe('');
    expect(entry?.definition.trim(), id).not.toBe('');
  });

  it('keeps definitions short: at most two sentences', () => {
    for (const id of CORE_IDS) {
      const text = glossary[id]?.definition ?? '';
      const sentences = text.split(/(?<=[.?!])s+/).filter((s) => s !== '');
      expect(sentences.length, id).toBeLessThanOrEqual(2);
      expect(text.length, id).toBeLessThanOrEqual(260);
    }
  });

  it('does not redefine an id that Level 1 or Level 2 already defines', () => {
    for (const id of CORE_IDS) {
      expect(Object.hasOwn(level1, id), id).toBe(false);
      expect(Object.hasOwn(level2Core, id), id).toBe(false);
    }
  });

  it('can be reused: every id the plan says to reuse already resolves', () => {
    for (const id of REUSED_IDS) {
      expect(Object.hasOwn(glossary, id), id).toBe(true);
    }
  });
});

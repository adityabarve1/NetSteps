// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { glossary } from './index';
import { level2Arp } from './level2Arp';
import { level2Encapsulation } from './level2Encapsulation';
import { level2Ethernet } from './level2Ethernet';
import { level2ErrorDetection } from './level2ErrorDetection';
import { level2OsiTcpIp } from './level2OsiTcpIp';
import { level2Switches } from './level2Switches';

const CORE_IDS = [
  'osi-model',
  'tcp-ip-model',
  'layer',
  'encapsulation',
  'pdu',
  'frame',
  'segment',
  'datagram',
  'mac-address',
  'unicast',
  'broadcast',
  'multicast',
  'tcp',
  'udp',
  'http',
  'arp',
  'fcs',
  'crc',
  'checksum',
  'collision',
  'full-duplex',
  'half-duplex',
  'hexadecimal',
  'octet',
];

describe('the Level 2 core glossary', () => {
  it.each(CORE_IDS)('defines %s with a term and a definition', (id) => {
    const entry = Object.hasOwn(glossary, id) ? glossary[id] : undefined;
    expect(entry, id).toBeDefined();
    expect(entry?.term.trim(), id).not.toBe('');
    expect(entry?.definition.trim(), id).not.toBe('');
  });

  it('keeps definitions short: at most two sentences', () => {
    for (const id of CORE_IDS) {
      const text = glossary[id]?.definition ?? '';
      const sentences = text.split(/(?<=[.?!])\s+/).filter((s) => s !== '');
      expect(sentences.length, id).toBeLessThanOrEqual(2);
      expect(text.length, id).toBeLessThanOrEqual(260);
    }
  });

  it('never redefines a core id in a lesson file (they may add other terms)', () => {
    for (const file of [
      level2OsiTcpIp,
      level2Encapsulation,
      level2Ethernet,
      level2Switches,
      level2Arp,
      level2ErrorDetection,
    ]) {
      expect(typeof file).toBe('object');
      for (const id of Object.keys(file)) expect(CORE_IDS).not.toContain(id);
    }
  });
});

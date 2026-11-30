// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createRng } from '@/labs/practice';
import {
  type LayerInfo,
  LAYER_ITEMS,
  OSI_LAYERS,
  TCPIP_LAYERS,
  TRY_ITEMS,
  generateLayerProblem,
  layerJourney,
  osiToTcpIp,
  sortVerdict,
} from './logic';

describe('layer tables', () => {
  it('OSI has seven layers, top-down 7 to 1, with the standard names and PDUs', () => {
    expect(OSI_LAYERS.map((l) => l.number)).toEqual([7, 6, 5, 4, 3, 2, 1]);
    expect(OSI_LAYERS.map((l) => l.name)).toEqual([
      'Application',
      'Presentation',
      'Session',
      'Transport',
      'Network',
      'Data link',
      'Physical',
    ]);
    expect(OSI_LAYERS.map((l) => l.pdu)).toEqual([
      'data',
      'data',
      'data',
      'segment or datagram',
      'packet',
      'frame',
      'bits',
    ]);
  });

  it('TCP/IP has the four RFC 1122 layers, top-down', () => {
    expect(TCPIP_LAYERS.map((l) => l.name)).toEqual([
      'Application',
      'Transport',
      'Internet',
      'Link',
    ]);
    expect(TCPIP_LAYERS.map((l) => l.pdu)).toEqual([
      'data',
      'segment or datagram',
      'packet',
      'frame',
    ]);
  });

  it('every layer has a job and at least one example', () => {
    for (const l of [...OSI_LAYERS, ...TCPIP_LAYERS]) {
      expect(l.job.length, l.name).toBeGreaterThan(10);
      expect(l.examples.length, l.name).toBeGreaterThan(0);
    }
  });
});

describe('osiToTcpIp', () => {
  it.each([
    [7, 'application'],
    [6, 'application'],
    [5, 'application'],
    [4, 'transport'],
    [3, 'internet'],
    [2, 'link'],
    [1, 'link'],
  ] as const)('layer %i is %s', (n, expected) => {
    expect(osiToTcpIp(n)).toBe(expected);
  });

  it.each([0, 8, -1, 2.5, NaN, Infinity, -Infinity, 1e9])(
    'throws RangeError for %s',
    (n) => {
      expect(() => osiToTcpIp(n)).toThrow(RangeError);
    },
  );

  it('throws RangeError for a wrong type at run time', () => {
    expect(() => osiToTcpIp('3' as unknown as number)).toThrow(RangeError);
    expect(() => osiToTcpIp(undefined as unknown as number)).toThrow(
      RangeError,
    );
  });
});

describe('layerJourney', () => {
  const osi = layerJourney('osi');
  const tcpip = layerJourney('tcpip');

  it('OSI has 15 steps: 7 down, the wire, 7 up', () => {
    expect(osi).toHaveLength(15);
    expect(osi.slice(0, 7).map((s) => [s.side, s.layer])).toEqual(
      [7, 6, 5, 4, 3, 2, 1].map((n) => ['sender', n]),
    );
    expect(osi[7]).toMatchObject({ side: 'wire', layer: null });
    expect(osi.slice(8).map((s) => [s.side, s.layer])).toEqual(
      [1, 2, 3, 4, 5, 6, 7].map((n) => ['receiver', n]),
    );
  });

  it('OSI step 0 names Application; step 14 is the receiver at layer 7', () => {
    expect(osi[0]?.caption).toContain('Application');
    expect(osi[14]).toMatchObject({ side: 'receiver', layer: 7 });
  });

  it('TCP/IP has 9 steps: 4 down, the wire, 4 up, numbered 4 to 1 and back', () => {
    expect(tcpip).toHaveLength(9);
    expect(tcpip.map((s) => [s.side, s.layer])).toEqual([
      ['sender', 4],
      ['sender', 3],
      ['sender', 2],
      ['sender', 1],
      ['wire', null],
      ['receiver', 1],
      ['receiver', 2],
      ['receiver', 3],
      ['receiver', 4],
    ]);
    expect(tcpip[0]?.caption).toContain('Application');
    expect(tcpip[3]?.caption).toContain('Link');
  });

  it('every caption is unique and non-empty within a model', () => {
    for (const steps of [osi, tcpip]) {
      const captions = steps.map((s) => s.caption);
      expect(new Set(captions).size).toBe(captions.length);
      for (const c of captions) expect(c.trim().length).toBeGreaterThan(20);
    }
  });

  it('each caption names its layer (sender and receiver steps)', () => {
    const check = (steps: typeof osi, layers: readonly LayerInfo[]) => {
      for (const s of steps) {
        if (s.layer === null) continue;
        const info = layers.find((l) => l.number === s.layer);
        expect(info, String(s.layer)).toBeDefined();
        expect(s.caption.toLowerCase()).toContain(
          (info?.name ?? '').toLowerCase(),
        );
      }
    };
    check(osi, OSI_LAYERS);
    check(tcpip, TCPIP_LAYERS);
  });

  it('returns fresh arrays each call (callers may not corrupt the next one)', () => {
    const a = layerJourney('osi');
    a.pop();
    expect(layerJourney('osi')).toHaveLength(15);
  });

  it('an unknown model at run time falls back to OSI instead of throwing', () => {
    expect(layerJourney('bogus' as unknown as 'osi')).toHaveLength(15);
  });
});

describe('LAYER_ITEMS', () => {
  const lookup = (item: string) => LAYER_ITEMS.find((i) => i.item === item);

  it('has the unambiguous items from the plan at the right layers', () => {
    const expected: [string, number][] = [
      ['a web page request (HTTP)', 7],
      ['an email being sent (SMTP)', 7],
      ['a DNS lookup', 7],
      ['TCP', 4],
      ['UDP', 4],
      ['a port number', 4],
      ['an IP address', 3],
      ['a router choosing a path', 3],
      ['a MAC address', 2],
      ['an ordinary switch forwarding frames', 2],
      ['an Ethernet frame', 2],
      ['voltage on a copper cable', 1],
      ['a hub repeating bits', 1],
    ];
    for (const [item, osi] of expected) {
      expect(lookup(item)?.osi, item).toBe(osi);
    }
    expect(LAYER_ITEMS.length).toBeGreaterThanOrEqual(12);
  });

  it('has unique items, layers 1 to 7 only, and a reason for each', () => {
    expect(new Set(LAYER_ITEMS.map((i) => i.item)).size).toBe(
      LAYER_ITEMS.length,
    );
    for (const i of LAYER_ITEMS) {
      expect(Number.isInteger(i.osi)).toBe(true);
      expect(i.osi).toBeGreaterThanOrEqual(1);
      expect(i.osi).toBeLessThanOrEqual(7);
      expect(i.why.length).toBeGreaterThan(15);
    }
  });

  it('the try-it items are six distinct real items', () => {
    expect(TRY_ITEMS).toHaveLength(6);
    expect(new Set(TRY_ITEMS).size).toBe(6);
    for (const t of TRY_ITEMS) expect(lookup(t), t).toBeDefined();
  });
});

describe('generateLayerProblem', () => {
  it('is deterministic per seed', () => {
    for (const seed of [0, 1, 7, 12345]) {
      expect(generateLayerProblem(createRng(seed))).toEqual(
        generateLayerProblem(createRng(seed)),
      );
    }
  });

  it('asks the plan wording and the answer is the layer of the item', () => {
    for (let seed = 0; seed < 60; seed += 1) {
      const p = generateLayerProblem(createRng(seed));
      const item = LAYER_ITEMS.find((i) =>
        p.prompt.startsWith(`At which OSI layer does ${i.item} belong?`),
      );
      expect(item, p.prompt).toBeDefined();
      expect(p.prompt.endsWith('Type a number from 1 to 7.')).toBe(true);
      expect(p.answer).toBe(item?.osi);
      expect(p.tolerance).toBe(0);
      expect(p.params.osi).toBe(item?.osi);
    }
  });

  it('the explanation names the layer and its job', () => {
    for (let seed = 0; seed < 60; seed += 1) {
      const p = generateLayerProblem(createRng(seed));
      const layer = OSI_LAYERS.find((l) => l.number === p.answer);
      expect(layer).toBeDefined();
      expect(p.explanation).toContain(`layer ${String(p.answer)}`);
      expect(p.explanation).toContain(layer?.name ?? 'MISSING');
      expect(p.explanation).toContain(layer?.job ?? 'MISSING');
    }
  });

  it('every item is reachable within 500 seeds', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 500; seed += 1) {
      seen.add(generateLayerProblem(createRng(seed)).id);
    }
    expect(seen.size).toBe(LAYER_ITEMS.length);
  });

  it('survives a hostile generator that returns 1 or NaN', () => {
    expect(() => generateLayerProblem(() => 1)).not.toThrow();
    expect(() => generateLayerProblem(() => NaN)).not.toThrow();
    expect(() => generateLayerProblem(() => -3)).not.toThrow();
    const p = generateLayerProblem(() => 1);
    expect(p.answer).toBeGreaterThanOrEqual(1);
  });
});

describe('sortVerdict', () => {
  const right = TRY_ITEMS.map((item) => ({
    item,
    chosen: LAYER_ITEMS.find((i) => i.item === item)?.osi ?? null,
  }));

  it('all right gives allRight and no fixes', () => {
    const v = sortVerdict(right);
    expect(v.allRight).toBe(true);
    expect(v.toFix).toBe(0);
    expect(v.wrong).toEqual([]);
    expect(v.headline).toBe('All in the right layer');
  });

  it('counts a wrong choice and gives its reason and the right layer', () => {
    const first = right[0];
    if (first === undefined) throw new Error('no items');
    const v = sortVerdict([{ ...first, chosen: 3 }, ...right.slice(1)]);
    expect(v.allRight).toBe(false);
    expect(v.toFix).toBe(1);
    expect(v.headline).toBe('1 to fix');
    expect(v.wrong).toHaveLength(1);
    expect(v.wrong[0]?.item).toBe(first.item);
    expect(v.wrong[0]?.correct).toBe(7);
    expect(v.wrong[0]?.why.length).toBeGreaterThan(15);
  });

  it('an unanswered item counts to fix and says it is unanswered', () => {
    const v = sortVerdict(right.map((r) => ({ ...r, chosen: null })));
    expect(v.toFix).toBe(6);
    expect(v.unanswered).toBe(6);
    expect(v.headline).toBe('6 to fix');
  });

  it('hostile input: unknown item, out-of-range choice, empty list', () => {
    expect(() => sortVerdict([{ item: 'nonsense', chosen: 99 }])).not.toThrow();
    const v = sortVerdict([{ item: 'nonsense', chosen: 99 }]);
    expect(v.allRight).toBe(false);
    expect(sortVerdict([]).allRight).toBe(false);
    expect(sortVerdict([]).headline).toBe('Nothing to check yet');
    const odd = sortVerdict([
      { item: 'TCP', chosen: 4.5 },
      { item: 'TCP', chosen: NaN },
    ]);
    expect(odd.toFix).toBe(2);
  });
});

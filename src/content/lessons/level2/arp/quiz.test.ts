// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { advanceClock, emptyLanState, lanPing } from '@/netcore/lan';
import { BROADCAST_MAC, macForIndex } from '@/netcore/mac';
import type { Network } from '@/netcore/network';
import { ARP_SIM_NETWORK, LAB_IPS } from './logic';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: 'FF-FF-FF-FF-FF-FF, the broadcast address',
    wrong: {
      0: 'is the very thing PC1 lacks',
      2: 'target field inside the ARP message',
      3: 'not involved when the target is on the same network',
    },
  },
  {
    right: 'To PC1 only, using the MAC address in the request',
    wrong: {
      0: 'would reach computers that did not ask',
      1: 'has no use for the answer',
      2: 'does not need the router',
    },
  },
  {
    right: 'The default gateway, 192.168.1.1',
    wrong: {
      1: 'cannot hear a broadcast from here',
      2: 'already knows its own MAC address',
      3: 'has no IP address to ask about',
    },
  },
  {
    right: 'PC1 and PC2 only',
    wrong: {
      0: 'forgets that PC2 stores the sender',
      1: 'forgets that PC3 is not the target',
      3: 'leaves out PC1',
    },
  },
  {
    right: '1, for the first ping only',
    wrong: {
      0: 'right only with no cache at all',
      2: 'would need the entry to expire after 20 seconds',
      3: 'needs ARP unless the answer is cached',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 2.5 quiz', () => {
  it('has exactly 5 questions with unique ids', () => {
    expect(quiz).toHaveLength(5);
    expect(new Set(quiz.map((q) => q.id)).size).toBe(5);
  });

  it.each(quiz.map((q, i) => [q.id, i] as const))(
    '%s: the right option, 3 or 4 distinct options, and an explanation for each wrong one',
    (_id, i) => {
      const q = quiz[i];
      const key = KEY[i];
      if (q === undefined || key === undefined) throw new Error('missing');
      expect(q.options[q.correctIndex]).toBe(key.right);
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      expect(q.options.length).toBeLessThanOrEqual(4);
      expect(new Set(q.options).size).toBe(q.options.length);
      const wrongIndexes = q.options
        .map((_, j) => j)
        .filter((j) => j !== q.correctIndex);
      expect(Object.keys(key.wrong).map(Number)).toEqual(wrongIndexes);
      for (const phrase of Object.values(key.wrong)) {
        expect(q.explanation).toContain(phrase);
      }
    },
  );

  it('spreads the right answers over the positions', () => {
    const positions = quiz.map((q) => q.correctIndex);
    expect(positions).toEqual([1, 3, 0, 2, 1]);
    positions.slice(1).forEach((p, i) => {
      expect(p).not.toBe(positions[i]);
    });
  });

  it('keeps every explanation sentence short (35 words at most)', () => {
    for (const q of quiz) {
      for (const s of sentences(q.explanation)) {
        expect(words(s).length, `${q.id}: "${s}"`).toBeLessThanOrEqual(35);
      }
    }
  });

  it('asks at least two number or scenario questions', () => {
    expect(quiz[2]?.prompt).toContain('255.255.255.0');
    expect(quiz[3]?.prompt).toContain('empty ARP caches');
    expect(quiz[4]?.prompt).toContain('30 seconds');
  });

  const first = lanPing(ARP_SIM_NETWORK, emptyLanState(), 'pc1', LAB_IPS.pc2);

  it('q1 and q2: the request is a broadcast and the reply goes to PC1 only', () => {
    expect(first.traces[0]?.frame.dst).toBe(BROADCAST_MAC);
    expect(first.traces[1]?.frame.dst).toBe(macForIndex(1));
    expect(first.traces[1]?.deliveredTo).toEqual(['pc1']);
  });

  it('q3: for a far address PC1 asks for its gateway, not for the far computer', () => {
    const lan: Network = {
      devices: [
        ...ARP_SIM_NETWORK.devices.map((d) =>
          d.id === 'pc1' ? { ...d, gateway: '192.168.1.1' } : d,
        ),
        {
          id: 'pc4',
          kind: 'pc',
          name: 'PC4',
          ip: '192.168.1.1',
          mask: '255.255.255.0',
          mac: macForIndex(4),
          x: 0,
          y: 0,
        },
      ],
      links: [
        ...ARP_SIM_NETWORK.links,
        { id: 'pc4~sw1', a: 'pc4', b: 'sw1', bPort: 4 },
      ],
    };
    const r = lanPing(lan, emptyLanState(), 'pc1', '203.0.113.5');
    const asked = r.traces[0]?.frame.payload;
    expect(asked?.kind === 'arp' ? asked.targetIp : null).toBe('192.168.1.1');
    expect(r.traces[2]?.frame.dst).toBe(macForIndex(4));
    // The packet inside is still for the far computer.
    const echo = r.traces[2]?.frame.payload;
    expect(echo?.kind === 'icmp-echo' ? echo.dstIp : null).toBe('203.0.113.5');
  });

  it('q4: PC1 and PC2 end up with an entry and PC3 with none', () => {
    expect(first.state.arpCaches.pc1?.map((e) => e.ip)).toEqual([LAB_IPS.pc2]);
    expect(first.state.arpCaches.pc2?.map((e) => e.ip)).toEqual([LAB_IPS.pc1]);
    expect(first.state.arpCaches.pc3 ?? []).toEqual([]);
  });

  it('q5: pings at 0, 10 and 30 seconds send one ARP request, and 60 seconds would send a second', () => {
    const arpRequests = (traces: { frame: { payload: { kind: string } } }[]) =>
      traces.filter((t) => t.frame.payload.kind === 'arp').length / 2;
    let state = emptyLanState();
    let total = 0;
    for (const wait of [0, 9, 19]) {
      state = advanceClock(state, wait);
      const r = lanPing(ARP_SIM_NETWORK, state, 'pc1', LAB_IPS.pc2);
      total += arpRequests(r.traces);
      state = r.state;
    }
    // The third ping was sent at 30 seconds; each ping then moves the clock on by one.
    expect(state.now).toBe(31);
    expect(total).toBe(1);
    const late = lanPing(
      ARP_SIM_NETWORK,
      advanceClock(state, 60),
      'pc1',
      LAB_IPS.pc2,
    );
    expect(arpRequests(late.traces)).toBe(1);
  });
});

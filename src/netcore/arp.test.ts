import { describe, expect, it } from 'vitest';
import {
  ARP_CACHE_SECONDS,
  arpExpire,
  arpLearn,
  arpLookup,
  arpReply,
  arpRequest,
  receiveArp,
  type ArpCache,
} from '@/netcore/arp';
import { ETHERTYPE, type ArpPayload } from '@/netcore/frames';
import { BROADCAST_MAC, ZERO_MAC, macForIndex } from '@/netcore/mac';

const MAC_A = macForIndex(1);
const MAC_B = macForIndex(2);
const IP_A = '192.168.1.10';
const IP_B = '192.168.1.20';
const IP_C = '192.168.1.30';
const A = { ip: IP_A, mac: MAC_A };
const B = { ip: IP_B, mac: MAC_B };
const C = { ip: IP_C, mac: macForIndex(3) };

function arpOf(frame: { payload: { kind: string } }): ArpPayload {
  const p = frame.payload;
  if (p.kind !== 'arp') throw new Error('expected ARP');
  return p as ArpPayload;
}

function requestPayload(sender = A, targetIp = IP_B): ArpPayload {
  return arpOf(arpRequest(sender, targetIp));
}

describe('ARP_CACHE_SECONDS', () => {
  it('is the simulation value of 60', () => {
    expect(ARP_CACHE_SECONDS).toBe(60);
  });
});

describe('arpRequest', () => {
  it('is a broadcast frame with a zero target MAC and EtherType 0x0806', () => {
    const f = arpRequest(A, IP_B);
    expect(f.dst).toBe(BROADCAST_MAC);
    expect(f.src).toBe(MAC_A);
    expect(f.etherType).toBe(0x0806);
    expect(f.etherType).toBe(ETHERTYPE.arp);
    expect(f.payload).toEqual({
      kind: 'arp',
      op: 'request',
      senderMac: MAC_A,
      senderIp: IP_A,
      targetMac: ZERO_MAC,
      targetIp: IP_B,
    });
  });
});

describe('arpReply', () => {
  it('goes unicast back to the asker', () => {
    const f = arpReply(B, requestPayload());
    expect(f.dst).toBe(MAC_A);
    expect(f.src).toBe(MAC_B);
    expect(f.etherType).toBe(ETHERTYPE.arp);
    expect(f.payload).toEqual({
      kind: 'arp',
      op: 'reply',
      senderMac: MAC_B,
      senderIp: IP_B,
      targetMac: MAC_A,
      targetIp: IP_A,
    });
  });
});

describe('receiveArp: the RFC 826 rules', () => {
  it('learns the asker and replies when the target is me', () => {
    const r = receiveArp(B, [], requestPayload(), 5);
    expect(r.cache).toEqual([{ ip: IP_A, mac: MAC_A, learnedAt: 5 }]);
    expect(r.reply?.dst).toBe(MAC_A);
    expect(r.reply?.src).toBe(MAC_B);
    expect(r.reply?.payload).toEqual({
      kind: 'arp',
      op: 'reply',
      senderMac: MAC_B,
      senderIp: IP_B,
      targetMac: MAC_A,
      targetIp: IP_A,
    });
  });

  it('a bystander learns nothing and does not reply', () => {
    const r = receiveArp(C, [], requestPayload(), 5);
    expect(r.cache).toEqual([]);
    expect(r.reply).toBeNull();
  });

  it('a bystander with an old entry updates it but does not reply', () => {
    const old: ArpCache = [{ ip: IP_A, mac: macForIndex(99), learnedAt: 0 }];
    const r = receiveArp(C, old, requestPayload(), 5);
    expect(r.cache).toEqual([{ ip: IP_A, mac: MAC_A, learnedAt: 5 }]);
    expect(r.reply).toBeNull();
  });

  it('a probe from 0.0.0.0 is answered but never learned', () => {
    const probe = requestPayload({ ip: '0.0.0.0', mac: MAC_A });
    const r = receiveArp(B, [], probe, 5);
    expect(r.cache).toEqual([]);
    expect(r.reply).not.toBeNull();
    expect(r.reply?.dst).toBe(MAC_A);
  });

  it('a gratuitous ARP teaches a host with no entry nothing', () => {
    const r = receiveArp(C, [], requestPayload(A, IP_A), 5);
    expect(r.cache).toEqual([]);
    expect(r.reply).toBeNull();
  });

  it('a gratuitous ARP updates a host that already has an entry', () => {
    const old: ArpCache = [{ ip: IP_A, mac: macForIndex(99), learnedAt: 0 }];
    const r = receiveArp(C, old, requestPayload(A, IP_A), 5);
    expect(r.cache).toEqual([{ ip: IP_A, mac: MAC_A, learnedAt: 5 }]);
    expect(r.reply).toBeNull();
  });

  it('learns from a reply addressed to me without replying again', () => {
    const reply = arpOf(arpReply(B, requestPayload()));
    const r = receiveArp(A, [], reply, 7);
    expect(r.cache).toEqual([{ ip: IP_B, mac: MAC_B, learnedAt: 7 }]);
    expect(r.reply).toBeNull();
  });

  it('a duplicate reply refreshes the entry rather than adding a row', () => {
    const reply = arpOf(arpReply(B, requestPayload()));
    const first = receiveArp(A, [], reply, 7);
    const second = receiveArp(A, first.cache, reply, 20);
    expect(second.cache).toEqual([{ ip: IP_B, mac: MAC_B, learnedAt: 20 }]);
  });

  it('never caches its own address', () => {
    const r = receiveArp(B, [], requestPayload({ ip: IP_B, mac: MAC_A }), 5);
    expect(r.cache).toEqual([]);
    expect(r.reply).toBeNull();
  });

  it('leaves a hostile pre-seeded 0.0.0.0 entry alone', () => {
    const seeded: ArpCache = [
      { ip: '0.0.0.0', mac: macForIndex(99), learnedAt: 1 },
    ];
    const probe = requestPayload({ ip: '0.0.0.0', mac: MAC_A });
    expect(receiveArp(C, seeded, probe, 5).cache).toEqual(seeded);
  });

  it('forgets stale entries before applying the rules', () => {
    const old: ArpCache = [{ ip: IP_A, mac: macForIndex(99), learnedAt: 0 }];
    const r = receiveArp(C, old, requestPayload(), 60);
    expect(r.cache).toEqual([]);
  });

  it('does not mutate frozen inputs', () => {
    const old: ArpCache = Object.freeze([
      Object.freeze({ ip: IP_A, mac: macForIndex(99), learnedAt: 0 }),
    ]);
    const payload = Object.freeze(requestPayload());
    const host = Object.freeze({ ...B });
    expect(() => receiveArp(host, old, payload, 5)).not.toThrow();
    expect(old).toEqual([{ ip: IP_A, mac: macForIndex(99), learnedAt: 0 }]);
  });
});

describe('arpLookup, arpLearn and arpExpire', () => {
  const cache: ArpCache = [{ ip: IP_A, mac: MAC_A, learnedAt: 0 }];

  it('an entry is fresh at 59 seconds and gone at 60', () => {
    expect(arpLookup(cache, IP_A, 59)).toBe(MAC_A);
    expect(arpLookup(cache, IP_A, 60)).toBeNull();
    expect(arpLookup(cache, IP_A, 10, 10)).toBeNull();
    expect(arpLookup(cache, IP_A, 9, 10)).toBe(MAC_A);
  });

  it('returns null for an unknown or unparseable IP', () => {
    expect(arpLookup(cache, IP_B, 1)).toBeNull();
    expect(arpLookup(cache, 'nope', 1)).toBeNull();
  });

  it('arpExpire drops old entries only', () => {
    const two: ArpCache = [
      { ip: IP_A, mac: MAC_A, learnedAt: 0 },
      { ip: IP_B, mac: MAC_B, learnedAt: 30 },
    ];
    expect(arpExpire(two, 60)).toEqual([two[1]]);
    expect(arpExpire(two, 59)).toEqual(two);
  });

  it('arpLearn inserts, updates and keeps numeric IP order', () => {
    let c: ArpCache = [];
    c = arpLearn(c, '192.168.1.100', MAC_B, 1);
    c = arpLearn(c, '192.168.1.9', MAC_A, 2);
    expect(c.map((e) => e.ip)).toEqual(['192.168.1.9', '192.168.1.100']);
    c = arpLearn(c, '192.168.1.9', macForIndex(7), 3);
    expect(c).toHaveLength(2);
    expect(c[0]).toEqual({
      ip: '192.168.1.9',
      mac: macForIndex(7),
      learnedAt: 3,
    });
  });

  it('arpLearn stores the MAC in canonical form', () => {
    expect(arpLearn([], IP_A, '00-00-5E-00-53-01', 0)[0]?.mac).toBe(MAC_A);
  });
});

describe('hostile input', () => {
  const payload = requestPayload();
  const badOp = { ...payload, op: 'x' } as unknown as ArpPayload;
  it.each([
    [
      'arpRequest bad sender IP',
      () => arpRequest({ ip: '1.2.3', mac: MAC_A }, IP_B),
    ],
    [
      'arpRequest bad sender MAC',
      () => arpRequest({ ip: IP_A, mac: 'zz' }, IP_B),
    ],
    ['arpRequest bad target', () => arpRequest(A, '999.1.1.1')],
    [
      'arpRequest multicast sender MAC',
      () => arpRequest({ ip: IP_A, mac: BROADCAST_MAC }, IP_B),
    ],
    ['arpReply to a reply', () => arpReply(B, { ...payload, op: 'reply' })],
    [
      'arpReply bad responder',
      () => arpReply({ ip: 'x', mac: MAC_B }, payload),
    ],
    [
      'arpReply bad request MAC',
      () => arpReply(B, { ...payload, senderMac: 'x' }),
    ],
    [
      'arpReply to broadcast',
      () => arpReply(B, { ...payload, senderMac: BROADCAST_MAC }),
    ],
    [
      'arpReply responder 0.0.0.0',
      () => arpReply({ ip: '0.0.0.0', mac: MAC_B }, payload),
    ],
    [
      'receiveArp bad host',
      () => receiveArp({ ip: '', mac: MAC_B }, [], payload, 0),
    ],
    [
      'receiveArp bad payload IP',
      () => receiveArp(B, [], { ...payload, senderIp: '1.1.1' }, 0),
    ],
    [
      'receiveArp bad payload MAC',
      () => receiveArp(B, [], { ...payload, senderMac: '1' }, 0),
    ],
    ['receiveArp bad payload op', () => receiveArp(B, [], badOp, 0)],
    ['receiveArp negative time', () => receiveArp(B, [], payload, -1)],
    ['receiveArp NaN time', () => receiveArp(B, [], payload, NaN)],
    ['receiveArp Infinity time', () => receiveArp(B, [], payload, Infinity)],
    ['receiveArp ttl 0', () => receiveArp(B, [], payload, 0, 0)],
    ['arpLearn bad IP', () => arpLearn([], 'a.b.c.d', MAC_A, 0)],
    ['arpLearn 0.0.0.0', () => arpLearn([], '0.0.0.0', MAC_A, 0)],
    ['arpLearn bad MAC', () => arpLearn([], IP_A, 'q', 0)],
    ['arpLearn multicast MAC', () => arpLearn([], IP_A, BROADCAST_MAC, 0)],
    ['arpLearn negative time', () => arpLearn([], IP_A, MAC_A, -5)],
    ['arpLookup negative time', () => arpLookup([], IP_A, -1)],
    ['arpLookup ttl 0', () => arpLookup([], IP_A, 1, 0)],
    ['arpExpire NaN time', () => arpExpire([], NaN)],
    ['arpExpire negative ttl', () => arpExpire([], 1, -1)],
  ])('%s throws RangeError', (_name, fn) => {
    expect(fn).toThrow(RangeError);
  });

  it('an empty cache is fine everywhere', () => {
    expect(arpExpire([], 5)).toEqual([]);
    expect(arpLookup([], IP_A, 5)).toBeNull();
  });
});

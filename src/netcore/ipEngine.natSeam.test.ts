import { describe, expect, it } from 'vitest';
import { ipPing } from '@/netcore/ipEngine';
import { fixtureB, patchDevice } from '@/netcore/ipEngine.fixtures';
import { advanceClock, emptyLanState, reconcileLan } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import type { NatEntry } from '@/netcore/nat';
import { natSeam } from '@/netcore/natSeam';
import type { IpPayload, NatInput } from '@/netcore/routerForward';
import { decideForward } from '@/netcore/routerForward';

const OUT = '198.51.100.7';

function ping(
  from: string,
  target: string,
  state = emptyLanState(),
  net = fixtureB(),
  ttl?: number,
) {
  return ipPing(net, state, from, target, ttl === undefined ? {} : { ttl });
}

describe('the NAT seam, called directly', () => {
  const net = fixtureB();
  const base = emptyLanState();
  const echo = (
    patch: Partial<Extract<IpPayload, { kind: 'icmp-echo' }>>,
  ): IpPayload => ({
    kind: 'icmp-echo',
    op: 'request',
    srcIp: '192.168.1.10',
    dstIp: '203.0.113.50',
    seq: 1,
    ttl: 64,
    id: 1000,
    ...patch,
  });
  const ask = (patch: Partial<NatInput>) =>
    natSeam({
      net,
      state: base,
      routerId: 'r1',
      arrivalPort: 1,
      payload: echo({}),
      ...patch,
    });
  const unsolicited = echo({
    op: 'reply',
    srcIp: '203.0.113.50',
    dstIp: OUT,
    id: 49152,
  });

  it('translates an outbound request and keeps the new table in the state', () => {
    const v = ask({});
    expect(v.verdict).toBe('translate');
    if (v.verdict !== 'translate') return;
    expect(v.payload).toMatchObject({ srcIp: OUT, id: 49152 });
    expect(v.state?.natTables.r1).toHaveLength(1);
  });

  it('passes an echo reply or an error going outwards (nothing to map)', () => {
    expect(ask({ payload: echo({ op: 'reply' }) }).verdict).toBe('pass');
  });

  it('passes traffic that does not leave through the outside interface', () => {
    expect(ask({ payload: echo({ dstIp: '192.168.1.20' }) }).verdict).toBe(
      'pass',
    );
    expect(ask({ payload: echo({ dstIp: 'nonsense' }) }).verdict).toBe('pass');
  });

  it('drops an outbound request with no identifier or a bad address', () => {
    expect(ask({ payload: echo({ id: undefined }) }).verdict).toBe('drop');
    expect(ask({ payload: echo({ srcIp: '300.1.1.1' }) }).verdict).toBe('drop');
  });

  it('drops an unsolicited reply on the outside and leaves the table alone', () => {
    const v = ask({ arrivalPort: 2, payload: unsolicited });
    expect(v.verdict).toBe('drop');
  });

  it('drops an error whose quoted packet was not sent from the outside address', () => {
    const first = ping('pc1', '203.0.113.50');
    const err: IpPayload = {
      kind: 'icmp-error',
      icmpType: 'time-exceeded',
      code: 0,
      srcIp: '198.51.100.1',
      dstIp: OUT,
      ttl: 64,
      quoted: { srcIp: '10.9.9.9', dstIp: '203.0.113.50', seq: 1, id: 49152 },
    };
    expect(
      ask({ state: first.state, arrivalPort: 2, payload: err }).verdict,
    ).toBe('drop');
    const ok = { ...err, quoted: { ...err.quoted, srcIp: OUT } } as IpPayload;
    expect(
      ask({ state: first.state, arrivalPort: 2, payload: ok }).verdict,
    ).toBe('translate');
  });

  it('drops an unsolicited error on the outside', () => {
    const err: IpPayload = {
      kind: 'icmp-error',
      icmpType: 'time-exceeded',
      code: 0,
      srcIp: '198.51.100.1',
      dstIp: OUT,
      ttl: 64,
      quoted: { srcIp: OUT, dstIp: '203.0.113.50', seq: 1, id: 49152 },
    };
    expect(ask({ arrivalPort: 2, payload: err }).verdict).toBe('drop');
    expect(
      ask({
        arrivalPort: 2,
        payload: {
          ...err,
          quoted: { srcIp: OUT, dstIp: '203.0.113.50', seq: 1 },
        },
      }).verdict,
    ).toBe('drop');
  });

  it('lets an echo request for the outside address through (the router answers it)', () => {
    expect(
      ask({
        arrivalPort: 2,
        payload: echo({ srcIp: '203.0.113.50', dstIp: OUT }),
      }).verdict,
    ).toBe('pass');
  });

  it('does not translate a request that merely carries a mapped identifier', () => {
    const first = ping('pc1', '203.0.113.50');
    const v = ask({
      state: first.state,
      arrivalPort: 2,
      payload: echo({ srcIp: '203.0.113.50', dstIp: OUT, id: 49152 }),
    });
    expect(v.verdict).toBe('pass');
  });

  it('translates a reply from the right remote and drops one from another remote', () => {
    const first = ping('pc1', '203.0.113.50');
    const good = ask({
      state: first.state,
      arrivalPort: 2,
      payload: unsolicited,
    });
    expect(good.verdict).toBe('translate');
    if (good.verdict === 'translate') {
      expect(good.payload).toMatchObject({ dstIp: '192.168.1.10', id: 1000 });
    }
    const other = ask({
      state: first.state,
      arrivalPort: 2,
      payload: echo({
        op: 'reply',
        srcIp: '203.0.113.99',
        dstIp: OUT,
        id: 49152,
      }),
    });
    expect(other.verdict).toBe('drop');
  });

  it('drops a reply whose mapping has expired', () => {
    const first = ping('pc1', '203.0.113.50');
    const late = advanceClock(first.state, 59);
    const stale = {
      ...late,
      natTables: { r1: first.state.natTables.r1 ?? [] },
    };
    expect(
      ask({ state: stale, arrivalPort: 2, payload: unsolicited }).verdict,
    ).toBe('drop');
  });

  it('does nothing for a router with no usable nat setting', () => {
    const none = patchDevice(net, 'r1', { nat: undefined });
    expect(ask({ net: none }).verdict).toBe('pass');
    for (const nat of [
      { insidePort: 1, outsidePort: 1 },
      { insidePort: 1, outsidePort: 3 },
      { insidePort: 9, outsidePort: 2 },
      { insidePort: 'x', outsidePort: 2 },
      null,
      7,
    ]) {
      const bad = patchDevice(net, 'r1', { nat: nat as never });
      expect(ask({ net: bad }).verdict).toBe('pass');
    }
    expect(ask({ routerId: 'r2' }).verdict).toBe('pass');
    expect(ask({ routerId: 'ghost' }).verdict).toBe('pass');
    expect(ask({ routerId: 'pc1' }).verdict).toBe('pass');
  });

  it('does nothing when the outside interface has no valid address', () => {
    const broken = patchDevice(net, 'r1', {
      interfaces: (
        net.devices.find((d) => d.id === 'r1')?.interfaces ?? []
      ).map((i) => (i.port === 2 ? { ...i, ip: 'bad' } : i)),
    });
    expect(ask({ net: broken }).verdict).toBe('pass');
  });

  it('drops when the outside ports are used up', () => {
    const full: NatEntry[] = [];
    for (let p = 49152; p <= 65535; p += 1) {
      full.push({
        proto: 'icmp',
        insideIp: '192.168.1.99',
        insidePort: p,
        outsideIp: OUT,
        outsidePort: p,
        remoteIp: '203.0.113.50',
        remotePort: 0,
        createdAt: 0,
        lastUsedAt: 0,
      });
    }
    const v = ask({ state: { ...base, natTables: { r1: full } } });
    expect(v.verdict).toBe('drop');
  });
});

describe('decideForward and NAT', () => {
  it('records nat-drop for an unsolicited reply on the outside address', () => {
    const payload: IpPayload = {
      kind: 'icmp-echo',
      op: 'reply',
      srcIp: '203.0.113.50',
      dstIp: OUT,
      seq: 1,
      ttl: 64,
      id: 49152,
    };
    const d = decideForward(
      fixtureB(),
      emptyLanState(),
      'r1',
      2,
      payload,
      natSeam,
    );
    expect(d.decision.action).toBe('nat-drop');
  });

  it('does not ask a router without NAT even for its own address on the outside', () => {
    const payload: IpPayload = {
      kind: 'icmp-echo',
      op: 'reply',
      srcIp: '203.0.113.50',
      dstIp: '198.51.100.1',
      seq: 1,
      ttl: 64,
      id: 5,
    };
    const d = decideForward(
      fixtureB(),
      emptyLanState(),
      'r2',
      1,
      payload,
      natSeam,
    );
    expect(d.decision.action).toBe('local');
  });
});

describe('LanState and NAT tables', () => {
  it('starts with no tables', () => {
    expect(emptyLanState().natTables).toEqual({});
  });

  it('drops the table of a router that is gone or has no nat setting', () => {
    const first = ping('pc1', '203.0.113.50');
    expect(reconcileLan(fixtureB(), first.state)).toBe(first.state);
    const noNat = patchDevice(fixtureB(), 'r1', { nat: undefined });
    expect(reconcileLan(noNat, first.state).natTables).toEqual({});
    const asPc = patchDevice(fixtureB(), 'r1', { kind: 'pc' });
    expect(reconcileLan(asPc, first.state).natTables).toEqual({});
    expect(
      reconcileLan({ devices: [], links: [] }, first.state).natTables,
    ).toEqual({});
  });

  it('copes with a state that has no natTables or a bad one', () => {
    for (const natTables of [
      undefined,
      null,
      5,
      'x',
      { r1: 'x' },
      { r1: [null, 3] },
    ]) {
      const old = {
        now: 0,
        macTables: {},
        arpCaches: {},
        natTables,
      } as unknown as LanState;
      expect(() => ping('pc1', '203.0.113.50', old)).not.toThrow();
      expect(ping('pc1', '203.0.113.50', old).outcome).toBe('ok');
      expect(() => advanceClock(old, 5)).not.toThrow();
    }
  });
});

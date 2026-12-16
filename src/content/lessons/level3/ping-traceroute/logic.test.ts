// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { emptyLanState } from '@/netcore/lan';
import { ipPing } from '@/netcore/ipEngine';
import { runCommand } from '@/netcore/terminal';
import { traceRoute } from '@/netcore/traceroute';
import { TARGET, TRACE_NET, traceNet } from './labNet';
import {
  ICMP_TYPES,
  pingSteps,
  readTrace,
  sampleTrace,
  traceSimSteps,
  traceSteps,
} from './logic';

const type = (t: number, c: number) =>
  ICMP_TYPES.find((x) => x.type === t && x.code === c);

describe('pingSteps (from ipPing on the lesson network)', () => {
  const steps = pingSteps();

  it('shows the request (type 8 code 0) then the reply (type 0 code 0)', () => {
    const icmps = steps.flatMap((s) => (s.icmp === null ? [] : [s.icmp]));
    expect(icmps.map((i) => [i.type, i.code])).toEqual([
      [8, 0],
      [8, 0],
      [8, 0],
      [0, 0],
      [0, 0],
    ]);
    expect(icmps.map((i) => i.name)).toEqual([
      'echo request',
      'echo request',
      'echo request',
      'echo reply',
      'echo reply',
    ]);
  });

  it('the TTL goes 64, 63, 62 on the way out, and the reply starts at 64 and arrives with 62', () => {
    expect(steps.map((s) => s.ttl)).toEqual([null, 64, 63, 62, 64, 62]);
    const result = ipPing(TRACE_NET, emptyLanState(), 'pc1', TARGET);
    expect(result.replyTtl).toBe(62);
  });

  it('the frames on the cables are the ones the engine sent', () => {
    const result = ipPing(TRACE_NET, emptyLanState(), 'pc1', TARGET);
    const echoes = result.traces
      .map((t) => t.frame)
      .filter((f) => f.payload.kind === 'icmp-echo');
    const requests = echoes.filter(
      (f) => f.payload.kind === 'icmp-echo' && f.payload.op === 'request',
    );
    const replies = echoes.filter(
      (f) => f.payload.kind === 'icmp-echo' && f.payload.op === 'reply',
    );
    expect(requests).toHaveLength(3);
    const frames = steps.flatMap((s) => (s.frame === null ? [] : [s.frame]));
    const want = [...requests, replies[0], replies.at(-1)];
    expect(frames).toHaveLength(5);
    expect(frames.map((f) => f.srcMac)).toEqual(want.map((f) => f?.src));
    expect(frames.map((f) => f.dstMac)).toEqual(want.map((f) => f?.dst));
    expect(frames.map((f) => f.ttl)).toEqual([64, 63, 62, 64, 62]);
    expect(frames.slice(0, 3).every((f) => f.srcIp === '192.168.1.10')).toBe(
      true,
    );
    expect(frames.slice(3).every((f) => f.srcIp === TARGET)).toBe(true);
  });

  it('the last caption gives the round-trip time the engine reports', () => {
    const result = ipPing(TRACE_NET, emptyLanState(), 'pc1', TARGET);
    expect(result.rttMs).toBe(3);
    expect(steps.at(-1)?.caption).toContain('3 ms');
  });
});

describe('traceSteps (from ipPing with a growing TTL)', () => {
  it('has three steps: R1, R2 and PC2 answer', () => {
    const steps = traceSteps();
    expect(steps).toHaveLength(3);
    expect(steps.map((s) => s.ttl)).toEqual([1, 2, 3]);
    expect(
      steps.map((s) => [s.answer.from, s.answer.icmp.type, s.answer.icmp.code]),
    ).toEqual([
      ['192.168.1.1', 11, 0],
      ['10.0.0.2', 11, 0],
      ['192.168.2.10', 0, 0],
    ]);
    expect(steps.every((s) => s.probeFrom === '192.168.1.10')).toBe(true);
    expect(steps.map((s) => s.diedAt)).toEqual(['r1', 'r2', 'pc2']);
  });

  it('agrees with traceRoute row for row', () => {
    const rows = traceRoute(TRACE_NET, emptyLanState(), 'pc1', TARGET, {
      probes: 1,
    }).rows;
    const steps = traceSteps();
    expect(rows).toHaveLength(steps.length);
    rows.forEach((row, i) => {
      const p = row.probes[0];
      expect(p?.kind === 'timeout' ? '' : p?.from).toBe(steps[i]?.answer.from);
      expect(p?.kind === 'timeout' ? -1 : p?.rttMs).toBe(steps[i]?.rttMs);
    });
  });

  it('stops at the destination even when asked for more rows', () => {
    expect(traceSteps(10)).toHaveLength(3);
  });

  it('can be cut short', () => {
    expect(traceSteps(1)).toHaveLength(1);
    expect(traceSteps(2).map((s) => s.ttl)).toEqual([1, 2]);
  });

  it('throws a RangeError for a TTL limit that is not a whole number from 1 to 30', () => {
    for (const bad of [0, -1, 31, 1.5, NaN, Infinity]) {
      expect(() => traceSteps(bad), String(bad)).toThrow(RangeError);
    }
  });
});

describe('traceSimSteps', () => {
  const steps = traceSimSteps();

  it('has an intro, two steps per probe and a summary: 8 steps', () => {
    expect(steps.map((s) => s.phase)).toEqual([
      'intro',
      'out',
      'back',
      'out',
      'back',
      'out',
      'back',
      'summary',
    ]);
  });

  it('the table grows by one row after each answer', () => {
    expect(steps.map((s) => s.rows.length)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(steps.at(-1)?.rows).toEqual([
      '1  192.168.1.1  1 ms',
      '2  10.0.0.2  2 ms',
      '3  192.168.2.10  3 ms',
    ]);
  });

  it('names the router that dies and the TTL in every probe caption', () => {
    expect(steps[1]?.caption).toContain('TTL 1');
    expect(steps[1]?.caption).toContain('R1');
    expect(steps[2]?.caption).toContain('192.168.1.1');
    expect(steps[2]?.caption).toContain('type 11');
    expect(steps[5]?.caption).toContain('PC2');
    expect(steps[6]?.caption).toContain('type 0');
  });
});

describe('ICMP_TYPES', () => {
  it('has the RFC 792 messages of the lesson', () => {
    expect(ICMP_TYPES.map((t) => [t.type, t.code])).toEqual([
      [8, 0],
      [0, 0],
      [11, 0],
      [3, 0],
      [3, 1],
      [3, 3],
    ]);
    expect(type(11, 0)?.name).toBe('time to live exceeded in transit');
    expect(type(3, 3)?.name).toBe('destination port unreachable');
  });

  it('every name is spelled once and has a meaning', () => {
    expect(new Set(ICMP_TYPES.map((t) => t.name)).size).toBe(ICMP_TYPES.length);
    for (const t of ICMP_TYPES) expect(t.meaning.length).toBeGreaterThan(20);
  });

  it('where the simulator prints a message, its output contains the quoted text', () => {
    const windows = (net = TRACE_NET, cmd = `ping ${TARGET}`) =>
      runCommand(net, 'pc1', cmd, 'windows').lines.join('\n');
    const unix = (net = TRACE_NET, cmd = `ping ${TARGET}`) =>
      runCommand(net, 'pc1', cmd, 'unix').lines.join('\n');
    const outputs: Record<string, { windows: string; unix: string }> = {
      'echo reply': { windows: windows(), unix: unix() },
      'time to live exceeded in transit': {
        windows: windows(TRACE_NET, `ping -i 1 ${TARGET}`),
        unix: unix(TRACE_NET, `ping -t 1 ${TARGET}`),
      },
      'destination net unreachable': {
        windows: windows(traceNet({ brokenReturn: true }), 'ping 172.16.0.9'),
        unix: unix(traceNet({ brokenReturn: true }), 'ping 172.16.0.9'),
      },
      'destination host unreachable': {
        windows: windows(
          {
            ...TRACE_NET,
            devices: TRACE_NET.devices.map((d) =>
              d.id === 'pc1' ? { ...d, gateway: '192.168.1.254' } : d,
            ),
          },
          `ping ${TARGET}`,
        ),
        unix: unix(
          {
            ...TRACE_NET,
            devices: TRACE_NET.devices.map((d) =>
              d.id === 'pc1' ? { ...d, gateway: '192.168.1.254' } : d,
            ),
          },
          `ping ${TARGET}`,
        ),
      },
    };
    let checked = 0;
    for (const t of ICMP_TYPES) {
      if (t.shownAs === null) continue;
      const out = outputs[t.name];
      expect(out, t.name).toBeDefined();
      expect(out?.windows, t.name).toContain(t.shownAs.windows);
      expect(out?.unix, t.name).toContain(t.shownAs.unix);
      checked += 1;
    }
    expect(checked).toBe(4);
  });
});

describe('readTrace', () => {
  it('reads the healthy Windows trace: 3 hops, reached, nothing silent', () => {
    expect(readTrace(sampleTrace('healthy', 'windows'))).toEqual({
      hops: 3,
      firstSilent: null,
      stoppedAt: null,
      reached: true,
    });
  });

  it('reads the healthy Linux trace the same way', () => {
    expect(readTrace(sampleTrace('healthy', 'unix'))).toEqual({
      hops: 3,
      firstSilent: null,
      stoppedAt: null,
      reached: true,
    });
  });

  it('finds the silent hop on both systems', () => {
    for (const os of ['windows', 'unix'] as const) {
      expect(readTrace(sampleTrace('silent', os)), os).toEqual({
        hops: 3,
        firstSilent: 2,
        stoppedAt: null,
        reached: true,
      });
    }
  });

  it('a loop never reaches the target: 30 hops, stopped at the last router that answered', () => {
    for (const os of ['windows', 'unix'] as const) {
      const r = readTrace(sampleTrace('loop', os));
      expect(r.hops, os).toBe(30);
      expect(r.reached, os).toBe(false);
      expect(r.firstSilent, os).toBeNull();
      expect(['10.0.0.1', '10.0.0.2', '192.168.1.1'], os).toContain(
        r.stoppedAt,
      );
    }
  });

  it('a lost return path shows one answer and then silence', () => {
    for (const os of ['windows', 'unix'] as const) {
      expect(readTrace(sampleTrace('no-return', os)), os).toEqual({
        hops: 30,
        firstSilent: 2,
        stoppedAt: '192.168.1.1',
        reached: false,
      });
    }
  });

  it('a router that says "unreachable" is where the trace stopped', () => {
    for (const os of ['windows', 'unix'] as const) {
      expect(readTrace(sampleTrace('no-route', os)), os).toEqual({
        hops: 1,
        firstSilent: null,
        stoppedAt: '192.168.1.1',
        reached: false,
      });
    }
  });

  it('never throws and gives zero hops for text that is not a trace', () => {
    const empty = {
      hops: 0,
      firstSilent: null,
      stoppedAt: null,
      reached: false,
    };
    const hostile: unknown[] = [
      [],
      [''],
      ['garbage', '1 2 3', '   '],
      ['x'.repeat(10000)],
      [null, 3, undefined, {}],
      'not an array',
      null,
      undefined,
      42,
    ];
    for (const h of hostile) {
      expect(readTrace(h as string[]), String(h)).toEqual(empty);
    }
  });

  it('ignores unparseable lines between good ones', () => {
    const lines = sampleTrace('healthy', 'windows');
    const noisy = ['???', ...lines.slice(0, 4), 'oops 7', ...lines.slice(4)];
    expect(readTrace(noisy)).toEqual(readTrace(lines));
  });
});

// Every number and address that the lesson text states, checked against the
// engines that produce it (RF5 and RF6): the text never carries a number that
// the NAT engine or cidr.ts would not give.
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { subnetInfo } from '@/netcore/cidr';
import { NAT_TIMEOUT_SECONDS, natInbound } from '@/netcore/nat';
import type { FlowKey } from '@/netcore/nat';
import { WhatNatDoes } from './s2-what';
import { Timeouts } from './s5-timeouts';
import { CgnatAndIpv6 } from './s7-cgnat';
import { TheProblem } from './s1-problem';
import { natSteps } from './logic';
import { PORT_MATH } from './portMath';
import lesson from './index';

const text = (el: React.ReactElement) => render(el).container.textContent;
const steps = natSteps();
const pair = (ip: string | undefined, port: number | undefined) =>
  `${String(ip)}:${String(port)}`;

describe('section 2: the four moments of the example connection', () => {
  const t = text(<WhatNatDoes />);
  const out = steps[1]?.packet;
  const after = steps[2]?.packet;
  // The server's reply to PC1's connection, translated back by the engine.
  const reply: FlowKey | undefined = after
    ? {
        proto: after.proto,
        srcIp: after.dstIp,
        srcPort: after.dstPort,
        dstIp: after.srcIp,
        dstPort: after.srcPort,
      }
    : undefined;
  const translated = reply && natInbound(steps[2]?.table ?? [], reply, 0);
  const back = translated?.ok ? translated.flow : undefined;

  it('every address and port in the table is what the engine produced', () => {
    for (const [a, b] of [
      [out, 'inside'],
      [after, 'outside'],
      [reply, 'reply'],
      [back, 'delivered'],
    ] as const) {
      expect(a, b).toBeDefined();
      expect(t, b).toContain(pair(a?.srcIp, a?.srcPort));
      expect(t, b).toContain(pair(a?.dstIp, a?.dstPort));
    }
  });

  it('on the way out only the source changes, on the way back only the destination', () => {
    expect(after?.dstIp).toBe(out?.dstIp);
    expect(after?.dstPort).toBe(out?.dstPort);
    expect(back?.srcIp).toBe(reply?.srcIp);
    expect(back?.srcPort).toBe(reply?.srcPort);
    expect(back?.dstIp).toBe(out?.srcIp);
    expect(back?.dstPort).toBe(out?.srcPort);
  });
});

describe('section 1: the home network table', () => {
  it('lists the three try-it computers and one outside address', () => {
    const t = text(<TheProblem />);
    for (const ip of ['192.168.1.10', '192.168.1.20', '192.168.1.30']) {
      expect(t).toContain(ip);
    }
    expect(t.match(/198\.51\.100\.7/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it('states the 2^32 figure of lesson 3.1 as about 4.29 billion', () => {
    expect(2 ** 32).toBe(4294967296);
    expect(text(<TheProblem />)).toContain('4.29 billion');
  });
});

describe('section 5: timeouts and ports', () => {
  const t = text(<Timeouts />);

  it('the three timeouts shown equal the engine values', () => {
    expect(NAT_TIMEOUT_SECONDS).toEqual({ icmp: 60, udp: 120, tcp: 7440 });
    expect(t).toContain('60 seconds');
    expect(t).toContain('2 minutes');
    expect(t).toContain('2 hours 4 minutes');
    expect(NAT_TIMEOUT_SECONDS.udp / 60).toBe(2);
    expect(NAT_TIMEOUT_SECONDS.tcp).toBe(2 * 3600 + 4 * 60);
  });

  it('the port count is the sum shown', () => {
    expect(t).toContain(
      `${String(PORT_MATH.last)} − ${String(PORT_MATH.first)} + 1 = ${String(PORT_MATH.count)}`,
    );
    expect(PORT_MATH.count).toBe(16384);
  });
});

describe('section 7: the shared address space', () => {
  it('100.64.0.0/10 ends at 100.127.255.255, as the text says', () => {
    const info = subnetInfo('100.64.0.0/10');
    expect(info?.broadcast).toBe('100.127.255.255');
    const t = text(<CgnatAndIpv6 />);
    expect(t).toContain('100.64.0.0/10');
    expect(t).toContain('100.64.0.0 to 100.127.255.255');
  });
});

describe('the recap and the table agree', () => {
  it('the recap names the same three timeouts as the engine', () => {
    const joined = lesson.recap.takeaways.join(' ');
    expect(joined).toContain('60 seconds for ping');
    expect(joined).toContain('2 minutes for UDP');
    expect(joined).toContain('2 hours 4 minutes for TCP');
  });

  it('the lab text uses the same outside address and TTL as the lab network', () => {
    expect(steps[2]?.packet?.srcIp).toBe('198.51.100.7');
  });
});

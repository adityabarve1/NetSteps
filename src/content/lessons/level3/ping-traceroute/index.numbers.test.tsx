// Numbers and lines that the lesson text shows, checked against the engine.
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { runCommand } from '@/netcore/terminal';
import { TARGET, TRACE_NET } from './labNet';
import { sampleTrace } from './logic';
import { IcmpMessageDeeper, WhatPingDoes } from './s1-ping';
import { ReadingPing } from './s2-reading';
import { TtlSection } from './s3-ttl';
import { ReadingTraceroute } from './s5-reading';
import { TroubleshootingRoutine } from './s7-routine';

const cells = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .slice(1)
    .map((r) => Array.from(r.querySelectorAll('th,td'), (c) => c.textContent));

describe('section 1: the ping table and the printed reply', () => {
  it('shows the five messages of one ping with the engine TTLs', () => {
    const { container } = render(<WhatPingDoes />);
    const t = container.querySelector('table');
    if (t === null) throw new Error('no table');
    expect(cells(t)).toEqual([
      ['The request leaves PC1', 'echo request', '8, 0', '64'],
      ['The request leaves R1', 'echo request', '8, 0', '63'],
      ['The request leaves R2 and reaches PC2', 'echo request', '8, 0', '62'],
      ['The reply leaves PC2', 'echo reply', '0, 0', '64'],
      ['The reply reaches PC1', 'echo reply', '0, 0', '62'],
    ]);
  });

  it('prints the practice terminal output, byte for byte', () => {
    const { container } = render(<WhatPingDoes />);
    expect(container.querySelector('pre')?.textContent).toBe(
      runCommand(TRACE_NET, 'pc1', `ping ${TARGET}`, 'windows').lines.join(
        '\n',
      ),
    );
    expect(container.querySelector('pre')?.textContent).toContain('TTL=126');
  });

  it('the Go deeper table lists the six messages', () => {
    const { container } = render(<IcmpMessageDeeper />);
    const t = container.querySelector('table');
    if (t === null) throw new Error('no table');
    expect(cells(t).map((r) => r[0])).toEqual([
      '8, 0',
      '0, 0',
      '11, 0',
      '3, 0',
      '3, 1',
      '3, 3',
    ]);
  });
});

describe('section 2: the five failures', () => {
  it('prints the exact Windows and Linux lines of the practice terminal', () => {
    const { container } = render(<ReadingPing />);
    const t = container.querySelector('table');
    if (t === null) throw new Error('no table');
    const rows = cells(t);
    expect(rows.map((r) => r[2])).toEqual([
      'Reply from 192.168.2.10: bytes=32 time=3ms TTL=126',
      'Reply from 192.168.1.10: Destination host unreachable.',
      'Reply from 192.168.1.1: Destination net unreachable.',
      'Reply from 192.168.1.1: TTL expired in transit.',
      'Request timed out.',
    ]);
    expect(rows[2]?.[3]).toBe(
      'From 192.168.1.1 icmp_seq=1 Destination Net Unreachable',
    );
  });
});

describe('section 3: the TTL numbers', () => {
  it('says 64, 63, 62 and a reply that arrives with 62', () => {
    render(<TtlSection />);
    expect(
      screen.getByText(/starts the request at TTL 64/),
    ).toBeInTheDocument();
    expect(screen.getByText(/lowers it\s+to 63/)).toBeInTheDocument();
    expect(screen.getByText(/reaches PC1 with TTL 62/)).toBeInTheDocument();
  });
});

describe('section 5: the printed traces', () => {
  it('prints exactly the lines of the practice terminal for each network', () => {
    const { container } = render(<ReadingTraceroute />);
    const pres = Array.from(
      container.querySelectorAll('pre'),
      (p) => p.textContent,
    );
    expect(pres[0]).toBe(sampleTrace('healthy', 'windows').join('\n'));
    expect(pres[1]).toBe(sampleTrace('healthy', 'unix').join('\n'));
    expect(pres[2]).toBe(sampleTrace('silent', 'windows').join('\n'));
    expect(pres[3]).toBe(
      sampleTrace('no-return', 'windows').slice(0, 7).join('\n'),
    );
    expect(pres[4]).toBe(sampleTrace('no-route', 'windows').join('\n'));
    expect(pres[5]).toBe(sampleTrace('no-route', 'unix').join('\n'));
    expect(pres[6]).toBe(
      sampleTrace('loop', 'windows').slice(0, 11).join('\n'),
    );
  });

  it('the healthy Windows trace has the three addresses of the lesson network', () => {
    const lines = sampleTrace('healthy', 'windows');
    expect(
      lines
        .filter((l) => /^ +\d/.test(l))
        .map((l) => l.trim().split(/\s+/).at(-1)),
    ).toEqual(['192.168.1.1', '10.0.0.2', '192.168.2.10']);
  });

  it('the silent trace has stars on row 2 and the loop repeats two routers', () => {
    expect(sampleTrace('silent', 'windows')[4]).toContain('Request timed out.');
    const loop = sampleTrace('loop', 'windows')
      .slice(3, 9)
      .map((l) => l.trim().split(/\s+/).at(-1));
    expect(loop).toEqual([
      '192.168.1.1',
      '10.0.0.2',
      '10.0.0.1',
      '10.0.0.2',
      '10.0.0.1',
      '10.0.0.2',
    ]);
  });
});

describe('section 7: the loopback line', () => {
  it('is the practice terminal line for 127.0.0.1', () => {
    const { container } = render(<TroubleshootingRoutine />);
    expect(container.querySelector('pre')?.textContent).toBe(
      runCommand(TRACE_NET, 'pc1', 'ping 127.0.0.1', 'windows').lines[1],
    );
  });
});

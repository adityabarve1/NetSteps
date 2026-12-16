import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { NatInspector } from '@/labs/NatInspector';
import { ipPing } from '@/netcore/ipEngine';
import { fixtureA, fixtureB } from '@/netcore/ipEngine.fixtures';
import { advanceClock, emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';

const show = (lan: LanState, net = fixtureB()) =>
  render(<NatInspector net={net} lan={lan} />);

const crossed = () =>
  ipPing(fixtureB(), emptyLanState(), 'pc1', '203.0.113.50').state;

describe('NatInspector', () => {
  it('says nothing has crossed yet', () => {
    show(emptyLanState());
    expect(
      screen.getByText('Empty. Nothing has crossed R1 yet.'),
    ).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(
      'R1 is translating 0 connections.',
    );
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows one row once a ping has crossed', () => {
    show(crossed());
    const t = screen.getByRole('table', { name: 'R1 NAT table' });
    const rows = within(t).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(1);
    const text = rows[0]?.textContent;
    expect(text).toContain('icmp');
    expect(text).toContain('192.168.1.10 (echo id 1000)');
    expect(text).toContain('198.51.100.7 (echo id 49152)');
    expect(text).toContain('203.0.113.50');
    expect(screen.getByRole('status')).toHaveTextContent(
      'R1 is translating 1 connection.',
    );
    expect(
      within(t)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Protocol', 'Inside', 'Outside', 'Remote', 'Age (s)']);
  });

  it('counts the age from the last use and leaves out expired rows', () => {
    const aged = advanceClock(crossed(), 30);
    show(aged);
    const row = within(
      screen.getByRole('table', { name: 'R1 NAT table' }),
    ).getAllByRole('row')[1];
    if (row === undefined) throw new Error('no row');
    const entry = aged.natTables.r1?.[0];
    const age = aged.now - (entry?.lastUsedAt ?? 0);
    expect(age).toBeGreaterThanOrEqual(30);
    expect(within(row).getAllByRole('cell').at(-1)).toHaveTextContent(
      String(age),
    );
  });

  it('empties after the entry times out', () => {
    show(advanceClock(crossed(), 300));
    expect(
      screen.getByText('Empty. Nothing has crossed R1 yet.'),
    ).toBeVisible();
  });

  it('only lists routers that have NAT on', () => {
    const { container } = show(emptyLanState(), fixtureA());
    expect(container).toBeEmptyDOMElement();
  });

  it('survives a broken state', () => {
    expect(() =>
      show({ now: Number.NaN } as unknown as LanState),
    ).not.toThrow();
  });

  it('has no axe violations', async () => {
    const { container } = show(crossed());
    expect(await axe(container)).toHaveNoViolations();
  });
});

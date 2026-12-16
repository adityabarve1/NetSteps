// Every number quoted in the lesson text, pinned to the maths in src/netcore
// (never typed a second time), read from the REAL lesson page.
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { hostsToPrefix, subnetInfo } from '@/netcore/cidr';
import { allocateVlsm, fixedLengthPlan } from '@/netcore/vlsm';
import { renderLessonPage } from '@/test/renderLessonPage';
import { PLAN_EXAMPLE, PLAN_PARENT } from './logic';

async function open() {
  const view = renderLessonPage('/learn/level-3/l3-vlsm');
  await screen.findByRole(
    'heading',
    { level: 1, name: 'VLSM' },
    { timeout: 5000 },
  );
  return view;
}
const body = () => document.body.textContent;

describe('lesson 3.3: numbers in the text', () => {
  it('the one-size problem: /25 blocks, 6 x 128 = 768, parent 256, two fit', async () => {
    await open();
    const fixed = fixedLengthPlan(PLAN_PARENT, PLAN_EXAMPLE);
    expect(fixed?.prefix).toBe(25);
    expect(fixed?.subnetsAvailable).toBe(2);
    expect(body()).toContain(
      'all six subnets become /25 blocks of 128 addresses',
    );
    expect(body()).toContain('Six blocks of 128 is 768 addresses');
    expect(body()).toContain('it holds only 2 of them');
    // A /25 holds 126 and a router link uses 2, so 124 sit unused; a /30 has 2 usable.
    expect(subnetInfo('192.168.10.0/25')?.usableHosts).toBe(126);
    expect(body()).toContain('so 124 of them sit unused');
    expect(subnetInfo('192.168.10.240/30')?.usableHosts).toBe(2);
  });

  it('the recipe edges: 62 is a /26, 63 is a /25, 126 is a /25, 127 is a /24', async () => {
    await open();
    expect([62, 63, 126, 127].map((h) => hostsToPrefix(h))).toEqual([
      26, 25, 25, 24,
    ]);
    expect(body()).toContain(
      'A subnet of 62 hosts needs 64 addresses, and that is exactly a /26.',
    );
    expect(body()).toContain('so the prefix becomes /25');
    expect(body()).toContain(
      '/25 holds the first, /24 is needed for the second',
    );
  });

  it('the worked plan: ranges, 47 not needed yet, free /29', async () => {
    await open();
    const plan = allocateVlsm(PLAN_PARENT, PLAN_EXAMPLE);
    if (!plan.ok) throw new Error('must fit');
    expect(plan.totalWasted).toBe(47);
    expect(body()).toContain('adds up to 47 usable addresses');
    expect(body()).toContain('192.168.10.248/29 free');
    expect(body()).toContain('192.168.10.1 to 192.168.10.126');
    expect(body()).toContain('192.168.10.240/30');
    // The largest-first gap: D at .0/28 ends at .15, A's /25 starts at .128.
    expect(body()).toContain('192.168.10.0/28');
    expect(body()).toContain('192.168.10.15');
    expect(body()).toContain('112 addresses');
    expect(128 - 16).toBe(112);
  });

  it('the /31 plan frees four more addresses; /30 and /31 facts', async () => {
    await open();
    const with31 = allocateVlsm(PLAN_PARENT, PLAN_EXAMPLE, {
      allowSlash31: true,
    });
    if (!with31.ok) throw new Error('must fit');
    expect(with31.freeBlocks).toEqual([
      '192.168.10.244/30',
      '192.168.10.248/29',
    ]);
    expect(
      with31.allocations
        .filter((a) => a.name.startsWith('P'))
        .map((a) => a.cidr),
    ).toEqual(['192.168.10.240/31', '192.168.10.242/31']);
    expect(body()).toContain('192.168.10.244/30 and 192.168.10.248/29');
    expect(body()).toContain('four more addresses stay free');
    expect(subnetInfo('192.168.10.240/31')?.totalAddresses).toBe(2);
  });

  it('growth: A at 130 hosts needs a /24 and the plan needs 376 addresses', async () => {
    await open();
    expect(hostsToPrefix(130)).toBe(24);
    const grown = PLAN_EXAMPLE.map((r) =>
      r.name === 'A' ? { ...r, hosts: 130 } : r,
    );
    const result = allocateVlsm(PLAN_PARENT, grown);
    expect(result.ok).toBe(false);
    expect(body()).toContain(
      'These requests need 376 addresses but the parent has 256.',
    );
    expect(body()).toContain('so it can take 26 more devices');
  });

  it('the plan joins back into 192.168.10.0/24', async () => {
    await open();
    expect(body()).toContain('they join into 192.168.10.0/24');
  });
});

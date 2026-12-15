// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aggregate, parseCidr } from '@/netcore/cidr';
import { allocateVlsm, fixedLengthPlan } from '@/netcore/vlsm';
import { PLAN_EXAMPLE, PLAN_PARENT, blockBar, planSteps } from './logic';

const full = allocateVlsm(PLAN_PARENT, PLAN_EXAMPLE);
if (!full.ok) throw new Error('the example plan must fit');

describe('PLAN_EXAMPLE', () => {
  it('is the six requests on 192.168.10.0/24', () => {
    expect(PLAN_PARENT).toBe('192.168.10.0/24');
    expect(PLAN_EXAMPLE.map((r) => `${r.name}:${String(r.hosts)}`)).toEqual([
      'A:100',
      'B:50',
      'C:25',
      'D:10',
      'P1:2',
      'P2:2',
    ]);
  });
});

describe('planSteps: the lesson example', () => {
  const steps = planSteps(PLAN_PARENT, PLAN_EXAMPLE);

  it('has six allocation steps and a summary', () => {
    expect(steps).toHaveLength(7);
    expect(steps.map((s) => s.allocations.length)).toEqual([
      1, 2, 3, 4, 5, 6, 6,
    ]);
    expect(steps.map((s) => s.focus)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'P1',
      'P2',
      null,
    ]);
  });

  it('step 1 places A at 192.168.10.0/25 and leaves 192.168.10.128/25 free', () => {
    expect(steps[0]?.allocations.map((a) => `${a.name} ${a.cidr}`)).toEqual([
      'A 192.168.10.0/25',
    ]);
    expect(steps[0]?.free).toEqual(['192.168.10.128/25']);
    expect(steps[0]?.caption).toBe(
      'Subnet A needs 100 hosts. 100 plus 2 is 102, and the next power of two is 128, so it gets a /25: 192.168.10.0/25, from 192.168.10.0 to 192.168.10.127.',
    );
  });

  it('every step is a prefix of the full plan and its free list agrees with allocateVlsm', () => {
    steps.forEach((s, i) => {
      const k = Math.min(i + 1, 6);
      expect(s.allocations).toEqual(full.allocations.slice(0, k));
      const partial = allocateVlsm(PLAN_PARENT, PLAN_EXAMPLE.slice(0, k));
      expect(partial.ok && partial.freeBlocks).toEqual(s.free);
    });
  });

  it('step 6 leaves only 192.168.10.248/29', () => {
    expect(steps[5]?.free).toEqual(['192.168.10.248/29']);
    expect(steps[5]?.caption).toContain('P2');
    expect(steps[5]?.caption).toContain('192.168.10.244/30');
  });

  it('the summary names the 47 wasted hosts and the 768 versus 256 comparison', () => {
    const fixed = fixedLengthPlan(PLAN_PARENT, PLAN_EXAMPLE);
    expect(fixed).toEqual({
      prefix: 25,
      subnetsAvailable: 2,
      subnetsNeeded: 6,
      fits: false,
    });
    const text = steps[6]?.caption ?? '';
    expect(full.totalWasted).toBe(47);
    expect(text).toContain('47');
    expect(text).toContain('768');
    expect(text).toContain('256');
    expect(text).toContain('192.168.10.248/29');
  });
});

describe('planSteps: order and ties', () => {
  it('places the largest block first whatever the request order', () => {
    const shuffled = ['P2', 'C', 'A', 'D', 'B', 'P1'].map(
      (n) => PLAN_EXAMPLE.find((r) => r.name === n) ?? { name: n, hosts: 1 },
    );
    const steps = planSteps(PLAN_PARENT, shuffled);
    expect(steps.map((s) => s.focus)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'P2',
      'P1',
      null,
    ]);
  });

  it('equal block sizes keep the order they were listed in (stable tie rule)', () => {
    const steps = planSteps('192.168.10.0/24', [
      { name: 'Second', hosts: 50 },
      { name: 'First', hosts: 60 },
      { name: 'Big', hosts: 100 },
    ]);
    // 50 and 60 both need a /26 (64 addresses): the one listed first wins.
    expect(steps.map((s) => s.focus)).toEqual(['Big', 'Second', 'First', null]);
    expect(steps[1]?.allocations[1]?.cidr).toBe('192.168.10.128/26');
    expect(steps[2]?.allocations[2]?.cidr).toBe('192.168.10.192/26');
  });

  it('a tie is about block size, not host count', () => {
    const steps = planSteps('192.168.10.0/24', [
      { name: 'x', hosts: 50 },
      { name: 'y', hosts: 62 },
    ]);
    expect(steps[0]?.focus).toBe('x');
  });
});

describe('planSteps: odd input never throws', () => {
  it('an impossible plan is one step with the 260 versus 256 explanation', () => {
    const steps = planSteps('192.168.10.0/24', [
      { name: 'big', hosts: 200 },
      { name: 'tiny', hosts: 1 },
    ]);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.allocations).toEqual([]);
    expect(steps[0]?.focus).toBeNull();
    expect(steps[0]?.caption).toContain('260');
    expect(steps[0]?.caption).toContain('Each need is rounded up to a block');
    expect(steps[0]?.caption).toContain('256');
  });

  it('a bad parent or bad requests give one friendly step', () => {
    for (const [parent, requests] of [
      ['nope', PLAN_EXAMPLE],
      ['192.168.10.0/33', PLAN_EXAMPLE],
      ['192.168.10.0/24', [{ name: '', hosts: 5 }]],
      ['192.168.10.0/24', [{ name: 'a', hosts: 0 }]],
      ['192.168.10.0/24', [{ name: 'a', hosts: 1.5 }]],
      ['192.168.10.0/24', [{ name: 'a', hosts: Number.NaN }]],
    ] as const) {
      const steps = planSteps(parent, requests);
      expect(steps, parent).toHaveLength(1);
      expect(steps[0]?.caption).not.toContain('rounded up to a block');
      expect(steps[0]?.caption.length).toBeGreaterThan(10);
      expect(steps[0]?.allocations).toEqual([]);
    }
  });

  it('no requests gives one step with the whole parent free', () => {
    const steps = planSteps('192.168.10.77/24', []);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.free).toEqual(['192.168.10.0/24']);
  });

  it('65 requests are refused, not looped over', () => {
    const many = Array.from({ length: 65 }, (_, i) => ({
      name: `n${String(i)}`,
      hosts: 1,
    }));
    expect(planSteps('10.0.0.0/8', many)).toHaveLength(1);
  });

  it('a /32 parent holds nothing and does not throw', () => {
    const steps = planSteps('192.168.10.1/32', [{ name: 'a', hosts: 1 }]);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.caption).toContain('4');
  });
});

describe('blockBar', () => {
  const bar = blockBar(full.allocations, PLAN_PARENT);

  it('A starts at 0 and takes half; fractions sum to 1', () => {
    expect(bar[0]).toEqual({
      cidr: '192.168.10.0/25',
      name: 'A',
      fractionStart: 0,
      fraction: 0.5,
    });
    expect(bar.reduce((s, b) => s + b.fraction, 0)).toBe(1);
  });

  it('blocks are contiguous and the free block has no name', () => {
    let at = 0;
    for (const b of bar) {
      expect(b.fractionStart).toBe(at);
      at += b.fraction;
    }
    expect(bar.map((b) => b.name)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'P1',
      'P2',
      null,
    ]);
    expect(bar[6]?.cidr).toBe('192.168.10.248/29');
    expect(bar[6]?.fraction).toBe(8 / 256);
  });

  it('free blocks agree with allocateVlsm at every step', () => {
    for (const s of planSteps(PLAN_PARENT, PLAN_EXAMPLE)) {
      const free = blockBar(s.allocations, PLAN_PARENT)
        .filter((b) => b.name === null)
        .map((b) => b.cidr);
      expect(free).toEqual(s.free);
    }
  });

  it('with no allocations the bar is the whole parent, free', () => {
    expect(blockBar([], '192.168.10.0/24')).toEqual([
      { cidr: '192.168.10.0/24', name: null, fractionStart: 0, fraction: 1 },
    ]);
  });

  it('a gap in the middle is filled with aligned free blocks', () => {
    const second = full.allocations[1];
    if (second === undefined) throw new Error('missing');
    const gapped = blockBar([second], PLAN_PARENT);
    expect(gapped.map((b) => b.cidr)).toEqual([
      '192.168.10.0/25',
      '192.168.10.128/26',
      '192.168.10.192/26',
    ]);
    expect(aggregate(gapped.map((b) => b.cidr))).toEqual([PLAN_PARENT]);
  });

  it('a bad parent gives an empty bar', () => {
    expect(blockBar(full.allocations, 'nope')).toEqual([]);
    expect(parseCidr('nope')).toBeNull();
  });

  it('a parent with host bits is masked first', () => {
    expect(blockBar([], '192.168.10.77/24')[0]?.cidr).toBe('192.168.10.0/24');
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { linkLocalFromMac } from '@/netcore/dhcp';
import {
  MAX_CLIENTS,
  TRY_START,
  tryLease,
  tryRows,
  type TryAction,
  type TryState,
} from './logic';

function play(...actions: TryAction[]): { state: TryState; summary: string } {
  let state = TRY_START;
  let summary = '';
  for (const a of actions) {
    const r = tryLease(state, a);
    state = r.state;
    summary = r.summary;
  }
  return { state, summary };
}
const ips = (s: TryState) => tryRows(s).map((r) => r.ip);
const add: TryAction = { kind: 'add' };
const wait = (minutes: number): TryAction => ({
  kind: 'wait',
  seconds: minutes * 60,
});

describe('tryLease: adding computers', () => {
  it('starts with no computers, a pool of 3, the server up and the clock at 0', () => {
    expect(tryRows(TRY_START)).toEqual([]);
    expect(TRY_START.poolSize).toBe(3);
    expect(TRY_START.serverUp).toBe(true);
    expect(TRY_START.lan.now).toBe(0);
  });

  it('three adds take the three pool addresses in order', () => {
    const { state, summary } = play(add, add, add);
    expect(ips(state)).toEqual([
      '192.168.1.100',
      '192.168.1.101',
      '192.168.1.102',
    ]);
    expect(summary).toContain('192.168.1.102');
    expect(tryRows(state).every((r) => r.source === 'dhcp')).toBe(true);
    expect(tryRows(state)[0]?.remaining).toBe(600);
  });

  it('the fourth computer gets the link-local address from its MAC and the summary says why it cannot reach the others', () => {
    const { state, summary } = play(add, add, add, add);
    const row = tryRows(state)[3];
    expect(row?.ip).toBe(linkLocalFromMac('00:00:5e:00:53:04'));
    expect(row?.ip).toBe('169.254.83.4');
    expect(row?.source).toBe('link-local');
    expect(summary).toMatch(/pool is full/i);
    expect(summary).toContain('169.254.83.4');
    expect(summary).toMatch(/cannot reach/i);
  });

  it('refuses a seventh computer with a friendly message and changes nothing', () => {
    let s = TRY_START;
    for (let i = 0; i < MAX_CLIENTS; i += 1) s = tryLease(s, add).state;
    const r = tryLease(s, add);
    expect(r.state).toBe(s);
    expect(r.summary).toMatch(/no room|at most/i);
  });
});

describe('tryLease: time and the server', () => {
  it('waiting 5 minutes with the server up renews every lease: a full 600 seconds again', () => {
    const { state, summary } = play(add, add, wait(5));
    expect(tryRows(state).map((r) => r.remaining)).toEqual([600, 600]);
    expect(summary).toMatch(/renew/i);
    expect(state.lan.now).toBe(300);
  });

  it('waiting 4 minutes does not renew yet: 360 seconds are left', () => {
    const { state } = play(add, wait(4));
    expect(tryRows(state)[0]?.remaining).toBe(360);
  });

  it('with the server unplugged a lease is not renewed and ends after 10 minutes', () => {
    const half = play(add, { kind: 'unplug' }, wait(5));
    expect(tryRows(half.state)[0]?.ip).toBe('192.168.1.100');
    expect(tryRows(half.state)[0]?.remaining).toBe(300);
    expect(half.summary).toMatch(/could not reach/i);
    const done = play(add, { kind: 'unplug' }, wait(10));
    const row = tryRows(done.state)[0];
    expect(row?.source).toBe('link-local');
    expect(row?.ip).toBe('169.254.83.1');
    expect(done.summary).toMatch(/lease ended|ended/i);
  });

  it('plugging the server back lets a computer that fell back ask again and get an address', () => {
    const { state, summary } = play(
      add,
      { kind: 'unplug' },
      wait(10),
      { kind: 'plug' },
      { kind: 'ask', host: 1 },
    );
    expect(tryRows(state)[0]?.ip).toBe('192.168.1.100');
    expect(summary).toContain('192.168.1.100');
  });

  it('asking while the server is unplugged gives a link-local address', () => {
    const { state } = play({ kind: 'unplug' }, add);
    expect(tryRows(state)[0]?.source).toBe('link-local');
  });

  it('release gives the address back: no address, and the pool can serve a new computer', () => {
    const { state, summary } = play(add, add, add, {
      kind: 'release',
      host: 1,
    });
    expect(tryRows(state)[0]?.source).toBe('none');
    expect(tryRows(state)[0]?.ip).toBeNull();
    expect(summary).toMatch(/gave|given back|released/i);
    const next = tryLease(state, add);
    expect(tryRows(next.state)[3]?.ip).toBe('192.168.1.100');
  });

  it('release or ask for a computer that does not exist, or twice, is a friendly message', () => {
    expect(tryLease(TRY_START, { kind: 'release', host: 1 }).summary).toMatch(
      /no computer/i,
    );
    expect(tryLease(TRY_START, { kind: 'ask', host: 2 }).summary).toMatch(
      /no computer/i,
    );
    const once = play(add, { kind: 'release', host: 1 });
    expect(tryLease(once.state, { kind: 'release', host: 1 }).summary).toMatch(
      /no address to give back/i,
    );
  });
});

describe('tryLease: hostile input', () => {
  it.each([-1, 1.5, NaN, Infinity, 1e12])(
    'a wait of %s seconds throws a RangeError',
    (seconds) => {
      expect(() => tryLease(TRY_START, { kind: 'wait', seconds })).toThrow(
        RangeError,
      );
    },
  );

  it('a wait of exactly one day is allowed, one second more is not', () => {
    expect(() =>
      tryLease(TRY_START, { kind: 'wait', seconds: 86400 }),
    ).not.toThrow();
    expect(() => tryLease(TRY_START, { kind: 'wait', seconds: 86401 })).toThrow(
      RangeError,
    );
  });

  it('an unknown action kind throws a RangeError', () => {
    expect(() =>
      tryLease(TRY_START, { kind: 'explode' } as unknown as TryAction),
    ).toThrow(RangeError);
  });

  it('host numbers that are not whole numbers are a friendly message, not a crash', () => {
    for (const host of [0, -3, 2.5, NaN]) {
      expect(() => tryLease(TRY_START, { kind: 'ask', host })).not.toThrow();
      expect(tryLease(TRY_START, { kind: 'ask', host }).summary).toMatch(
        /no computer/i,
      );
    }
  });
});

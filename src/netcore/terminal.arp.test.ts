import { describe, expect, it } from 'vitest';
import { advanceClock, emptyLanState } from './lan';
import type { LanState } from './lan';
import { lanFixture } from './lan.fixtures';
import { runCommand } from './terminal';
import type { TerminalOs } from './terminal';

const NO_ENTRIES = ['No ARP Entries Found.'];

function run(input: string, os: TerminalOs, lan?: LanState, host = 'pc1') {
  return runCommand(lanFixture(), host, input, os, lan);
}

/** pc1 holds an entry for pc2 (.20) learned at `learnedAt`; the clock reads `now`. */
function stateWith(now: number, learnedAt: number): LanState {
  return {
    now,
    macTables: {},
    arpCaches: {
      pc1: [{ ip: '192.168.1.20', mac: '00:00:5e:00:53:02', learnedAt }],
    },
    natTables: {},
    dhcpClients: {},
    dhcpBindings: {},
    dhcpFallback: {},
  };
}

describe('windows arp -a', () => {
  it('shows no entries before anything was learned', () => {
    expect(run('arp -a', 'windows').lines).toEqual(NO_ENTRIES);
    expect(run('arp -a', 'windows', emptyLanState()).lines).toEqual(NO_ENTRIES);
  });

  it('lists the peer after a ping, in the exact Windows layout', () => {
    const pinged = run('ping 192.168.1.20', 'windows');
    expect(run('arp -a', 'windows', pinged.lan).lines).toEqual([
      'Interface: 192.168.1.10 --- 0x4',
      '  Internet Address      Physical Address      Type',
      '  192.168.1.20          00-00-5e-00-53-02     dynamic',
    ]);
  });

  it('sorts entries by IP and pads columns to 22 characters', () => {
    const first = run('ping 192.168.1.30', 'windows');
    const both = run('ping 192.168.1.20', 'windows', first.lan);
    const lines = run('arp -a', 'windows', both.lan).lines;
    expect(lines.slice(2)).toEqual([
      '  192.168.1.20          00-00-5e-00-53-02     dynamic',
      '  192.168.1.30          00-00-5e-00-53-03     dynamic',
    ]);
    expect(lines[2]?.indexOf('00-00')).toBe(24);
    expect(lines[2]?.indexOf('dynamic')).toBe(46);
  });

  it('shows the cache of the host it runs on, not of its peer', () => {
    const pinged = run('ping 192.168.1.20', 'windows');
    const peer = run('arp -a', 'windows', pinged.lan, 'pc2').lines;
    expect(peer[0]).toBe('Interface: 192.168.1.20 --- 0x4');
    expect(peer[2]).toContain('192.168.1.10 ');
    expect(run('arp -a', 'windows', pinged.lan, 'pc3').lines).toEqual(
      NO_ENTRIES,
    );
  });

  it('drops the entry once it expires (60 s) and not before', () => {
    const pinged = run('ping 192.168.1.20', 'windows').lan;
    if (pinged === undefined) throw new Error('ping must return lan');
    expect(pinged.now).toBe(4);
    expect(
      run('arp -a', 'windows', advanceClock(pinged, 55)).lines,
    ).toHaveLength(3);
    expect(run('arp -a', 'windows', advanceClock(pinged, 56)).lines).toEqual(
      NO_ENTRIES,
    );
    expect(run('arp -a', 'windows', advanceClock(pinged, 60)).lines).toEqual(
      NO_ENTRIES,
    );
  });

  it('says no entries for a host with no IP address', () => {
    const net = lanFixture();
    const host = net.devices.find((d) => d.id === 'pc1');
    if (host) delete host.ip;
    expect(
      runCommand(net, 'pc1', 'arp -a', 'windows', stateWith(0, 0)).lines,
    ).toEqual(NO_ENTRIES);
  });
});

describe('unix arp -a and ip neigh', () => {
  it('prints nothing for an empty cache', () => {
    expect(run('arp -a', 'unix').lines).toEqual([]);
    expect(run('ip neigh', 'unix').lines).toEqual([]);
  });

  it('prints one net-tools line per entry after a ping', () => {
    const pinged = run('ping 192.168.1.20', 'unix');
    expect(run('arp -a', 'unix', pinged.lan).lines).toEqual([
      '? (192.168.1.20) at 00:00:5e:00:53:02 [ether] on eth0',
    ]);
  });

  it('shows REACHABLE below 30 s and STALE from 30 s until it expires', () => {
    const line = (state: string) =>
      `192.168.1.20 dev eth0 lladdr 00:00:5e:00:53:02 ${state}`;
    expect(run('ip neigh', 'unix', stateWith(0, 0)).lines).toEqual([
      line('REACHABLE'),
    ]);
    expect(run('ip neigh', 'unix', stateWith(29, 0)).lines).toEqual([
      line('REACHABLE'),
    ]);
    expect(run('ip neigh', 'unix', stateWith(30, 0)).lines).toEqual([
      line('STALE'),
    ]);
    expect(run('ip neigh', 'unix', stateWith(59, 0)).lines).toEqual([
      line('STALE'),
    ]);
    expect(run('ip neigh', 'unix', stateWith(60, 0)).lines).toEqual([]);
    expect(run('arp -a', 'unix', stateWith(60, 0)).lines).toEqual([]);
  });

  it('accepts ip neigh show', () => {
    expect(run('ip neigh show', 'unix', stateWith(0, 0)).lines).toEqual(
      run('ip neigh', 'unix', stateWith(0, 0)).lines,
    );
  });

  it('disappears after advanceClock(lan, 60)', () => {
    const pinged = run('ping 192.168.1.20', 'unix').lan;
    if (pinged === undefined) throw new Error('ping must return lan');
    expect(run('ip neigh', 'unix', pinged).lines).toHaveLength(1);
    expect(run('ip neigh', 'unix', advanceClock(pinged, 60)).lines).toEqual([]);
  });

  it('ignores a malformed cache without throwing', () => {
    const bad = {
      now: 0,
      macTables: {},
      arpCaches: { pc1: [{ ip: '1.2.3.4', mac: 'nope', learnedAt: 0 }, 7] },
    } as unknown as LanState;
    expect(() => run('arp -a', 'unix', bad)).not.toThrow();
  });
});

describe('arp and ip option matching', () => {
  it.each(['windows', 'unix'] as const)(
    'matches the command name case-insensitively and trims padding (%s)',
    (os) => {
      const lan = stateWith(0, 0);
      const expected = run('arp -a', os, lan).lines;
      expect(expected.length).toBeGreaterThan(0);
      expect(run('ARP -a', os, lan).lines).toEqual(expected);
      expect(run('   arp    -a  ', os, lan).lines).toEqual(expected);
    },
  );

  it.each(['windows', 'unix'] as const)(
    'rejects other arp forms (%s)',
    (os) => {
      for (const input of ['arp', 'arp -n', 'arp -a x', 'arp -a -a']) {
        expect(run(input, os).lines).toEqual([
          'This practice terminal supports "arp -a".',
        ]);
      }
    },
  );

  it('Windows accepts arp -A in any case (C1); Unix keeps it exact', () => {
    const lan = stateWith(0, 0);
    expect(run('arp -A', 'windows', lan).lines).toEqual(
      run('arp -a', 'windows', lan).lines,
    );
    expect(run('arp -A', 'unix', lan).lines).toEqual([
      'This practice terminal supports "arp -a".',
    ]);
  });

  it('matches ip options exactly', () => {
    expect(run('IP neigh', 'unix', stateWith(0, 0)).lines).toHaveLength(1);
    expect(run('ip NEIGH', 'unix', stateWith(0, 0)).lines).toEqual([
      'Object "NEIGH" is unknown, try "ip help".',
    ]);
    // Phase 3 (Task 11): ip addr and ip route exist now; another object stays unknown.
    expect(run('ip rule', 'unix').lines).toEqual([
      'Object "rule" is unknown, try "ip help".',
    ]);
    expect(run('ip', 'unix').lines).toEqual([
      'Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }',
    ]);
    expect(run('ip neigh flush', 'unix').lines).toEqual([
      'Command "flush" is unknown, try "ip neigh help".',
    ]);
  });

  it('keeps getmac, ip and the other OS commands "not found" where they do not exist', () => {
    expect(run('ip neigh', 'windows').lines).toEqual([
      "'ip' is not recognized as an internal or external command, operable program or batch file.",
    ]);
    expect(run('getmac', 'unix').lines).toEqual(['getmac: command not found']);
  });
});

describe('the lan result', () => {
  it('is returned after ping and absent after arp -a', () => {
    const pinged = run('ping 192.168.1.20', 'windows');
    expect(pinged.lan?.now).toBe(4);
    expect(run('arp -a', 'windows', pinged.lan)).not.toHaveProperty('lan');
    expect(run('ip neigh', 'unix', pinged.lan)).not.toHaveProperty('lan');
    expect(run('help', 'windows')).not.toHaveProperty('lan');
  });

  it('is not mutated by arp -a', () => {
    const lan = stateWith(5, 0);
    const copy = structuredClone(lan);
    run('arp -a', 'windows', lan);
    expect(lan).toEqual(copy);
  });
});

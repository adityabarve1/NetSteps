// The try-it of lesson 3.7: computers join a network with a small DHCP pool,
// time passes and the server can be unplugged. Pure TypeScript: no React. It
// never re-implements a DHCP rule: every lease, renewal, expiry and fallback
// comes from `dhcpAcquire`, `dhcpRenew`, `dhcpRelease` and `advanceLan`.
import { leaseRemaining } from '@/netcore/dhcp';
import {
  advanceLan,
  dhcpAcquire,
  dhcpRelease,
  dhcpRenew,
} from '@/netcore/dhcpEngine';
import { hostConfig } from '@/netcore/hostConfig';
import { emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import { getOwn } from '@/netcore/lanFrames';
import { LEASE_SECONDS, MAX_CLIENTS, leaseNetwork } from './labNet';

export { MAX_CLIENTS } from './labNet';

/** The pool of the try-it holds three addresses, so the fourth computer finds it full. */
export const TRY_POOL_SIZE = 3;
/** The longest wait one press may ask for: one day. */
const MAX_WAIT_SECONDS = 86400;

export type TryState = {
  lan: LanState;
  /** How many computers have been added (PC1 to PCn). */
  clients: number;
  serverUp: boolean;
  poolSize: number;
};

export type TryAction =
  | { kind: 'add' }
  | { kind: 'ask'; host: number }
  | { kind: 'release'; host: number }
  | { kind: 'wait'; seconds: number }
  | { kind: 'unplug' }
  | { kind: 'plug' };

export type TryRow = {
  name: string;
  /** The address the computer uses now, or null when it has none. */
  ip: string | null;
  source: 'dhcp' | 'link-local' | 'none';
  /** Seconds left on the lease, or null when it holds no lease. */
  remaining: number | null;
};

export const TRY_START: TryState = {
  lan: emptyLanState(),
  clients: 0,
  serverUp: true,
  poolSize: TRY_POOL_SIZE,
};

const netOf = (s: TryState) =>
  leaseNetwork({
    clients: s.clients,
    poolSize: s.poolSize,
    serverUp: s.serverUp,
  });

/** One row for each computer: what it uses now and how long its lease has left. */
export function tryRows(state: TryState): TryRow[] {
  const net = netOf(state);
  return net.devices
    .filter((d) => d.kind === 'pc')
    .map((d) => {
      const cfg = hostConfig(net, state.lan, d);
      const lease = getOwn(state.lan.dhcpClients, d.id);
      const live =
        lease !== undefined && leaseRemaining(lease, state.lan.now) > 0;
      return {
        name: d.name,
        ip: cfg?.ip ?? null,
        source:
          cfg === null ? 'none' : cfg.source === 'static' ? 'none' : cfg.source,
        remaining: live ? leaseRemaining(lease, state.lan.now) : null,
      };
    });
}

const plural = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;

function hostName(state: TryState, host: unknown): string | null {
  return typeof host === 'number' &&
    Number.isInteger(host) &&
    host >= 1 &&
    host <= state.clients
    ? `PC${String(host)}`
    : null;
}

function minutesText(seconds: number): string {
  if (seconds % 60 === 0) {
    return plural(seconds / 60, 'minute', 'minutes');
  }
  return plural(seconds, 'second', 'seconds');
}

function addComputer(state: TryState): { state: TryState; summary: string } {
  if (state.clients >= MAX_CLIENTS) {
    return {
      state,
      summary: `There is no room for another computer: this try-it holds at most ${String(MAX_CLIENTS)}.`,
    };
  }
  const clients = state.clients + 1;
  const next = { ...state, clients };
  const r = dhcpAcquire(netOf(next), state.lan, `pc${String(clients)}`);
  const after = { ...next, lan: r.state };
  const name = `PC${String(clients)}`;
  const row = tryRows(after)[clients - 1];
  const ip = row?.ip ?? 'no address';
  if (r.outcome === 'bound') {
    const left = state.poolSize - Object.keys(r.state.dhcpClients).length;
    return {
      state: after,
      summary: `${name} sent a DISCOVER and R1 answered. ${name} now holds ${ip} for ${String(LEASE_SECONDS)} seconds. The pool has ${plural(Math.max(0, left), 'address', 'addresses')} left.`,
    };
  }
  const why =
    r.outcome === 'no-offer'
      ? `The pool is full: R1 heard the DISCOVER but had no address left to offer.`
      : 'Nobody answered the DISCOVER: R1 cannot be reached.';
  return {
    state: after,
    summary: `${why} ${name} gave itself the link-local address ${ip} (169.254.0.0/16). Only computers on the same link use such addresses, so ${name} cannot reach the other computers, which are on 192.168.1.0/24, and it has no gateway.`,
  };
}

function askAgain(
  state: TryState,
  host: number,
): { state: TryState; summary: string } {
  const name = hostName(state, host);
  if (name === null) {
    return {
      state,
      summary: 'There is no computer with that number yet. Add one first.',
    };
  }
  const net = netOf(state);
  const id = `pc${String(host)}`;
  const had = getOwn(state.lan.dhcpClients, id) !== undefined;
  const r = had
    ? dhcpRenew(net, state.lan, id)
    : dhcpAcquire(net, state.lan, id);
  const after = { ...state, lan: r.state };
  const row = tryRows(after)[host - 1];
  const ip = row?.ip ?? 'no address';
  if (row?.source === 'dhcp') {
    return {
      state: after,
      summary: `${name} asked R1 ${had ? 'to renew' : 'for an address'} and holds ${ip} for another ${String(LEASE_SECONDS)} seconds.`,
    };
  }
  return {
    state: after,
    summary: `${name} asked and got no usable answer. It uses ${ip}, a link-local address.`,
  };
}

function release(
  state: TryState,
  host: number,
): { state: TryState; summary: string } {
  const name = hostName(state, host);
  if (name === null) {
    return {
      state,
      summary: 'There is no computer with that number yet. Add one first.',
    };
  }
  const id = `pc${String(host)}`;
  const r = dhcpRelease(netOf(state), state.lan, id);
  if (r.outcome !== 'released') {
    return { state, summary: `${name} has no address to give back.` };
  }
  return {
    state: { ...state, lan: r.state },
    summary: `${name} gave its address back. It has no address now, and R1 can offer that address to another computer.`,
  };
}

function wait(
  state: TryState,
  seconds: number,
): { state: TryState; summary: string } {
  if (
    typeof seconds !== 'number' ||
    !Number.isInteger(seconds) ||
    seconds < 0 ||
    seconds > MAX_WAIT_SECONDS
  ) {
    throw new RangeError(
      `wait needs a whole number of seconds from 0 to ${String(MAX_WAIT_SECONDS)}`,
    );
  }
  const before = tryRows(state);
  const lan = advanceLan(netOf(state), state.lan, seconds);
  const after = { ...state, lan };
  const rows = tryRows(after);
  const renewed: string[] = [];
  const ended: string[] = [];
  const missed: string[] = [];
  rows.forEach((row, i) => {
    const was = before[i];
    if (was?.source === 'dhcp' && row.source !== 'dhcp') ended.push(row.name);
    else if (was?.source === 'dhcp' && row.source === 'dhcp') {
      const oldLeft = was.remaining ?? 0;
      const newLeft = row.remaining ?? 0;
      if (newLeft > oldLeft - seconds) renewed.push(row.name);
      else if (seconds > 0 && !state.serverUp && newLeft <= LEASE_SECONDS / 2) {
        missed.push(row.name);
      }
    }
  });
  const parts = [`${minutesText(seconds)} passed.`];
  if (renewed.length > 0) {
    parts.push(
      `${renewed.join(', ')} renewed at the halfway point (T1) and got a fresh ${String(LEASE_SECONDS)} seconds.`,
    );
  }
  if (missed.length > 0) {
    parts.push(
      `${missed.join(', ')} asked R1 to renew but could not reach it, so the lease keeps running down.`,
    );
  }
  if (ended.length > 0) {
    parts.push(
      `The lease of ${ended.join(', ')} ended. Without a server to renew it, the computer stopped using the address and fell back to a link-local one.`,
    );
  }
  if (parts.length === 1) parts.push('No lease changed.');
  return { state: after, summary: parts.join(' ') };
}

/**
 * One action of the try-it. `add` puts a new computer on the network and lets
 * it ask for an address; `ask` renews or requests for an existing computer
 * (the simulator's `ipconfig /renew`); `release` gives an address back; `wait`
 * moves the clock; `unplug` and `plug` remove and restore R1's cable.
 * @throws RangeError for a wait that is not a whole number of seconds from 0
 * to 86400, or an action kind this function does not know.
 */
export function tryLease(
  state: TryState,
  action: TryAction,
): { state: TryState; summary: string } {
  switch (action.kind) {
    case 'add':
      return addComputer(state);
    case 'ask':
      return askAgain(state, action.host);
    case 'release':
      return release(state, action.host);
    case 'wait':
      return wait(state, action.seconds);
    case 'unplug':
      return {
        state: { ...state, serverUp: false },
        summary:
          'R1 is unplugged from Switch1. Leases that computers already hold keep working until they run out, but nobody can answer a new request or a renewal.',
      };
    case 'plug':
      return {
        state: { ...state, serverUp: true },
        summary:
          'R1 is plugged in again. A computer that already fell back to a link-local address does not ask again by itself in this simulation: press Ask again.',
      };
    default:
      throw new RangeError('unknown try-it action');
  }
}

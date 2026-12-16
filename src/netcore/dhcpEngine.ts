// DHCP in the LAN engine: leases, renewal and expiry over time. Pure
// TypeScript: no React, no clock, no randomness, no I/O. The exchanges
// themselves (DISCOVER to ACK, RELEASE, renewal) are in dhcpExchange.ts and
// are re-exported here.

import { leaseTimes } from '@/netcore/dhcp';
import type { Lease } from '@/netcore/dhcp';
import { dhcpRenew, leaseIn } from '@/netcore/dhcpExchange';
import { endLease } from '@/netcore/dhcpMessages';
import { advanceClock } from '@/netcore/lan';
import { usableState } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import type { Network } from '@/netcore/network';

export { dhcpAcquire, dhcpRelease, dhcpRenew } from '@/netcore/dhcpExchange';
export type {
  AcquireResult,
  ReleaseResult,
  RenewResult,
} from '@/netcore/dhcpExchange';

/**
 * Most renewals one `advanceLan` call makes. A very long jump over a very short
 * lease would otherwise renew millions of times; after this many, leases are
 * left to run out.
 */
const MAX_RENEWALS = 1000;

function endOf(l: Lease): number {
  return l.acquiredAt + l.leaseSeconds;
}

/** The second a lease is first renewed: T1, rounded up to a whole second. */
function renewAt(l: Lease): number {
  return Math.ceil(l.acquiredAt + leaseTimes(l).t1);
}

/** A lease that can be timed: whole seconds (leaseIn checks) that add up safely, and a length above 0. */
function timed(l: Lease): boolean {
  return Number.isSafeInteger(endOf(l)) && l.leaseSeconds > 0;
}

function leasesOf(state: LanState): [string, Lease][] {
  const out: [string, Lease][] = [];
  for (const id of Object.keys(state.dhcpClients)) {
    const l = leaseIn(state, id);
    if (l !== null) out.push([id, l]);
  }
  return out;
}

/** A binding's last second plus one, or NaN when it is not a usable record. */
function bindingEnd(b: unknown): number {
  if (typeof b !== 'object' || b === null) return NaN;
  const { acquiredAt, leaseSeconds } = b as Record<string, unknown>;
  const whole = (v: unknown): v is number =>
    typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
  const end =
    whole(acquiredAt) && whole(leaseSeconds) ? acquiredAt + leaseSeconds : NaN;
  return Number.isSafeInteger(end) ? end : NaN;
}

/** Leases that cannot be timed are ended at once, so no loop can wait on them. */
function dropUntimed(state: LanState): LanState {
  let next = state;
  for (const id of Object.keys(state.dhcpClients)) {
    const l = leaseIn(state, id);
    if (l === null || !timed(l)) next = endLease(next, id);
  }
  return next;
}

/**
 * Move the clock on by whole `seconds`, one event at a time: a client whose
 * lease is half over (T1) asks its server to renew it (one attempt per lease;
 * a server that cannot be reached leaves the lease alone; a NAK restarts DISCOVER at once, ending with a new lease or a link-local address); a lease that runs
 * out is removed and the client falls back to a link-local address; a server
 * forgets a binding whose lease ended. Between events it ages MAC tables, ARP
 * caches and NAT entries exactly like `advanceClock`. Deterministic, and one
 * jump equals the same time in smaller jumps. Renewing at T2 (rebinding by
 * broadcast) is not simulated.
 * @throws RangeError unless `seconds` is a whole number of 0 or more.
 */
export function advanceLan(
  net: Network,
  rawState: LanState,
  seconds: number,
): LanState {
  const target = advanceClock(rawState, seconds).now;
  let state = dropUntimed(usableState(rawState));
  const tried = new Set<string>();
  let renewals = 0;

  for (;;) {
    const canRenew = renewals < MAX_RENEWALS;
    const times: number[] = [];
    for (const [id, l] of leasesOf(state)) {
      times.push(endOf(l));
      if (canRenew && !tried.has(`${id}@${String(l.acquiredAt)}`)) {
        times.push(renewAt(l));
      }
    }
    for (const list of Object.values(state.dhcpBindings)) {
      for (const b of list) times.push(bindingEnd(b));
    }
    const next = Math.min(...times.filter((t) => t <= target));
    if (!Number.isFinite(next)) break;

    state = advanceClock(state, Math.max(next, state.now) - state.now);
    for (const [id, l] of leasesOf(state)) {
      const key = `${id}@${String(l.acquiredAt)}`;
      if (!canRenew || tried.has(key) || renewAt(l) > state.now) continue;
      tried.add(key);
      const r = dhcpRenew(net, state, id);
      state = r.state;
      if (r.outcome === 'renewed') renewals += 1;
    }
    state = endLeases(state);
  }
  return advanceClock(state, target - state.now);
}

/** Remove leases and bindings whose time is up at `state.now`. */
function endLeases(state: LanState): LanState {
  let next = state;
  for (const [id, l] of leasesOf(state)) {
    if (endOf(l) <= state.now) next = endLease(next, id);
  }
  const dhcpBindings = Object.fromEntries(
    Object.entries(next.dhcpBindings).map(([id, list]) => [
      id,
      list.filter((b) => bindingEnd(b) > state.now),
    ]),
  );
  return { ...next, dhcpBindings };
}

// DHCP over the frame engine: the DORA exchange (DISCOVER, OFFER, REQUEST,
// ACK), RELEASE and the unicast renewal. Pure TypeScript: no React, no clock,
// no randomness, no I/O. It only reads the in-memory `Network` and returns a
// new `LanState`; it never touches a real network.
//
// Every message is a real frame sent through `deliver`, so switches learn and
// flood as they do for any frame. DHCP never crosses a router: a DISCOVER is a
// layer 2 broadcast and routers do not forward it (relay agents are out of
// scope). `dhcpEngine.ts` adds the clock (`advanceLan`).

import { ackOrNak, chooseOffer } from '@/netcore/dhcp';
import type { Lease } from '@/netcore/dhcp';
import {
  ANY,
  LIMITED_BROADCAST,
  bindingsOf,
  frameOf,
  giveUp,
  leaseFrom,
  serverFields,
  setBindings,
  setFallback,
  setLease,
} from '@/netcore/dhcpMessages';
import { rulesOf, serverInfo } from '@/netcore/dhcpServers';
import type { ServerInfo } from '@/netcore/dhcpServers';
import {
  getOwn,
  indexDevices,
  liveCables,
  safeNetwork,
  usableState,
  validMac,
} from '@/netcore/lanFrames';
import type { FrameTrace, LanState } from '@/netcore/lanFrames';
import { send } from '@/netcore/lanResolve';
import type { Run } from '@/netcore/lanResolve';
import { BROADCAST_MAC } from '@/netcore/mac';
import type { Device, Network } from '@/netcore/network';

export type DhcpResult = {
  state: LanState;
  traces: FrameTrace[];
};

export type AcquireResult = DhcpResult & {
  outcome: 'bound' | 'no-server' | 'no-offer' | 'not-a-client';
  lease?: Lease;
};

export type RenewResult = DhcpResult & {
  outcome: 'renewed' | 'no-lease' | 'no-server' | 'nak' | 'not-a-client';
  lease?: Lease;
};

export type ReleaseResult = DhcpResult & {
  outcome: 'released' | 'no-lease' | 'not-a-client';
};

function makeRun(rawNet: Network, rawState: LanState): Run {
  const net = safeNetwork(rawNet);
  return {
    net,
    byId: indexDevices(net),
    state: usableState(rawState),
    traces: [],
  };
}

/** The pc or server `id` when it is set to obtain its address automatically. */
function clientOf(run: Run, id: string): Device | undefined {
  const d = typeof (id as unknown) === 'string' ? run.byId.get(id) : undefined;
  const host = d?.kind === 'pc' || d?.kind === 'server';
  return d !== undefined && host && d.dhcp === true ? d : undefined;
}

type Verdict =
  { kind: 'bound'; lease: Lease } | { kind: 'nak' } | { kind: 'lost' };

/**
 * The server `info` decides on a request for `ip` and answers with a unicast
 * ACK or NAK. A server that acks records the binding even if the ACK is lost.
 */
function answerRequest(
  run: Run,
  info: ServerInfo,
  client: Device,
  mac: string,
  ip: string,
): Verdict {
  const now = run.state.now;
  const verdict = ackOrNak(
    rulesOf(run, info),
    bindingsOf(run, info.id),
    mac,
    ip,
    now,
  );
  const msg = verdict.kind === 'ack' ? 'ack' : 'nak';
  if (verdict.kind === 'ack') setBindings(run, info.id, verdict.bindings);
  const reply = frameOf(
    run,
    mac,
    info.mac,
    client.id,
    mac,
    serverFields(info, msg, verdict.kind === 'ack' ? verdict.ip : undefined),
  );
  const heard = send(run, info.id, reply, info.port).trace.deliveredTo;
  if (!heard.includes(client.id)) return { kind: 'lost' };
  return verdict.kind === 'ack'
    ? { kind: 'bound', lease: leaseFrom(info, verdict.ip, now) }
    : { kind: 'nak' };
}

/**
 * The client `clientId` (a pc or server with `dhcp: true`) asks for an
 * address: DISCOVER (broadcast), an OFFER from each server that has an
 * address to give (first one to arrive wins), REQUEST (broadcast, naming the
 * server and the address so the others learn the choice), ACK. Outcomes:
 * `bound` (lease and binding stored), `no-offer` (a server heard the DISCOVER
 * but had no address), `no-server` (nobody could answer: no cable, no valid
 * MAC, no server on this segment, or the exchange broke off) and
 * `not-a-client`. A client that does not end `bound` loses any lease it held
 * and uses a link-local address (`hostConfig`). The clock does not move.
 */
export function dhcpAcquire(
  rawNet: Network,
  rawState: LanState,
  clientId: string,
): AcquireResult {
  const run = makeRun(rawNet, rawState);
  const out = (
    outcome: AcquireResult['outcome'],
    lease?: Lease,
  ): AcquireResult =>
    lease === undefined
      ? { state: run.state, outcome, traces: run.traces }
      : { state: run.state, outcome, traces: run.traces, lease };
  const client = clientOf(run, clientId);
  if (client === undefined) return out('not-a-client');
  const mac = validMac(client);
  if (mac === null) return out('no-server');
  const fail = (outcome: 'no-server' | 'no-offer'): AcquireResult => {
    giveUp(run, client.id);
    return out(outcome);
  };
  if (liveCables(run.net, run.byId, client.id).length === 0) {
    return fail('no-server');
  }

  const asking = { srcIp: ANY, dstIp: LIMITED_BROADCAST };
  const discover = send(
    run,
    client.id,
    frameOf(run, BROADCAST_MAC, mac, client.id, mac, {
      msg: 'discover',
      ...asking,
    }),
  );
  const servers = discover.trace.deliveredTo.flatMap((id) => {
    const info = serverInfo(run, id);
    const hears =
      info !== null &&
      (info.port === undefined || info.port === discover.arrivedOn.get(id));
    return hears ? [info] : [];
  });
  if (servers.length === 0) return fail('no-server');

  let chosen: { info: ServerInfo; ip: string } | null = null;
  let offered = false;
  for (const info of servers) {
    const offer = chooseOffer(
      rulesOf(run, info),
      bindingsOf(run, info.id),
      mac,
      undefined,
      run.state.now,
    );
    if (offer === null) continue;
    offered = true;
    const frame = frameOf(
      run,
      mac,
      info.mac,
      client.id,
      mac,
      serverFields(info, 'offer', offer.ip),
    );
    const heard = send(run, info.id, frame, info.port).trace.deliveredTo;
    if (chosen === null && heard.includes(client.id))
      chosen = { info, ip: offer.ip };
  }
  if (chosen === null) return fail(offered ? 'no-server' : 'no-offer');

  const { info, ip } = chosen;
  const request = send(
    run,
    client.id,
    frameOf(run, BROADCAST_MAC, mac, client.id, mac, {
      msg: 'request',
      ...asking,
      serverId: info.ip,
      requestedIp: ip,
    }),
  );
  if (!request.trace.deliveredTo.includes(info.id)) return fail('no-server');
  const verdict = answerRequest(run, info, client, mac, ip);
  if (verdict.kind === 'bound') {
    setLease(run, client.id, verdict.lease);
    setFallback(run, client.id, false);
    return out('bound', verdict.lease);
  }
  return fail(verdict.kind === 'nak' ? 'no-offer' : 'no-server');
}

const wholeSeconds = (v: unknown): boolean =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

/**
 * The lease of `id` when it is a record with the fields the engine needs (the
 * times whole, safe and not negative), else null: anything else is junk.
 */
export function leaseIn(state: LanState, id: string): Lease | null {
  const raw: unknown = getOwn(state.dhcpClients, id);
  if (typeof raw !== 'object' || raw === null) return null;
  const l = raw as Partial<Record<keyof Lease, unknown>>;
  const ok =
    typeof l.ip === 'string' &&
    typeof l.serverId === 'string' &&
    wholeSeconds(l.acquiredAt) &&
    wholeSeconds(l.leaseSeconds);
  return ok ? (raw as Lease) : null;
}

function leaseOf(run: Run, id: string): Lease | null {
  return leaseIn(run.state, id);
}

/**
 * Renew the lease of `clientId`: a unicast REQUEST to the server that gave it
 * and, on ACK, the same address with `acquiredAt` set to now (new timers).
 * `no-server` (the server cannot be reached, or is not a server any more)
 * keeps the lease until it expires. `nak` (the server refuses the address)
 * ends the lease and the client starts over with a DISCOVER at once (RFC 2131
 * section 3.3): `lease` is its new lease, or absent when that fails too and
 * the client falls back to a link-local address. The clock does not move.
 */
export function dhcpRenew(
  rawNet: Network,
  rawState: LanState,
  clientId: string,
): RenewResult {
  const run = makeRun(rawNet, rawState);
  const out = (outcome: RenewResult['outcome'], lease?: Lease): RenewResult =>
    lease === undefined
      ? { state: run.state, outcome, traces: run.traces }
      : { state: run.state, outcome, traces: run.traces, lease };
  const client = clientOf(run, clientId);
  const mac = client === undefined ? null : validMac(client);
  if (client === undefined) return out('not-a-client');
  const lease = leaseOf(run, client.id);
  if (lease === null) return out('no-lease');
  const info = serverInfo(run, lease.serverId);
  if (mac === null || info === null) return out('no-server');

  const request = send(
    run,
    client.id,
    frameOf(run, info.mac, mac, client.id, mac, {
      msg: 'request',
      srcIp: lease.ip,
      dstIp: info.ip,
      serverId: info.ip,
      requestedIp: lease.ip,
    }),
  );
  if (!request.trace.deliveredTo.includes(info.id)) return out('no-server');
  const verdict = answerRequest(run, info, client, mac, lease.ip);
  if (verdict.kind === 'bound') {
    setLease(run, client.id, verdict.lease);
    setFallback(run, client.id, false);
    return out('renewed', verdict.lease);
  }
  if (verdict.kind === 'lost') return out('no-server');
  // RFC 2131 section 3.3: a client that gets a NAK goes back to INIT and
  // starts again with a DISCOVER. The old lease is gone either way; if the
  // new exchange fails too, dhcpAcquire leaves the client link-local.
  setLease(run, client.id, null);
  const again = dhcpAcquire(rawNet, run.state, client.id);
  const traces = [...run.traces, ...again.traces];
  return again.lease === undefined
    ? { state: again.state, outcome: 'nak', traces }
    : { state: again.state, outcome: 'nak', traces, lease: again.lease };
}

/**
 * Give the address back: the lease is removed (and no link-local address
 * replaces it: the client simply has no configuration) and a unicast RELEASE
 * asks the server to free the binding. A server that cannot be reached keeps
 * its binding until it expires. The clock does not move.
 */
export function dhcpRelease(
  rawNet: Network,
  rawState: LanState,
  clientId: string,
): ReleaseResult {
  const run = makeRun(rawNet, rawState);
  const done = (outcome: ReleaseResult['outcome']): ReleaseResult => ({
    state: run.state,
    outcome,
    traces: run.traces,
  });
  const client = clientOf(run, clientId);
  if (client === undefined) return done('not-a-client');
  const lease = leaseOf(run, client.id);
  if (lease === null) return done('no-lease');
  const mac = validMac(client);
  const info = serverInfo(run, lease.serverId);
  if (mac !== null && info !== null) {
    const frame = frameOf(run, info.mac, mac, client.id, mac, {
      msg: 'release',
      srcIp: lease.ip,
      dstIp: info.ip,
      serverId: info.ip,
    });
    if (send(run, client.id, frame).trace.deliveredTo.includes(info.id)) {
      const kept = bindingsOf(run, info.id).filter((b) => b.mac !== mac);
      setBindings(run, info.id, kept);
    }
  }
  setLease(run, client.id, null);
  setFallback(run, client.id, false);
  return done('released');
}

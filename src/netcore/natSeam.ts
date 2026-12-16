// The NAT step of a router (RFC 3022), the piece that plugs into the
// forwarding engine (routerForward.ts). Pure TypeScript: no React, no clock, no
// randomness, no I/O. The translation rules and the table live in nat.ts; see
// there for what this simulation simplifies.

import { parseIPv4 } from '@/netcore/ipv4';
import { getOwn, usableState, withEntry } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import { flowProblem, natExpire, natInbound, natOutbound } from '@/netcore/nat';
import type { FlowKey, NatEntry } from '@/netcore/nat';
import { ifacesOf } from '@/netcore/network';
import type { Network } from '@/netcore/network';
import { arrivalIp } from '@/netcore/routerForward';
import type { NatSeam, NatVerdict } from '@/netcore/routerForward';
import { validateNat } from '@/netcore/routerModel';
import { buildRoutingTable, lookupRoute } from '@/netcore/routing';

type Sides = { insidePort: number; outsidePort: number; outsideIp: string };

/** The router's NAT interfaces, or null when it has no usable NAT setting. */
function sidesOf(net: Network, id: string): Sides | null {
  const d = net.devices.find((x) => x.id === id);
  if (d?.kind !== 'router' || d.nat === undefined) return null;
  if (validateNat(d.nat, ifacesOf(net, id)) !== null) return null;
  const outsideIp = arrivalIp(net, id, d.nat.outsidePort);
  const { insidePort, outsidePort } = d.nat;
  return outsideIp === null ? null : { insidePort, outsidePort, outsideIp };
}

const PASS: NatVerdict = { verdict: 'pass' };
const DROP: NatVerdict = { verdict: 'drop' };

function sameIp(a: string, b: string): boolean {
  const x = parseIPv4(a);
  return x !== null && x === parseIPv4(b);
}

/**
 * The router's NAT step, run by the forwarding engine after the TTL check and
 * before the route lookup (and, for a packet that arrives on the outside
 * interface for the outside address, before the router decides it is the
 * target). A router with no usable `nat` setting never translates.
 *  - Inside to outside: an echo request that the routing table sends out of
 *    the outside interface gets the outside address and a mapped identifier.
 *    No free outside port: dropped.
 *  - Outside to the outside address: an echo reply or an ICMP error that a
 *    mapping explains is rewritten for the inside host; one that no mapping
 *    explains is dropped; an echo request is left for the router to answer.
 * Never throws.
 */
export const natSeam: NatSeam = ({
  net,
  state,
  routerId,
  arrivalPort,
  payload,
}) => {
  const sides = sidesOf(net, routerId);
  if (sides === null) return PASS;
  const s: LanState = usableState(state);
  const live = natExpire(getOwn(s.natTables, routerId) ?? [], s.now);
  const keep = (table: NatEntry[]): LanState => ({
    ...s,
    natTables: withEntry(s.natTables, routerId, table),
  });

  if (arrivalPort === sides.insidePort) {
    if (payload.kind !== 'icmp-echo' || payload.op !== 'request') return PASS;
    const dst = parseIPv4(payload.dstIp);
    const route =
      dst === null
        ? null
        : lookupRoute(buildRoutingTable(net, routerId).routes, dst);
    if (route?.port !== sides.outsidePort) return PASS;
    const flow: FlowKey = {
      proto: 'icmp',
      srcIp: payload.srcIp,
      srcPort: payload.id ?? 0,
      dstIp: payload.dstIp,
      dstPort: 0,
    };
    if (flowProblem(flow, 'out') !== null) return DROP;
    const r = natOutbound(live, flow, sides.outsideIp, s.now);
    if (!r.ok) return DROP;
    return {
      verdict: 'translate',
      payload: { ...payload, srcIp: r.flow.srcIp, id: r.flow.srcPort },
      state: keep(r.table),
    };
  }

  if (
    arrivalPort !== sides.outsidePort ||
    !sameIp(payload.dstIp, sides.outsideIp)
  ) {
    return PASS;
  }
  if (payload.kind === 'icmp-echo') {
    if (payload.op === 'request') return PASS;
    const r = natInbound(
      live,
      {
        proto: 'icmp',
        srcIp: payload.srcIp,
        srcPort: 0,
        dstIp: sides.outsideIp,
        dstPort: payload.id ?? 0,
      },
      s.now,
    );
    if (!r.ok) return DROP;
    return {
      verdict: 'translate',
      payload: { ...payload, dstIp: r.flow.dstIp, id: r.flow.dstPort },
      state: keep(r.table),
    };
  }
  // An ICMP error about a translated request: find the mapping by the quoted packet.
  const q = payload.quoted;
  if (!sameIp(q.srcIp, sides.outsideIp)) return DROP;
  const r = natInbound(
    live,
    {
      proto: 'icmp',
      srcIp: q.dstIp,
      srcPort: 0,
      dstIp: sides.outsideIp,
      dstPort: q.id ?? 0,
    },
    s.now,
  );
  if (!r.ok) return DROP;
  return {
    verdict: 'translate',
    payload: {
      ...payload,
      dstIp: r.flow.dstIp,
      quoted: { ...q, srcIp: r.flow.dstIp, id: r.flow.dstPort },
    },
    state: keep(r.table),
  };
};

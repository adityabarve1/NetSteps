// LAN engine, part 3: finding a MAC with ARP. Shared by `lanPing` (hosts
// only) and the layer 3 engine (hosts and routers), so there is one copy of
// the rules. Pure TypeScript: no React, no clock, no randomness, no I/O.

import { arpLookup, arpRequest, receiveArp } from '@/netcore/arp';
import type { ArpCache } from '@/netcore/arp';
import type { ArpPayload, EthernetFrame } from '@/netcore/frames';
import { formatIPv4 } from '@/netcore/ipv4';
import { deliver, getOwn, withEntry } from '@/netcore/lanFrames';
import type { Delivery, FrameTrace, LanState } from '@/netcore/lanFrames';
import type { Device, Network } from '@/netcore/network';

export type Run = {
  net: Network;
  byId: Map<string, Device>;
  state: LanState;
  traces: FrameTrace[];
};

/**
 * Something that speaks ARP: a pc or server (one MAC) or one interface of a
 * router (`port` is then the interface number the frames leave on).
 */
export type Talker = { id: string; ip: number; mac: string; port?: number };

/**
 * Who a device that heard a broadcast is when it answers: `null` when it does
 * not speak ARP. `arrivedPort` is the interface the frame came in on (routers).
 */
export type PeerOf = (
  id: string,
  arrivedPort: number | undefined,
) => Talker | null;

/** The devices a frame crossed, from `fromId` to `toId`, following first arrivals. */
export function pathTo(
  parent: ReadonlyMap<string, string>,
  fromId: string,
  toId: string,
): string[] {
  const path = [toId];
  let current = toId;
  while (current !== fromId && path.length <= parent.size + 1) {
    const previous = parent.get(current);
    if (previous === undefined) break;
    path.push(previous);
    current = previous;
  }
  return path.reverse();
}

/** Send one frame from `fromId` (from interface `fromPort` for a router) and record its trace. */
export function send(
  run: Run,
  fromId: string,
  frame: EthernetFrame,
  fromPort?: number,
): Delivery {
  const d = deliver(
    run.net,
    run.state,
    fromId,
    frame,
    fromPort === undefined ? {} : { fromPort },
  );
  run.state = d.state;
  run.traces.push(d.trace);
  return d;
}

export function cacheOf(run: Run, id: string): ArpCache {
  return getOwn(run.state.arpCaches, id) ?? [];
}

function remember(run: Run, id: string, cache: ArpCache): void {
  run.state = {
    ...run.state,
    arpCaches: withEntry(run.state.arpCaches, id, cache),
  };
}

function arpOf(frame: EthernetFrame): ArpPayload | null {
  return frame.payload.kind === 'arp' ? frame.payload : null;
}

/**
 * The MAC for `ip`: from the cache while it is fresh, otherwise by one ARP
 * broadcast. Every device that hears the request applies RFC 826
 * (`receiveArp`), each reply is sent back as a real frame, and the asker
 * learns from each reply in the order they were sent, so with duplicate IPs
 * the LAST reply wins, as a real cache is overwritten by every reply.
 */
export function resolveMac(
  run: Run,
  asker: Talker,
  ip: number,
  peerOf: PeerOf,
): string | null {
  const wanted = formatIPv4(ip);
  const now = run.state.now;
  const cached = arpLookup(cacheOf(run, asker.id), wanted, now);
  if (cached !== null) return cached;

  const me = { ip: formatIPv4(asker.ip), mac: asker.mac };
  const request = arpRequest(me, wanted);
  const asked = arpOf(request);
  if (asked === null) return null;
  const asking = send(run, asker.id, request, asker.port);
  const heard = asking.trace;
  const arrivedOn = asking.arrivedOn;

  const replies: { from: string; port?: number; frame: EthernetFrame }[] = [];
  for (const id of heard.deliveredTo) {
    const peer = peerOf(id, arrivedOn.get(id));
    if (peer === null) continue;
    const peerHost = { ip: formatIPv4(peer.ip), mac: peer.mac };
    const out = receiveArp(peerHost, cacheOf(run, id), asked, now);
    remember(run, id, out.cache);
    if (out.reply !== null) {
      replies.push({ from: id, port: peer.port, frame: out.reply });
    }
  }
  for (const { from, port, frame } of replies) {
    const answer = arpOf(frame);
    const back = send(run, from, frame, port).trace;
    if (answer !== null && back.deliveredTo.includes(asker.id)) {
      remember(
        run,
        asker.id,
        receiveArp(me, cacheOf(run, asker.id), answer, now).cache,
      );
    }
  }
  return arpLookup(cacheOf(run, asker.id), wanted, now);
}

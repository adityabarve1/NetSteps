// Pure logic for lesson 3.5 "Routers and routing tables". No React. It never
// re-implements a routing rule: the packet's trip comes from `ipPing`, the
// tables from `buildRoutingTable`, the winner from `lookupRoute`.
import { ipPing, type RouteHop } from '@/netcore/ipEngine';
import { maskToPrefix } from '@/netcore/cidr';
import { formatIPv4, parseIPv4, parseMask, sameSubnet } from '@/netcore/ipv4';
import { emptyLanState } from '@/netcore/lan';
import type { EthernetFrame, FramePayload } from '@/netcore/frames';
import {
  buildRoutingTable,
  lookupRoute,
  sortForDisplay,
  type RouteEntry,
} from '@/netcore/routing';
import { HOP_NAMES, HOP_NET, LOOKUP_NET } from './labNet';

/** The address PC1 pings in the simulation. */
export const HOP_DESTINATION = '192.168.2.10';

export type HopFrame = {
  srcMac: string;
  dstMac: string;
  srcIp: string;
  dstIp: string;
  ttl: number;
};

export type HopStep = {
  caption: string;
  /** The engine's hop records for the devices the packet has reached so far. */
  hops: RouteHop[];
  /** The frame on the cable in this step, if any. */
  frame: HopFrame | null;
  /** The id of the device that acts in this step. */
  focus: string;
  /** The cable the frame is on: 0 is PC1 to R1, 1 is R1 to R2, 2 is R2 to PC2. Null when no frame is shown. */
  link: number | null;
};

/** A route as one line: `10.1.2.0/24 via 192.168.1.4` or `192.168.1.0/24 connected`. */
export function routeText(r: RouteEntry): string {
  const via = r.nextHop === null ? 'connected' : `via ${formatIPv4(r.nextHop)}`;
  return `${formatIPv4(r.dest)}/${String(r.prefix)} ${via}`;
}

type Echo = Extract<FramePayload, { kind: 'icmp-echo' }>;
type Arp = Extract<FramePayload, { kind: 'arp' }>;

function asFrame(f: EthernetFrame, p: Echo): HopFrame {
  return {
    srcMac: f.src,
    dstMac: f.dst,
    srcIp: p.srcIp,
    dstIp: p.dstIp,
    ttl: p.ttl ?? 0,
  };
}

const nameOf = (id: string): string => HOP_NAMES[id] ?? id;
const iface = (port: number | undefined): string =>
  `eth${String((port ?? 1) - 1)}`;

/**
 * The step-by-step trip of one echo request from PC1 to PC2 and its reply, on
 * the lesson network (`HOP_NET`). Every MAC, IP and TTL is read from the
 * frames `ipPing` sends; every table row from the engine's routing tables.
 */
export function hopSteps(): HopStep[] {
  const result = ipPing(HOP_NET, emptyLanState(), 'pc1', HOP_DESTINATION);
  const echoes: { f: EthernetFrame; p: Echo }[] = [];
  const asks: { request: Arp; replyMac: string }[] = [];
  result.traces.forEach((t, i) => {
    const p = t.frame.payload;
    if (p.kind === 'icmp-echo') echoes.push({ f: t.frame, p });
    const next = result.traces[i + 1]?.frame;
    if (
      p.kind === 'arp' &&
      p.op === 'request' &&
      next?.payload.kind === 'arp'
    ) {
      asks.push({ request: p, replyMac: next.payload.senderMac });
    }
  });
  const requests = echoes.filter((e) => e.p.op === 'request');
  const reply = echoes.find((e) => e.p.op === 'reply');
  const dest = parseIPv4(HOP_DESTINATION) ?? 0;
  const sender = HOP_NET.devices.find((d) => d.id === 'pc1');
  const ip = parseIPv4(sender?.ip ?? '') ?? 0;
  const mask = parseMask(sender?.mask ?? '') ?? 0;
  const ownNetwork = `${formatIPv4((ip & mask) >>> 0)}/${String(maskToPrefix(mask) ?? 0)}`;
  const steps: HopStep[] = [];
  const add = (
    focus: string,
    count: number,
    caption: string,
    frame: HopFrame | null = null,
    link: number | null = null,
  ) => {
    steps.push({
      caption,
      hops: result.hops.slice(0, count),
      frame,
      focus,
      link,
    });
  };
  const arpStep = (focus: string, count: number, n: number) => {
    const ask = asks[n];
    if (ask === undefined) return;
    add(
      focus,
      count,
      `${nameOf(focus)} needs the MAC address of ${ask.request.targetIp}, so it asks on its network with ARP. ${ask.request.targetIp} answers: it is at ${ask.replyMac}. The frame is addressed to that MAC.`,
    );
  };
  const sameLan = sameSubnet(ip, dest, mask);
  add(
    'pc1',
    0,
    sameLan
      ? `PC1 sends to ${HOP_DESTINATION} directly: it is on PC1's own network.`
      : `PC1 will send ${HOP_DESTINATION} an echo request. PC1's own network is ${ownNetwork} and ${HOP_DESTINATION} is not in it, so PC1 hands the packet to its default gateway, ${sender?.gateway ?? 'its router'}.`,
  );
  arpStep('pc1', 0, 0);
  const first = requests[0];
  if (first !== undefined) {
    add(
      'pc1',
      1,
      `Frame 1 leaves PC1 for R1. The MAC pair is PC1 to R1's eth0. The IP pair is ${first.p.srcIp} to ${first.p.dstIp}, with TTL ${String(first.p.ttl)}.`,
      asFrame(first.f, first.p),
      0,
    );
  }
  const forwards = result.hops.filter((h) => h.action === 'forward');
  forwards.forEach((h, k) => {
    const router = nameOf(h.device);
    const table = buildRoutingTable(HOP_NET, h.device).routes;
    const row = lookupRoute(table, dest);
    const out = iface(h.outPort);
    const count = result.hops.indexOf(h) + 1;
    const rowText = row === null ? 'no row' : routeText(row);
    const how =
      row?.nextHop === null
        ? `The network is directly connected, so ${router} delivers it itself out of ${out}.`
        : `${router} sends it on out of ${out}.`;
    add(
      h.device,
      count,
      `${router} takes the frame in, reads the destination IP ${HOP_DESTINATION} and searches its routing table. The longest matching row is ${rowText}. ${how} It lowers the TTL from ${String(h.ttlIn)} to ${String(h.ttlOut ?? 0)}.`,
    );
    arpStep(h.device, count, k + 1);
    const echo = requests[k + 1];
    if (echo !== undefined) {
      add(
        h.device,
        count,
        `Frame ${String(k + 2)} is a new frame. ${router} writes its own ${out} MAC as the source. The IP pair is still ${echo.p.srcIp} to ${echo.p.dstIp}, and the TTL is ${String(echo.p.ttl)}.`,
        asFrame(echo.f, echo.p),
        k + 1,
      );
    }
  });
  if (reply !== undefined) {
    add(
      'pc2',
      result.hops.length,
      `PC2 receives the request and answers. The reply swaps the IP pair: ${reply.p.srcIp} to ${reply.p.dstIp}. PC2 starts the TTL again at ${String(reply.p.ttl)}. The reply crosses R2 and R1 the same way, with a new frame at each router.`,
      asFrame(reply.f, reply.p),
      2,
    );
  }
  add(
    'pc1',
    result.hops.length,
    `Summary: the request used three frames. The MAC addresses changed at every router, the IP addresses did not change, and the TTL went from ${String(first?.p.ttl ?? 0)} to ${String(requests[2]?.p.ttl ?? 0)}. The reply reached PC1 with TTL ${String(result.replyTtl ?? 0)}.`,
  );
  return steps;
}

/** Destinations of the try-it, each with a plain label. */
export const LOOKUP_DESTINATIONS: { address: string; label: string }[] = [
  {
    address: '10.1.2.77',
    label:
      '10.1.2.77, inside three specific rows, plus the default if it is on',
  },
  {
    address: '10.1.9.5',
    label: '10.1.9.5, inside two specific rows, plus the default if it is on',
  },
  {
    address: '10.200.0.1',
    label: '10.200.0.1, inside one specific row, plus the default if it is on',
  },
  { address: '192.168.2.10', label: '192.168.2.10, on a connected network' },
  { address: '203.0.113.9', label: '203.0.113.9, matches only the default' },
];

/**
 * R1's routing table of the try-it in the printed order (longest prefix first),
 * built by the engine. `withDefault: false` removes the default route.
 */
export function lookupTable(withDefault: boolean): RouteEntry[] {
  const router = LOOKUP_NET.devices.find((d) => d.id === 'r1');
  const kept = (router?.routes ?? []).filter(
    (r) => withDefault || r.mask !== '/0',
  );
  const net = {
    ...LOOKUP_NET,
    devices: LOOKUP_NET.devices.map((d) =>
      d.id === 'r1' ? { ...d, routes: kept } : d,
    ),
  };
  return sortForDisplay(buildRoutingTable(net, 'r1').routes);
}

export type LookupStep = {
  caption: string;
  considered: { route: string; matches: boolean }[];
  winner: string | null;
};

/**
 * The "which rows match, the longest prefix wins" walk-through: step 1 marks
 * every row that contains `dest`, step 2 names the winner (or the drop). Null
 * when `dest` is not a dotted-quad address.
 */
export function lookupSteps(
  table: readonly RouteEntry[],
  dest: string,
): LookupStep[] | null {
  const ip = typeof (dest as unknown) === 'string' ? parseIPv4(dest) : null;
  if (ip === null) return null;
  const rows = Array.isArray(table) ? sortForDisplay(table) : [];
  const considered = rows.map((r) => ({
    route: routeText(r),
    matches: lookupRoute([r], ip) !== null,
  }));
  const hits = considered.filter((c) => c.matches).length;
  const best = lookupRoute(rows, ip);
  const first: LookupStep = {
    caption: `The router checks every row against ${dest}. A row matches when ${dest} is inside its network. ${String(hits)} of ${String(rows.length)} ${rows.length === 1 ? 'row matches' : 'rows match'}.`,
    considered,
    winner: null,
  };
  if (best === null) {
    return [
      first,
      {
        caption: `No row matches ${dest} and there is no default route, so the router drops the packet and sends back "network unreachable".`,
        considered,
        winner: null,
      },
    ];
  }
  const text = routeText(best);
  const why =
    hits === 1
      ? 'It is the only matching row, so it wins.'
      : `Several rows match, so the longest prefix wins: /${String(best.prefix)} is more specific than the others.`;
  return [
    first,
    {
      caption: `${why} The router uses ${text}.`,
      considered,
      winner: text,
    },
  ];
}

export { generateRouteProblem, ROUTE_KINDS } from './problems';

// Pure logic for lesson 2.5 "ARP". No React. Every frame, table and cache in
// the simulation comes from the shared LAN engine (`lanPing`, `sendFrame`,
// `receiveArp`); nothing is typed in by hand.
import { receiveArp, type ArpCache } from '@/netcore/arp';
import type { ArpPayload } from '@/netcore/frames';
import {
  emptyLanState,
  lanPing,
  sendFrame,
  type FrameTrace,
  type LanPingOutcome,
  type LanState,
} from '@/netcore/lan';
import { macForIndex, preview } from '@/netcore/mac';
import type { Device, Network } from '@/netcore/network';
import type { MacTable } from '@/netcore/switching';

/** The three computers of the lesson, by device id. */
export type ComputerId = 'pc1' | 'pc2' | 'pc3';
export const COMPUTER_NAMES: Readonly<Record<ComputerId, string>> = {
  pc1: 'PC1',
  pc2: 'PC2',
  pc3: 'PC3',
};

/** Their addresses, all in 192.168.1.0/24. */
export const LAB_IPS = {
  pc1: '192.168.1.10',
  pc2: '192.168.1.20',
  pc3: '192.168.1.30',
} as const satisfies Readonly<Record<ComputerId, string>>;

const COMPUTER_IDS: readonly ComputerId[] = ['pc1', 'pc2', 'pc3'];

function computer(id: ComputerId, n: number): Device {
  return {
    id,
    kind: 'pc',
    name: COMPUTER_NAMES[id],
    ip: LAB_IPS[id],
    mask: '255.255.255.0',
    mac: macForIndex(n),
    x: 0,
    y: 0,
  };
}

/** PC1, PC2 and PC3 on ports 1, 2 and 3 of Switch1. Their MACs end in :01, :02, :03. */
export const ARP_SIM_NETWORK: Network = {
  devices: [
    computer('pc1', 1),
    computer('pc2', 2),
    computer('pc3', 3),
    { id: 'sw1', kind: 'switch', name: 'Switch1', x: 0, y: 0 },
  ],
  links: [
    { id: 'pc1~sw1', a: 'pc1', b: 'sw1', bPort: 1 },
    { id: 'pc2~sw1', a: 'pc2', b: 'sw1', bPort: 2 },
    { id: 'pc3~sw1', a: 'pc3', b: 'sw1', bPort: 3 },
  ],
};

export type ArpStep = {
  caption: string;
  /** The frame on the wire in this step, or null when nothing is sent. */
  trace: FrameTrace | null;
  /** Each computer's ARP cache after this step. */
  caches: Record<ComputerId, ArpCache>;
  /** Switch1's MAC table after this step. */
  table: MacTable;
  /** Seconds since the start. */
  now: number;
};

function hostOf(id: ComputerId): { ip: string; mac: string } {
  return { ip: LAB_IPS[id], mac: macForIndex(COMPUTER_IDS.indexOf(id) + 1) };
}

function arpPayload(trace: FrameTrace | undefined): ArpPayload {
  const p = trace?.frame.payload;
  if (p?.kind !== 'arp') throw new Error('expected an ARP frame');
  return p;
}

/**
 * The steps of the primary simulation: PC1 pings PC2 for the first time (so
 * it must ask who has 192.168.1.20), then pings again with the answer cached.
 * The frames are those of a real `lanPing`; the tables and caches are rebuilt
 * one frame at a time with `sendFrame` and `receiveArp`, so the picture cannot
 * drift from the model.
 */
export function arpSteps(): ArpStep[] {
  const first = lanPing(ARP_SIM_NETWORK, emptyLanState(), 'pc1', LAB_IPS.pc2);
  const [request, reply, echoOut, echoBack] = first.traces;
  const second = lanPing(ARP_SIM_NETWORK, first.state, 'pc1', LAB_IPS.pc2);

  let lan: LanState = emptyLanState();
  let caches: Record<ComputerId, ArpCache> = { pc1: [], pc2: [], pc3: [] };
  const table = (): MacTable => lan.macTables.sw1 ?? [];
  const steps: ArpStep[] = [];
  const add = (caption: string, trace: FrameTrace | null, now = lan.now) => {
    steps.push({ caption, trace, caches: { ...caches }, table: table(), now });
  };
  const put = (from: ComputerId, trace: FrameTrace | undefined) => {
    if (trace === undefined) return;
    lan = sendFrame(ARP_SIM_NETWORK, lan, from, trace.frame).state;
  };
  const hear = (id: ComputerId, payload: ArpPayload) => {
    caches = {
      ...caches,
      [id]: receiveArp(hostOf(id), caches[id], payload, lan.now).cache,
    };
  };

  add(
    'PC1 wants to ping 192.168.1.20. It knows the IP address, but an Ethernet frame needs a MAC address. PC1 looks in its ARP cache, the list of answers it has kept. The cache is empty, so PC1 has to ask.',
    null,
  );

  put('pc1', request);
  add(
    'PC1 sends an ARP request: "Who has 192.168.1.20? Tell 192.168.1.10." The frame is addressed to ff-ff-ff-ff-ff-ff, the broadcast address, because PC1 does not know who to send it to. Switch1 learns PC1 on port 1 and floods the frame to ports 2 and 3.',
    request ?? null,
  );

  const heard = request?.deliveredTo ?? [];
  for (const id of COMPUTER_IDS) {
    if (heard.includes(id)) hear(id, arpPayload(request));
  }
  add(
    'PC2 and PC3 both receive the question. PC3 sees that 192.168.1.20 is not its address and keeps nothing. PC2 sees its own address, so it writes PC1 in its cache: PC1 has told it who it is, and it will need that for the reply.',
    null,
  );

  put('pc2', reply);
  add(
    'PC2 answers with an ARP reply: "192.168.1.20 is at 00-00-5E-00-53-02." This frame goes only to PC1, because PC2 now knows PC1’s MAC address. Switch1 learns PC2 on port 2 and forwards the reply to port 1 only. PC3 hears nothing.',
    reply ?? null,
  );

  hear('pc1', arpPayload(reply));
  add(
    'PC1 stores the answer in its ARP cache: 192.168.1.20 is at 00-00-5E-00-53-02. The question has been answered, and both PC1 and PC2 now have the other one in their cache.',
    null,
  );

  put('pc1', echoOut);
  add(
    'Now PC1 can build the frame it wanted to send in the first place: an echo request, the ping itself, addressed to PC2’s MAC address. Switch1 knows PC2 is on port 2, so the frame goes to port 2 only.',
    echoOut ?? null,
  );

  put('pc2', echoBack);
  add(
    'PC2 sends the echo reply to PC1. PC2 already had PC1 in its cache, so it did not need to ask anyone. The ping has worked, and the first one cost two extra frames: the question and the answer.',
    echoBack ?? null,
  );

  lan = second.state;
  add(
    'A moment later PC1 pings 192.168.1.20 again. The answer is still in its cache, so there is no ARP question this time. PC1 sends the echo request straight to PC2’s MAC address. This is what the cache saves: one broadcast every time.',
    second.traces[0] ?? null,
  );

  add(
    'Summary: ARP turns an IP address into a MAC address on the same local network. The request is a broadcast, the reply is sent to one computer, and the answer is kept in a cache for a while so the question is not asked again.',
    null,
  );
  return steps;
}

/** The addresses the try-it offers: a computer that exists, another one, and nobody. */
export const TRY_TARGETS = [LAB_IPS.pc2, LAB_IPS.pc3, '192.168.1.99'] as const;
export type TryTarget = (typeof TRY_TARGETS)[number];

/**
 * PC1 pings `target` on the lesson's LAN. Reports whether PC1 had to ask
 * (ARP) first, how the ping ended, and one sentence or two for the verdict box.
 * The clock moves on by one second, as in `lanPing`.
 * @throws RangeError for a target that is not one of `TRY_TARGETS` (the page
 *   uses a fixed menu).
 */
export function tryArp(
  s: LanState,
  target: TryTarget,
): {
  state: LanState;
  arpNeeded: boolean;
  outcome: LanPingOutcome;
  summary: string;
} {
  if (!TRY_TARGETS.some((t) => t === target)) {
    throw new RangeError(
      `Pick one of ${TRY_TARGETS.join(', ')}, got ${preview(target)}`,
    );
  }
  const r = lanPing(ARP_SIM_NETWORK, s, 'pc1', target);
  const asked = r.traces[0]?.frame.payload;
  const arpNeeded = asked?.kind === 'arp' && asked.op === 'request';
  const owner = COMPUTER_IDS.find((id) => LAB_IPS[id] === target);
  const who = owner === undefined ? 'nobody' : COMPUTER_NAMES[owner];

  let summary: string;
  if (r.outcome === 'ok' && arpNeeded) {
    summary = `ARP needed: yes. PC1 had no answer for ${target}, so it broadcast the question. ${who} replied with its MAC address, PC1 kept it in its cache, and the ping worked.`;
  } else if (r.outcome === 'ok') {
    summary = `ARP needed: no. PC1 already had ${target} in its cache, so it sent the ping straight to that MAC address, with no question first.`;
  } else if (r.outcome === 'arp-failed') {
    summary = `ARP needed: yes. PC1 asked who has ${target}, but nobody answered. Without a MAC address PC1 cannot build the frame, so a Windows ping reports "Destination host unreachable".`;
  } else {
    summary = `ARP needed: ${arpNeeded ? 'yes' : 'no'}. The ping to ${target} did not succeed (${r.outcome}).`;
  }
  return { state: r.state, arpNeeded, outcome: r.outcome, summary };
}

/** One field of the 28-byte ARP packet for Ethernet and IPv4. */
export type ArpField = { name: string; bytes: number; value: string };

/** The ARP packet, field by field (RFC 826), as sent for IPv4 over Ethernet. */
export const ARP_FIELDS: readonly ArpField[] = [
  { name: 'Hardware type', bytes: 2, value: '1 (Ethernet)' },
  { name: 'Protocol type', bytes: 2, value: '0x0800 (IPv4)' },
  { name: 'Hardware address length', bytes: 1, value: '6' },
  { name: 'Protocol address length', bytes: 1, value: '4' },
  { name: 'Operation', bytes: 2, value: '1 (request) or 2 (reply)' },
  { name: 'Sender MAC address', bytes: 6, value: 'The asker or the answerer' },
  { name: 'Sender IP address', bytes: 4, value: 'The asker or the answerer' },
  {
    name: 'Target MAC address',
    bytes: 6,
    value: 'All zeros in a request; the asker in a reply',
  },
  {
    name: 'Target IP address',
    bytes: 4,
    value: 'The address being asked about',
  },
];

const ETHERNET_HEADER_BYTES = 14;
const FCS_BYTES = 4;
const MIN_FRAME_BYTES = 64;

/**
 * How an ARP packet fills the smallest Ethernet frame: the 14-byte header, the
 * 28-byte packet, padding up to the 64-byte minimum, and the 4-byte FCS.
 */
export function arpFrameLayout(): {
  header: number;
  arp: number;
  padding: number;
  fcs: number;
  total: number;
} {
  const arp = ARP_FIELDS.reduce((sum, f) => sum + f.bytes, 0);
  const padding = MIN_FRAME_BYTES - ETHERNET_HEADER_BYTES - arp - FCS_BYTES;
  return {
    header: ETHERNET_HEADER_BYTES,
    arp,
    padding,
    fcs: FCS_BYTES,
    total: ETHERNET_HEADER_BYTES + arp + padding + FCS_BYTES,
  };
}

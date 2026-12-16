// Pure logic for lesson 3.7 "DHCP". No React. It never re-implements a DHCP
// rule: the four messages come from `dhcpAcquire` (real frames through the
// switch), the timers from `leaseTimes` and everything in the try-it from the
// engine (see tryLease.ts).
import { leaseTimes } from '@/netcore/dhcp';
import { dhcpAcquire } from '@/netcore/dhcpEngine';
import { emptyLanState } from '@/netcore/lan';
import type { DhcpPayload } from '@/netcore/frames';
import { DORA_NET } from './labNet';

export { DHCP_KINDS, generateDhcpProblem } from './problems';
export {
  MAX_CLIENTS,
  TRY_POOL_SIZE,
  TRY_START,
  tryLease,
  tryRows,
} from './tryLease';
export type { TryAction, TryRow, TryState } from './tryLease';

export type DoraMessage = 'discover' | 'offer' | 'request' | 'ack';

export type DoraFrame = {
  srcMac: string;
  dstMac: string;
  srcIp: string;
  dstIp: string;
};

export type DoraStep = {
  caption: string;
  message: DoraMessage | null;
  /** The Ethernet frame and IP pair of the message shown, or null. */
  frame: DoraFrame | null;
  /** The fields of the message worth reading, in order. */
  fields: { label: string; value: string }[];
  client: { ip: string | null; note: string };
  server: { binding: string | null };
};

function fieldsOf(p: DhcpPayload): DoraStep['fields'] {
  const out: DoraStep['fields'] = [
    { label: 'Client hardware address', value: p.clientMac },
  ];
  const add = (label: string, value: string | number | undefined) => {
    if (value !== undefined) out.push({ label, value: String(value) });
  };
  add('Requested address', p.requestedIp);
  add('Server identifier', p.serverId);
  add('Your address (yiaddr)', p.yiaddr);
  add('Subnet mask', p.mask);
  add('Router (gateway)', p.gateway);
  add('DNS server', p.dns);
  if (p.leaseSeconds !== undefined) {
    add('Lease time', `${String(p.leaseSeconds)} seconds`);
  }
  return out;
}

/**
 * The lesson's worked example, step by step: PC1 joins a home network whose
 * DHCP server is R1 (192.168.1.1, pool from 192.168.1.100, lease 600 seconds).
 * Every frame, address and field is read from the frames the engine sent in
 * `dhcpAcquire`; nothing is typed by hand twice.
 */
export function doraSteps(): DoraStep[] {
  const r = dhcpAcquire(DORA_NET, emptyLanState(), 'pc1');
  const lease = r.lease;
  if (r.outcome !== 'bound' || lease === undefined) {
    throw new Error('the lesson example network always hands out an address');
  }
  const sent = r.traces.flatMap((t) =>
    t.frame.payload.kind === 'dhcp'
      ? [{ frame: t.frame, p: t.frame.payload }]
      : [],
  );
  const find = (m: DoraMessage) => {
    const hit = sent.find((s) => s.p.msg === m);
    if (hit === undefined) throw new Error(`the example has no ${m}`);
    return hit;
  };
  const frameOf = (m: DoraMessage): DoraFrame => {
    const { frame, p } = find(m);
    return {
      srcMac: frame.src,
      dstMac: frame.dst,
      srcIp: p.srcIp,
      dstIp: p.dstIp,
    };
  };
  const binding = (r.state.dhcpBindings.r1 ?? [])[0];
  const bound =
    binding === undefined ? null : `${binding.ip} for ${binding.mac}`;
  const timeline = leaseTimeline(lease.leaseSeconds);
  const offered = lease.ip;
  const message = (
    m: DoraMessage,
    caption: string,
    client: DoraStep['client'],
    server: DoraStep['server'],
  ): DoraStep => ({
    caption,
    message: m,
    frame: frameOf(m),
    fields: fieldsOf(find(m).p),
    client,
    server,
  });
  const none = { binding: null };
  const waiting = { ip: null, note: 'No address yet. It uses 0.0.0.0.' };
  const dis = frameOf('discover');
  const off = frameOf('offer');
  return [
    {
      caption: `PC1 has been plugged into Switch1 for the first time. It has no address and does not know whether a DHCP server exists. R1 (${lease.serverIp}) is set up as a DHCP server with a pool of addresses starting at 192.168.1.100.`,
      message: null,
      frame: null,
      fields: [],
      client: waiting,
      server: none,
    },
    message(
      'discover',
      `Discover. PC1 shouts to everyone on the link: is there a DHCP server? The frame goes to the broadcast MAC ${dis.dstMac} and the packet from ${dis.srcIp} to ${dis.dstIp}, because PC1 has no address and does not know any server. It travels in UDP from port 68 to port 67.`,
      waiting,
      none,
    ),
    message(
      'offer',
      `Offer. R1 hears the broadcast and picks an address from its pool. This simulation always takes the lowest free one, ${offered}. It answers PC1 by its MAC address ${off.dstMac}, so only PC1 reads it. The offer also carries the mask, the gateway, the DNS server and the lease time. PC1 does not use the address yet.`,
      waiting,
      none,
    ),
    message(
      'request',
      `Request. PC1 accepts ${offered} and says so by broadcast, naming R1 in the server identifier field. It broadcasts so that any other DHCP server that made an offer learns it was not chosen and can keep its address free.`,
      { ip: null, note: `Asking for ${offered}. Still no address.` },
      none,
    ),
    message(
      'ack',
      `Acknowledge. R1 writes the lease in its table (${offered} for PC1's MAC address) and confirms with an ACK. PC1 now owns the address for ${String(lease.leaseSeconds)} seconds, and its mask, gateway and DNS server come from the same message.`,
      { ip: offered, note: `Holds ${offered}.` },
      { binding: bound },
    ),
    {
      caption: `PC1 can now use ${offered}. The lease is ${String(lease.leaseSeconds)} seconds long in this simulation. PC1 asks R1 to renew it at ${String(timeline.t1)} seconds (T1, half of the lease) and, if that fails, broadcasts for any server at ${String(timeline.t2)} seconds (T2). The simulation renews at T1 and does not simulate T2.`,
      message: null,
      frame: null,
      fields: [],
      client: { ip: offered, note: `Holds ${offered}.` },
      server: { binding: bound },
    },
  ];
}

export type LeaseTimeline = {
  /** Seconds after the lease started when the client first tries to renew. */
  t1: number;
  /** Seconds after the lease started when the client broadcasts for any server. */
  t2: number;
  /** Seconds after the lease started when it ends. */
  expiresAt: number;
  events: { at: number; text: string }[];
};

/**
 * The timers of a lease of `leaseSeconds` seconds (RFC 2131 section 4.4.5
 * defaults: renew at 50 percent, rebind at 87.5 percent), counted from the
 * moment the ACK arrived. The numbers come from `leaseTimes`.
 * @throws RangeError unless `leaseSeconds` is a whole number of 60 or more.
 */
export function leaseTimeline(leaseSeconds: number): LeaseTimeline {
  if (
    typeof leaseSeconds !== 'number' ||
    !Number.isInteger(leaseSeconds) ||
    leaseSeconds < 60
  ) {
    throw new RangeError('a lease is a whole number of seconds, 60 or more');
  }
  const { t1, t2, expiresAt } = leaseTimes({
    ip: '0.0.0.0',
    mask: '0.0.0.0',
    serverIp: '0.0.0.0',
    serverId: '',
    leaseSeconds,
    acquiredAt: 0,
  });
  return {
    t1,
    t2,
    expiresAt,
    events: [
      {
        at: 0,
        text: 'The ACK arrives and the client starts using the address.',
      },
      {
        at: t1,
        text: 'T1: the client asks the server that gave the address to renew it.',
      },
      {
        at: t2,
        text: 'T2: no answer yet, so the client broadcasts a request to any server.',
      },
      {
        at: expiresAt,
        text: 'The lease ends: the client stops using the address and starts again, or falls back to a link-local address.',
      },
    ],
  };
}

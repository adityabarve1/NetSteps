// Pure logic for lesson 3.6 "NAT". No React. It never re-implements a
// translation rule: every row, port and flow comes from `natOutbound`,
// `natInbound` and `natExpire` in src/netcore/nat.ts.
import { natExpire, natInbound, natOutbound } from '@/netcore/nat';
import type { FlowKey, NatEntry } from '@/netcore/nat';
import { OUTSIDE_ADDRESS, SERVER_ADDRESS } from './labNet';
import { TCP_IDLE_SECONDS } from './portMath';

export { PORT_MATH, TCP_IDLE_SECONDS } from './portMath';

export type NatSide = 'inside' | 'router' | 'outside';

export type NatStep = {
  caption: string;
  /** The router's translation table at this moment (rows that have not timed out). */
  table: NatEntry[];
  /** The packet shown in this step, as its address and port pair. */
  packet: FlowKey | null;
  /** Where the packet is: on the inside network, in the router, or outside. */
  side: NatSide;
  /** Why the packet was dropped, when it was. */
  dropped?: string;
  /** Seconds on the router's clock. */
  now: number;
};

const WEB_PORT = 443;
const INSIDE_PORT = 51000;
const PC1 = '192.168.1.10';
const PC2 = '192.168.1.20';
const STRANGER_PORT = 49200;

const flow = (
  srcIp: string,
  srcPort: number,
  dstIp: string,
  dstPort: number,
): FlowKey => ({ proto: 'tcp', srcIp, srcPort, dstIp, dstPort });

const text = (f: FlowKey): string =>
  `${f.srcIp}:${String(f.srcPort)} to ${f.dstIp}:${String(f.dstPort)}`;

/**
 * The lesson's worked example, step by step: two private computers use the
 * same inside port 51000 to reach the web server 203.0.113.50 port 443
 * through a router whose outside address is 198.51.100.7. A stranger's packet
 * is dropped, then the clock moves until the rows time out. Every table and
 * flow is read from the NAT engine (the clock is the router's, in seconds).
 */
export function natSteps(): NatStep[] {
  const steps: NatStep[] = [];
  let table: NatEntry[] = [];
  const add = (
    caption: string,
    side: NatSide,
    packet: FlowKey | null,
    now: number,
    dropped?: string,
  ) => {
    steps.push({
      caption,
      table: structuredClone(table),
      packet,
      side,
      now,
      ...(dropped === undefined ? {} : { dropped }),
    });
  };
  const out = (inside: FlowKey, now: number): FlowKey => {
    const r = natOutbound(table, inside, OUTSIDE_ADDRESS, now);
    if (!r.ok) throw new Error('the lesson example has plenty of free ports');
    table = r.table;
    return r.flow;
  };

  add(
    `Two computers share one home network. PC1 is ${PC1} and PC2 is ${PC2}: private addresses that the internet does not route. The router has one outside address, ${OUTSIDE_ADDRESS}. Its translation table is empty.`,
    'inside',
    null,
    0,
  );
  const first = flow(PC1, INSIDE_PORT, SERVER_ADDRESS, WEB_PORT);
  add(
    `PC1 opens a web connection. Its packet goes from ${text(first)}. The source is a private address, so it cannot work on the internet as it is.`,
    'inside',
    first,
    0,
  );
  const firstOut = out(first, 0);
  add(
    `The router rewrites the source to its own outside address and the first free port, ${String(firstOut.srcPort)}, and writes a row in its table so it can undo this later. The packet now goes from ${text(firstOut)}.`,
    'router',
    firstOut,
    0,
  );
  const second = flow(PC2, INSIDE_PORT, SERVER_ADDRESS, WEB_PORT);
  add(
    `Five seconds later PC2 opens its own connection. By chance it also uses inside port ${String(INSIDE_PORT)}, so its packet goes from ${text(second)}. If the router kept only the address and the port, the two connections would collide.`,
    'inside',
    second,
    5,
  );
  const secondOut = out(second, 5);
  add(
    `The router gives this connection the next free outside port, ${String(secondOut.srcPort)}. Two rows now share the one outside address ${OUTSIDE_ADDRESS}. The outside port is what tells the connections apart.`,
    'router',
    secondOut,
    5,
  );
  const reply = flow(
    SERVER_ADDRESS,
    WEB_PORT,
    OUTSIDE_ADDRESS,
    secondOut.srcPort,
  );
  add(
    `The server answers. Its reply is addressed to ${OUTSIDE_ADDRESS}:${String(secondOut.srcPort)} because that is the only address and port the server ever saw. The reply travels from ${text(reply)}.`,
    'outside',
    reply,
    6,
  );
  const back = natInbound(table, reply, 6);
  if (!back.ok) throw new Error('the reply has a row in the lesson example');
  table = back.table;
  add(
    `The router finds the row for outside port ${String(secondOut.srcPort)} and rewrites the destination back. The reply is delivered from ${text(back.flow)}: it reaches PC2, not PC1.`,
    'router',
    back.flow,
    6,
  );
  const stranger = flow(
    SERVER_ADDRESS,
    WEB_PORT,
    OUTSIDE_ADDRESS,
    STRANGER_PORT,
  );
  const refused = natInbound(table, stranger, 6);
  if (refused.ok) throw new Error('nobody holds that port in the example');
  add(
    `Now a packet arrives for ${OUTSIDE_ADDRESS}:${String(STRANGER_PORT)}, but no connection from inside used that port. The router has no row for it, so it does not know which computer it belongs to and drops it. That is a missing row, not a decision about the sender.`,
    'outside',
    stranger,
    6,
    'no row for this port',
  );
  const soon = 6 + 120;
  table = natExpire(table, soon);
  add(
    `Two minutes pass with no traffic. In this simulation an idle UDP row would be removed after 2 minutes, but these rows are TCP connections, which the simulation keeps for ${String(TCP_IDLE_SECONDS / 60)} minutes of silence. Both rows are still there.`,
    'router',
    null,
    soon,
  );
  const late = 6 + TCP_IDLE_SECONDS;
  table = natExpire(table, late);
  add(
    `Nothing is sent for 2 hours and 4 minutes. Both rows have timed out and the router has removed them. Their outside ports ${String(firstOut.srcPort)} and ${String(secondOut.srcPort)} are free for new connections.`,
    'router',
    null,
    late,
  );
  add(
    'In short: the router rewrote the source address and port on the way out, remembered each connection in a row, used the row to rewrite the destination on the way back, dropped what had no row, and forgot idle rows after a timeout. The timeouts here are values chosen for this simulation; real devices differ.',
    'router',
    null,
    late,
  );
  return steps;
}

export { NAT_KINDS, generateNatProblem } from './problems';
export { TRY_HOSTS, tryNat } from './tryNat';
export type { TryAction, TryHost, TryState } from './tryNat';

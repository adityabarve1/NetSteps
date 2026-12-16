// The try-it of lesson 3.6: three computers behind one router. Pure
// TypeScript: no React. Every row comes from the NAT engine (nat.ts); this
// file only turns a click into an engine call and the result into a sentence.
import { parseIPv4 } from '@/netcore/ipv4';
import {
  NAT_TIMEOUT_SECONDS,
  natExpire,
  natInbound,
  natOutbound,
} from '@/netcore/nat';
import type { FlowKey, NatEntry, NatProto } from '@/netcore/nat';
import { OUTSIDE_ADDRESS } from './labNet';

export type TryHost = 'PC1' | 'PC2' | 'PC3';

export type TryState = { table: NatEntry[]; now: number };

export type TryAction =
  | { kind: 'send'; host: TryHost; remote: string; proto?: NatProto }
  | { kind: 'reply'; row: number }
  | { kind: 'unsolicited'; port: number }
  | { kind: 'wait'; seconds: number };

/** The inside address of each computer. */
export const TRY_HOSTS: Readonly<Record<TryHost, string>> = {
  PC1: '192.168.1.10',
  PC2: '192.168.1.20',
  PC3: '192.168.1.30',
};

/** Every computer uses this inside port (or ICMP identifier), on purpose. */
const INSIDE_PORT = 51000;
/** The sender of the unsolicited packet: not a remote any row talked to. */
const STRANGER = '203.0.113.99';
const STRANGER_PORT = 443;

const PROTOS: readonly string[] = ['tcp', 'udp', 'icmp'];
const same = (state: TryState, summary: string) => ({ state, summary });

function hostAt(ip: string): string {
  const found = (Object.keys(TRY_HOSTS) as TryHost[]).find(
    (h) => TRY_HOSTS[h] === ip,
  );
  return found ?? ip;
}

function parseRemote(
  remote: string,
  proto: NatProto,
): { ip: string; port: number } | null {
  if (typeof (remote as unknown) !== 'string' || remote.length > 40)
    return null;
  const m = /^(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{1,5}))?$/.exec(remote.trim());
  if (m === null || parseIPv4(m[1] ?? '') === null) return null;
  if (proto === 'icmp') return { ip: m[1] ?? '', port: 0 };
  const port = Number(m[2]);
  if (m[2] === undefined || port < 1 || port > 65535) return null;
  return { ip: m[1] ?? '', port };
}

function send(
  state: TryState,
  action: Extract<TryAction, { kind: 'send' }>,
): { state: TryState; summary: string } {
  const proto = action.proto ?? 'tcp';
  if (!Object.hasOwn(TRY_HOSTS, action.host)) {
    throw new RangeError(`unknown computer ${JSON.stringify(action.host)}`);
  }
  if (!PROTOS.includes(proto)) {
    throw new RangeError(`unknown protocol ${JSON.stringify(proto)}`);
  }
  const remote = parseRemote(action.remote, proto);
  if (remote === null) {
    return same(
      state,
      'That remote is not a valid address and port. Nothing was sent.',
    );
  }
  const src = TRY_HOSTS[action.host];
  const f: FlowKey = {
    proto,
    srcIp: src,
    srcPort: INSIDE_PORT,
    dstIp: remote.ip,
    dstPort: remote.port,
  };
  const r = natOutbound(state.table, f, OUTSIDE_ADDRESS, state.now);
  if (!r.ok) {
    return same(
      state,
      'The router has no free outside port left, so it drops the packet.',
    );
  }
  const row = r.table.indexOf(r.entry) + 1;
  const pair = (a: string, p: number) =>
    proto === 'icmp' ? `${a} (id ${String(p)})` : `${a}:${String(p)}`;
  const where = `${action.host} sent from ${pair(src, INSIDE_PORT)} to ${remote.ip}${proto === 'icmp' ? '' : `:${String(remote.port)}`}.`;
  const rewritten = `The router rewrote the source to ${pair(OUTSIDE_ADDRESS, r.entry.outsidePort)}`;
  const summary = r.created
    ? `${where} The router made row ${String(row)}. ${rewritten}.`
    : `${where} This is the same connection as row ${String(row)}, so the router reused that row. ${rewritten}.`;
  return { state: { table: r.table, now: state.now }, summary };
}

function reply(
  state: TryState,
  row: number,
): { state: TryState; summary: string } {
  const entry = state.table[row - 1];
  if (!Number.isInteger(row) || entry === undefined) {
    return same(
      state,
      `There is no row ${String(row)} in the table. Send something first, then answer one of its rows.`,
    );
  }
  const r = natInbound(
    state.table,
    {
      proto: entry.proto,
      srcIp: entry.remoteIp,
      srcPort: entry.remotePort,
      dstIp: entry.outsideIp,
      dstPort: entry.outsidePort,
    },
    state.now,
  );
  if (!r.ok) return same(state, 'The router has no row for that reply.');
  return {
    state: { table: r.table, now: state.now },
    summary: `The reply came back to ${entry.outsideIp}:${String(entry.outsidePort)}. The router found row ${String(row)} and rewrote the destination to ${r.flow.dstIp}:${String(r.flow.dstPort)}. It is delivered to ${hostAt(r.flow.dstIp)}.`,
  };
}

function unsolicited(
  state: TryState,
  port: number,
): { state: TryState; summary: string } {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError('the port must be a whole number from 1 to 65535');
  }
  const f: FlowKey = {
    proto: 'tcp',
    srcIp: STRANGER,
    srcPort: STRANGER_PORT,
    dstIp: OUTSIDE_ADDRESS,
    dstPort: port,
  };
  const live = natExpire(state.table, state.now);
  const r = natInbound(live, f, state.now);
  const head = `A packet from ${STRANGER}:${String(STRANGER_PORT)} arrives for ${OUTSIDE_ADDRESS}:${String(port)}.`;
  if (r.ok) return same(state, `${head} It was accepted.`);
  const held = live.findIndex(
    (e) => e.outsidePort === port && e.proto === 'tcp',
  );
  if (held >= 0) {
    return same(
      state,
      `${head} Row ${String(held + 1)} uses that port, but this packet is not from the remote that row talked to. In this simulation a row accepts packets only from its own remote, so the packet is dropped. (Some real routers are less strict.)`,
    );
  }
  return same(
    state,
    `${head} Dropped: there is no row for port ${String(port)}. The router cannot tell which computer it is for. It is a missing row, not a judgement about the sender.`,
  );
}

function wait(
  state: TryState,
  seconds: number,
): { state: TryState; summary: string } {
  if (!Number.isSafeInteger(seconds) || seconds < 0) {
    throw new RangeError('a wait is a whole number of seconds, 0 or more');
  }
  const now = state.now + seconds;
  const table = natExpire(state.table, now);
  const gone = state.table.length - table.length;
  const rule = `In this simulation an idle row lasts ${String(NAT_TIMEOUT_SECONDS.icmp)} seconds for ping, ${String(NAT_TIMEOUT_SECONDS.udp)} for UDP and ${String(NAT_TIMEOUT_SECONDS.tcp)} for TCP.`;
  const what =
    gone === 0
      ? `No row timed out.`
      : `${String(gone)} ${gone === 1 ? 'row' : 'rows'} timed out and ${gone === 1 ? 'was' : 'were'} removed.`;
  return {
    state: { table, now },
    summary: `${String(seconds)} seconds passed. ${what} ${rule}`,
  };
}

/**
 * One click of the try-it. Never mutates `state`. Friendly summaries for
 * anything a learner can type or reach by clicking; the fixed selects can
 * only produce a bad host, protocol, port or wait through a coding mistake,
 * and those throw.
 * @throws RangeError for an unknown computer or protocol, a port outside 1
 *   to 65535, or a wait that is negative or not a whole number.
 */
export function tryNat(
  state: TryState,
  action: TryAction,
): { state: TryState; summary: string } {
  const live: TryState = {
    table: natExpire(state.table, state.now),
    now: state.now,
  };
  if (action.kind === 'send') return send(live, action);
  if (action.kind === 'reply') return reply(live, action.row);
  if (action.kind === 'unsolicited') return unsolicited(live, action.port);
  return wait(live, action.seconds);
}

// The pieces DHCP messages and DHCP state are made of: the frame of each
// message and the small updates of `LanState` the exchanges make. Pure
// TypeScript: no React, no clock, no randomness, no I/O.

import type { Binding, Lease } from '@/netcore/dhcp';
import type { ServerInfo } from '@/netcore/dhcpServers';
import { ETHERTYPE, ethernetFrame } from '@/netcore/frames';
import type { DhcpPayload, EthernetFrame } from '@/netcore/frames';
import { getOwn, withEntry } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import type { Run } from '@/netcore/lanResolve';

export const ANY = '0.0.0.0';
export const LIMITED_BROADCAST = '255.255.255.255';

function without<T>(
  record: Readonly<Record<string, T>>,
  key: string,
): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));
}

export function setLease(run: Run, id: string, lease: Lease | null): void {
  const { dhcpClients } = run.state;
  run.state = {
    ...run.state,
    dhcpClients:
      lease === null
        ? without(dhcpClients, id)
        : withEntry(dhcpClients, id, lease),
  };
}

export function setFallback(run: Run, id: string, on: boolean): void {
  run.state = withFallback(run.state, id, on);
}

function withFallback(state: LanState, id: string, on: boolean): LanState {
  const { dhcpFallback } = state;
  return {
    ...state,
    dhcpFallback: on
      ? withEntry<true>(dhcpFallback, id, true)
      : without(dhcpFallback, id),
  };
}

export function setBindings(
  run: Run,
  serverId: string,
  bindings: Binding[],
): void {
  run.state = {
    ...run.state,
    dhcpBindings: withEntry(run.state.dhcpBindings, serverId, bindings),
  };
}

export function bindingsOf(run: Run, serverId: string): readonly Binding[] {
  return getOwn(run.state.dhcpBindings, serverId) ?? [];
}

/** The client asked and got nothing (or lost its address): no lease, link-local from now on. */
export function giveUp(run: Run, id: string): void {
  setLease(run, id, null);
  setFallback(run, id, true);
}

/** `state` with the lease of client `id` ended: it now uses a link-local address. */
export function endLease(state: LanState, id: string): LanState {
  return withFallback(
    { ...state, dhcpClients: without(state.dhcpClients, id) },
    id,
    true,
  );
}

/** A transaction id: one per client, so two clients never share one. */
function xidOf(run: Run, id: string): number {
  return run.net.devices.findIndex((d) => d.id === id) + 1;
}

export type Fields = Omit<DhcpPayload, 'kind' | 'xid' | 'clientMac'>;

export function frameOf(
  run: Run,
  dstMac: string,
  srcMac: string,
  clientId: string,
  clientMac: string,
  fields: Fields,
): EthernetFrame {
  const payload: DhcpPayload = {
    kind: 'dhcp',
    xid: xidOf(run, clientId),
    clientMac,
    ...fields,
  };
  return ethernetFrame(dstMac, srcMac, ETHERTYPE.ipv4, payload);
}

/** The message a server sends: OFFER and ACK carry the settings, NAK nothing but the refusal. */
export function serverFields(
  info: ServerInfo,
  msg: 'offer' | 'ack' | 'nak',
  ip: string | undefined,
): Fields {
  const f: Fields = {
    msg,
    srcIp: info.ip,
    dstIp: ip ?? LIMITED_BROADCAST,
    serverId: info.ip,
  };
  if (msg === 'nak' || ip === undefined) return f;
  f.yiaddr = ip;
  f.mask = info.mask;
  f.leaseSeconds = info.config.leaseSeconds;
  if (info.config.gateway !== undefined) f.gateway = info.config.gateway;
  if (info.config.dns !== undefined) f.dns = info.config.dns;
  return f;
}

export function leaseFrom(info: ServerInfo, ip: string, now: number): Lease {
  const lease: Lease = {
    ip,
    mask: info.mask,
    serverIp: info.ip,
    serverId: info.id,
    leaseSeconds: info.config.leaseSeconds,
    acquiredAt: now,
  };
  if (info.config.gateway !== undefined) lease.gateway = info.config.gateway;
  if (info.config.dns !== undefined) lease.dns = info.config.dns;
  return lease;
}

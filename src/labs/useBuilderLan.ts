import { useState } from 'react';
import { advanceLan } from '@/netcore/dhcpEngine';
import { emptyLanState, reconcileLan, type LanState } from '@/netcore/lan';
import type { Network } from '@/netcore/network';

/**
 * The builder's LAN state (MAC tables, ARP caches, NAT tables, DHCP leases,
 * clock). It is stored raw and reconciled with the network during render, so a
 * table forgets cables that are gone. The reconciled value is stored back (an
 * update during render, guarded so it settles at once) so a removed row cannot
 * return when the cable is plugged in again.
 */
export function useBuilderLan(net: Network) {
  const [raw, setLan] = useState(emptyLanState);
  const lan = reconcileLan(net, raw);
  if (lan !== raw) setLan(lan);
  return {
    lan,
    setLan: (next: LanState) => {
      setLan(next);
    },
    wait: (seconds: number) => {
      // advanceLan also renews and ends DHCP leases; with none it ages tables like advanceClock
      setLan(advanceLan(net, lan, seconds));
    },
    // "Clear all tables" forgets what was learned (MAC tables, ARP caches, NAT
    // entries) but keeps the time (a real device does not travel back in time)
    // and the DHCP leases (an agreement, ended by releasing it, not a cache).
    clear: () => {
      setLan({ ...lan, macTables: {}, arpCaches: {}, natTables: {} });
    },
  };
}

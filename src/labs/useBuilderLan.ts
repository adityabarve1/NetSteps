import { useState } from 'react';
import {
  advanceClock,
  emptyLanState,
  reconcileLan,
  type LanState,
} from '@/netcore/lan';
import type { Network } from '@/netcore/network';

/**
 * The builder's LAN state (MAC tables, ARP caches, clock). It is stored raw and
 * reconciled with the network during render, so a table forgets cables that are
 * gone. The reconciled value is stored back (an update during render, guarded
 * so it settles at once) so a removed row cannot return when the cable is
 * plugged in again.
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
      setLan(advanceClock(lan, seconds));
    },
    clear: () => {
      setLan(emptyLanState());
    },
  };
}

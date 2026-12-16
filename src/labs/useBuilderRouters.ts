import type { Dispatch } from 'react';
import type { BuilderAction } from '@/labs/builderReducer';
import type { RouterAction } from '@/labs/builderRouter';
import type { DhcpClientView } from '@/labs/DevicePanel';
import { leaseLine } from '@/labs/routerText';
import { getOwn } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lan';
import type { Device } from '@/netcore/network';

/**
 * The router and DHCP wiring of the network builder: how a panel's change
 * becomes a reducer action, and what the "Obtain an address automatically"
 * box of a computer or server shows. Plain functions over the state the
 * builder already holds, so `BuilderLab` stays small.
 */
export function useBuilderRouters(
  lan: LanState,
  dispatch: Dispatch<BuilderAction>,
) {
  return {
    onRouterChange: (action: RouterAction) => {
      dispatch(action);
    },
    /** The checkbox and lease line for a computer or server; `undefined` for any other device. */
    dhcpClient: (device: Device): DhcpClientView | undefined => {
      if (device.kind !== 'pc' && device.kind !== 'server') return undefined;
      const lease = getOwn(lan.dhcpClients, device.id);
      return {
        enabled: device.dhcp === true,
        leaseText: lease === undefined ? null : leaseLine(lease, lan.now),
        onToggle: (enabled) => {
          dispatch({ type: 'setDhcpClient', deviceId: device.id, enabled });
        },
      };
    },
  };
}

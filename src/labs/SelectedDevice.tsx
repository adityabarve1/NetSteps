import type { Dispatch } from 'react';
import type { BuilderAction } from '@/labs/builderReducer';
import { DevicePanel, type PanelCable } from '@/labs/DevicePanel';
import { DhcpServerFields } from '@/labs/DhcpServerFields';
import { RouterPanel } from '@/labs/RouterPanel';
import { useBuilderRouters } from '@/labs/useBuilderRouters';
import type { LanState } from '@/netcore/lan';
import type { Device, Network } from '@/netcore/network';

type SelectedDeviceProps = {
  net: Network;
  lan: LanState;
  dispatch: Dispatch<BuilderAction>;
  device: Device;
  cables: PanelCable[];
  connecting: boolean;
  terminalOpen: boolean;
  onStartConnect: () => void;
  onCancelConnect: () => void;
  onRemoveCable: (linkId: string) => void;
  onRemoveDevice: () => void;
  onToggleTerminal: () => void;
};

/**
 * Everything the side column shows for the selected device: its settings card
 * and, for a router, the router settings; for a server, its DHCP server section.
 */
export function SelectedDevice({
  net,
  lan,
  dispatch,
  device,
  cables,
  connecting,
  terminalOpen,
  onStartConnect,
  onCancelConnect,
  onRemoveCable,
  onRemoveDevice,
  onToggleTerminal,
}: SelectedDeviceProps) {
  const { onRouterChange, dhcpClient } = useBuilderRouters(lan, dispatch);
  return (
    <>
      <DevicePanel
        key={device.id}
        device={device}
        cables={cables}
        connecting={connecting}
        terminalOpen={terminalOpen}
        onConfig={(ip, mask, gateway) => {
          dispatch({ type: 'setConfig', id: device.id, ip, mask, gateway });
        }}
        onStartConnect={onStartConnect}
        onCancelConnect={onCancelConnect}
        onRemoveCable={onRemoveCable}
        onRemoveDevice={onRemoveDevice}
        onToggleTerminal={onToggleTerminal}
        dhcpClient={dhcpClient(device)}
        extra={
          device.kind === 'server' ? (
            <DhcpServerFields
              net={net}
              device={device}
              onChange={(dhcp) => {
                onRouterChange({
                  type: 'setDhcpServer',
                  deviceId: device.id,
                  dhcp,
                });
              }}
            />
          ) : undefined
        }
      />
      {device.kind === 'router' ? (
        <RouterPanel
          key={`router-${device.id}`}
          net={net}
          router={device}
          onChange={onRouterChange}
        />
      ) : null}
    </>
  );
}

import type { ReactNode } from 'react';
import { KIND_NAME } from '@/labs/builderText';
import { PanelField } from '@/labs/PanelField';
import { cx } from '@/lib/cx';
import { parseIPv4, parseMask } from '@/netcore/ipv4';
import { formatMac } from '@/netcore/mac';
import type { Device } from '@/netcore/network';
import styles from './BuilderLab.module.css';

export type PanelCable = { id: string; otherName: string };

/** The "Obtain an address automatically" checkbox of a computer or server. */
export type DhcpClientView = {
  enabled: boolean;
  /** "192.168.1.100 from 192.168.1.1, 8 min left", or null when there is no lease. */
  leaseText: string | null;
  onToggle: (enabled: boolean) => void;
};

type DevicePanelProps = {
  device: Device;
  cables: PanelCable[];
  connecting: boolean;
  terminalOpen: boolean;
  onConfig: (ip: string, mask: string, gateway: string) => void;
  onStartConnect: () => void;
  onCancelConnect: () => void;
  onRemoveCable: (linkId: string) => void;
  onRemoveDevice: () => void;
  onToggleTerminal: () => void;
  /** Computers and servers only. */
  dhcpClient?: DhcpClientView;
  /** More settings under the address boxes (a server's DHCP server section). */
  extra?: ReactNode;
};

/** The MAC the way Windows prints it, or null when the device has none (or a bad one). */
function macLine(mac: string | undefined): string | null {
  if (mac === undefined) return null;
  try {
    return formatMac(mac, 'windows');
  } catch {
    return null;
  }
}

/** Settings for the selected device: address, cables, terminal and removal. */
export function DevicePanel({
  device,
  cables,
  connecting,
  terminalOpen,
  onConfig,
  onStartConnect,
  onCancelConnect,
  onRemoveCable,
  onRemoveDevice,
  onToggleTerminal,
  dhcpClient,
  extra,
}: DevicePanelProps) {
  const ip = device.ip ?? '';
  const mask = device.mask ?? '';
  const gateway = device.gateway ?? '';
  const isSwitch = device.kind === 'switch';
  const isRouter = device.kind === 'router';
  const macText = macLine(device.mac);
  const automatic = dhcpClient?.enabled === true;
  return (
    <section className={styles.card} aria-label={`Settings for ${device.name}`}>
      <h3 className={styles.cardTitle}>
        {device.name}{' '}
        <span className={styles.kind}>({KIND_NAME[device.kind]})</span>
      </h3>
      <p className={styles.note}>
        Change its settings here, connect it to another device, or remove it.
      </p>
      {isSwitch ? (
        <p className={styles.note}>
          A switch has no address of its own. It passes traffic between the
          devices cabled to it.
        </p>
      ) : isRouter ? (
        <p className={styles.note}>
          A router has one address for each cabled interface. Set them in the
          router settings below.
        </p>
      ) : (
        <>
          {macText === null ? null : (
            <p className={styles.note}>{`MAC address ${macText}`}</p>
          )}
          {dhcpClient === undefined ? null : (
            <div className={styles.field}>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={dhcpClient.enabled}
                  onChange={(event) => {
                    dhcpClient.onToggle(event.target.checked);
                  }}
                />
                Obtain an address automatically (DHCP)
              </label>
              {automatic ? (
                <p className={styles.note}>
                  {dhcpClient.leaseText === null
                    ? 'Address from DHCP: none yet. Ask for one in the terminal.'
                    : `Address from DHCP: ${dhcpClient.leaseText}`}
                </p>
              ) : null}
            </div>
          )}
          <PanelField
            label="IP address"
            value={ip}
            example="192.168.1.10"
            invalidHint="That is not a valid IPv4 address yet. Use four numbers from 0 to 255 with dots between them."
            valid={(v) => parseIPv4(v) !== null}
            disabled={automatic}
            onChange={(v) => {
              onConfig(v, mask, gateway);
            }}
          />
          <PanelField
            label="Subnet mask"
            value={mask}
            example="255.255.255.0 or /24"
            invalidHint="That is not a valid subnet mask yet. Try 255.255.255.0 or /24."
            valid={(v) => parseMask(v) !== null}
            disabled={automatic}
            onChange={(v) => {
              onConfig(ip, v, gateway);
            }}
          />
          <PanelField
            label="Gateway (optional)"
            value={gateway}
            example="192.168.1.1"
            invalidHint="That is not a valid IPv4 address yet. Use four numbers from 0 to 255 with dots between them."
            valid={(v) => parseIPv4(v) !== null}
            disabled={automatic}
            onChange={(v) => {
              onConfig(ip, mask, v);
            }}
          />
        </>
      )}
      {extra}

      <div className={styles.buttons}>
        {connecting ? (
          <button
            type="button"
            className={styles.button}
            onClick={onCancelConnect}
          >
            Cancel connecting
          </button>
        ) : (
          <button
            type="button"
            className={styles.button}
            onClick={onStartConnect}
          >
            {`Connect ${device.name} to another device`}
          </button>
        )}
        {isSwitch || isRouter ? null : (
          <button
            type="button"
            className={styles.button}
            aria-expanded={terminalOpen}
            onClick={onToggleTerminal}
          >
            {terminalOpen ? 'Close terminal' : 'Open terminal'}
          </button>
        )}
      </div>

      {cables.length > 0 ? (
        <ul className={styles.cableList}>
          {cables.map((cable) => (
            <li key={cable.id}>
              <button
                type="button"
                className={styles.button}
                onClick={() => {
                  onRemoveCable(cable.id);
                }}
              >
                {`Remove cable to ${cable.otherName}`}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <button
        type="button"
        className={cx(styles.button, styles.danger)}
        onClick={onRemoveDevice}
      >
        Remove device
      </button>
    </section>
  );
}

import type { RouterAction } from '@/labs/builderRouter';
import { DhcpServerFields } from '@/labs/DhcpServerFields';
import { PanelField } from '@/labs/PanelField';
import { RouterNat } from '@/labs/RouterNat';
import { RouterRoutes } from '@/labs/RouterRoutes';
import { ifaceCaption } from '@/labs/routerText';
import { parseIPv4, parseMask } from '@/netcore/ipv4';
import { formatMac } from '@/netcore/mac';
import { routerCablesOf, type Device, type Network } from '@/netcore/network';
import buttons from './BuilderLab.module.css';
import styles from './RouterPanel.module.css';

type RouterPanelProps = {
  net: Network;
  router: Device;
  onChange: (action: RouterAction) => void;
};

function windowsMac(mac: string): string {
  try {
    return formatMac(mac, 'windows');
  } catch {
    return mac;
  }
}

/**
 * The settings of a router: one box per interface with a cable or a setting,
 * its static routes, NAT, ping replies and DHCP server. Every change goes out
 * as a `RouterAction`; the builder reducer decides what is kept.
 */
export function RouterPanel({ net, router, onChange }: RouterPanelProps) {
  const cabled = routerCablesOf(net, router.id);
  const nameOf = (id: string) => net.devices.find((d) => d.id === id)?.name;
  const faces = [...(router.interfaces ?? [])]
    .filter(
      (i) =>
        cabled.some((c) => c.port === i.port) ||
        i.ip !== undefined ||
        i.mask !== undefined,
    )
    .sort((a, b) => a.port - b.port);

  return (
    <section
      className={buttons.card}
      aria-label={`Router settings for ${router.name}`}
    >
      <h3
        className={buttons.cardTitle}
      >{`Router settings for ${router.name}`}</h3>
      {faces.length === 0 ? (
        <p className={buttons.note}>
          This router has no interfaces yet. Cable it to a device and each cable
          becomes an interface you can give an address.
        </p>
      ) : null}
      {faces.map((face) => {
        const cable = cabled.find((c) => c.port === face.port);
        const caption = ifaceCaption(
          face.port,
          cable === undefined ? undefined : nameOf(cable.neighborId),
        );
        const ip = face.ip ?? '';
        const mask = face.mask ?? '';
        return (
          <fieldset key={face.port} className={styles.section}>
            <legend className={styles.legend}>{caption}</legend>
            <p
              className={buttons.note}
            >{`MAC address ${windowsMac(face.mac)}`}</p>
            <div className={styles.fields}>
              <PanelField
                label="IP address"
                value={ip}
                example="192.168.1.1"
                invalidHint="That is not a valid IPv4 address yet. Use four numbers from 0 to 255 with dots between them."
                valid={(v) => parseIPv4(v) !== null}
                onChange={(v) => {
                  onChange({
                    type: 'setInterface',
                    deviceId: router.id,
                    port: face.port,
                    settings: { ip: v },
                  });
                }}
              />
              <PanelField
                label="Subnet mask"
                value={mask}
                example="255.255.255.0 or /24"
                invalidHint="That is not a valid subnet mask yet. Try 255.255.255.0 or /24."
                valid={(v) => parseMask(v) !== null}
                onChange={(v) => {
                  onChange({
                    type: 'setInterface',
                    deviceId: router.id,
                    port: face.port,
                    settings: { mask: v },
                  });
                }}
              />
            </div>
          </fieldset>
        );
      })}

      <RouterRoutes net={net} router={router} onChange={onChange} />
      <RouterNat net={net} router={router} onChange={onChange} />

      <label className={buttons.check}>
        <input
          type="checkbox"
          checked={router.icmp !== false}
          onChange={(event) => {
            onChange({
              type: 'setIcmp',
              deviceId: router.id,
              enabled: event.target.checked,
            });
          }}
        />
        Reply to ping and traceroute
      </label>

      <DhcpServerFields
        net={net}
        device={router}
        onChange={(dhcp) => {
          onChange({ type: 'setDhcpServer', deviceId: router.id, dhcp });
        }}
      />
    </section>
  );
}

import { TerminalLab } from '@/labs/TerminalLab';
import type { LanState } from '@/netcore/lan';
import type { Device, Network } from '@/netcore/network';
import type { TerminalOs } from '@/netcore/terminal';
import styles from './BuilderLab.module.css';

type BuilderTerminalProps = {
  net: Network;
  device: Device;
  os: TerminalOs;
  lan: LanState;
  onLanChange: (lan: LanState) => void;
};

/** The terminal card under the builder, bound to one computer or server. */
export function BuilderTerminal({
  net,
  device,
  os,
  lan,
  onLanChange,
}: BuilderTerminalProps) {
  return (
    <section className={styles.card} aria-label={`Terminal on ${device.name}`}>
      <h3 className={styles.cardTitle}>Terminal on {device.name}</h3>
      {/* The terminal stays bound to its device: the key remounts it when
          another device is opened, so its scrollback is discarded. */}
      <TerminalLab
        key={device.id}
        net={net}
        hostId={device.id}
        os={os}
        lan={lan}
        onLanChange={onLanChange}
      />
    </section>
  );
}

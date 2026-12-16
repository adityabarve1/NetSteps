import { useId, useState } from 'react';
import { canSetNat, type RouterAction } from '@/labs/builderRouter';
import { ifaceCaption } from '@/labs/routerText';
import { routerCablesOf, type Device, type Network } from '@/netcore/network';
import type { NatConfig } from '@/netcore/routerModel';
import buttons from './BuilderLab.module.css';
import styles from './RouterPanel.module.css';

type RouterNatProps = {
  net: Network;
  router: Device;
  onChange: (action: RouterAction) => void;
};

const NEEDS_TWO =
  'Network address translation needs two cabled interfaces, one inside and one outside. Cable this router to two devices first.';

type SideSelectProps = {
  id: string;
  label: string;
  value: number;
  ports: readonly { port: number; caption: string }[];
  describedBy: string | undefined;
  onPick: (port: number) => void;
};

function SideSelect({
  id,
  label,
  value,
  ports,
  describedBy,
  onPick,
}: SideSelectProps) {
  return (
    <div className={styles.select}>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={String(value)}
        aria-describedby={describedBy}
        onChange={(event) => {
          onPick(Number(event.target.value));
        }}
      >
        {ports.map((p) => (
          <option key={p.port} value={String(p.port)}>
            {p.caption}
          </option>
        ))}
      </select>
    </div>
  );
}

/** The "Network address translation" section: a checkbox and the inside and outside interface. */
export function RouterNat({ net, router, onChange }: RouterNatProps) {
  const base = useId();
  const [message, setMessage] = useState<string | null>(null);
  const cabled = routerCablesOf(net, router.id);
  const nameOf = (id: string) => net.devices.find((d) => d.id === id)?.name;
  const nat = router.nat;
  // A port the setting already uses stays listed even after its cable is pulled.
  const listed = [...cabled.map((c) => c.port)];
  for (const used of [nat?.insidePort, nat?.outsidePort]) {
    if (used !== undefined && !listed.includes(used)) listed.push(used);
  }
  const ports = listed
    .sort((a, b) => a - b)
    .map((port) => ({
      port,
      caption: ifaceCaption(
        port,
        nameOf(cabled.find((c) => c.port === port)?.neighborId ?? ''),
      ),
    }));
  const messageId = `${base}-message`;
  const describedBy = message === null ? undefined : messageId;

  function change(next: NatConfig) {
    const why = canSetNat(net, router.id, next);
    setMessage(why);
    if (why === null)
      onChange({ type: 'setNat', deviceId: router.id, nat: next });
  }

  return (
    <section className={styles.section} aria-labelledby={`${base}-title`}>
      <h4 id={`${base}-title`} className={styles.sectionTitle}>
        Network address translation
      </h4>
      <label className={buttons.check}>
        <input
          type="checkbox"
          checked={nat !== undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            if (!event.target.checked) {
              setMessage(null);
              onChange({ type: 'setNat', deviceId: router.id, nat: null });
              return;
            }
            const [inside, outside] = cabled;
            if (inside === undefined || outside === undefined) {
              setMessage(NEEDS_TWO);
              return;
            }
            change({ insidePort: inside.port, outsidePort: outside.port });
          }}
        />
        Translate private addresses (NAT)
      </label>
      {nat === undefined ? null : (
        <div className={styles.fields}>
          <SideSelect
            id={`${base}-inside`}
            label="Inside interface"
            value={nat.insidePort}
            ports={ports}
            describedBy={describedBy}
            onPick={(port) => {
              // The port the other side uses swaps the two sides.
              change({
                insidePort: port,
                outsidePort:
                  port === nat.outsidePort ? nat.insidePort : nat.outsidePort,
              });
            }}
          />
          <SideSelect
            id={`${base}-outside`}
            label="Outside interface"
            value={nat.outsidePort}
            ports={ports}
            describedBy={describedBy}
            onPick={(port) => {
              change({
                insidePort:
                  port === nat.insidePort ? nat.outsidePort : nat.insidePort,
                outsidePort: port,
              });
            }}
          />
        </div>
      )}
      {message === null ? null : (
        <p id={messageId} className={buttons.fieldError}>
          {message}
        </p>
      )}
    </section>
  );
}

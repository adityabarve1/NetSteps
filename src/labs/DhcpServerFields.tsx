import { useEffect, useId, useState } from 'react';
import { canSetDhcpServer } from '@/labs/builderRouter';
import { PanelField } from '@/labs/PanelField';
import { draftToConfig, ifaceCaption, type DhcpDraft } from '@/labs/routerText';
import { parseIPv4 } from '@/netcore/ipv4';
import { ifacesOf, type Device, type Network } from '@/netcore/network';
import {
  DEFAULT_LEASE_SECONDS,
  type DhcpServerConfig,
} from '@/netcore/routerModel';
import buttons from './BuilderLab.module.css';
import styles from './RouterPanel.module.css';

type DhcpServerFieldsProps = {
  net: Network;
  /** A router (serves one interface) or a server (serves its own address). */
  device: Device;
  onChange: (dhcp: DhcpServerConfig | null) => void;
};

const addressHint =
  'That is not a valid IPv4 address yet. Use four numbers from 0 to 255 with dots between them.';

function startingDraft(net: Network, device: Device): DhcpDraft {
  const saved = device.dhcpServer;
  if (saved !== undefined) {
    return {
      port: saved.port,
      poolStart: saved.poolStart,
      poolEnd: saved.poolEnd,
      gateway: saved.gateway ?? '',
      dns: saved.dns ?? '',
      lease: String(saved.leaseSeconds),
    };
  }
  const faces = device.kind === 'router' ? ifacesOf(net, device.id) : [];
  const first = faces.find((f) => f.ip !== undefined) ?? faces[0];
  return {
    port: first?.port,
    poolStart: '',
    poolEnd: '',
    gateway: first?.ip ?? device.ip ?? '',
    dns: first?.ip ?? device.ip ?? '',
    lease: String(DEFAULT_LEASE_SECONDS),
  };
}

/**
 * The "DHCP server" section of a router or server. The boxes keep what was
 * typed; the setting reaches the network only while the validator accepts it,
 * and a setting that stops being valid is switched off so a lab never reads a
 * half-typed pool.
 */
export function DhcpServerFields({
  net,
  device,
  onChange,
}: DhcpServerFieldsProps) {
  const base = useId();
  const [open, setOpen] = useState(device.dhcpServer !== undefined);
  const [draft, setDraft] = useState(() => startingDraft(net, device));
  const isRouter = device.kind === 'router';
  const faces = isRouter ? ifacesOf(net, device.id) : [];
  const problemId = `${base}-problem`;
  const problem = open
    ? canSetDhcpServer(net, device.id, draftToConfig(draft))
    : null;
  const nameOf = (id: string) => net.devices.find((d) => d.id === id)?.name;

  // The draft can become valid (or stop being valid) because another setting
  // changed, such as the port's address. Keep the network in step with what the
  // panel says. The reducer ignores a repeat, so this cannot loop.
  const saved = device.dhcpServer;
  useEffect(() => {
    if (!open) return;
    if (problem === null) {
      if (saved === undefined) onChange(draftToConfig(draft));
    } else if (saved !== undefined) onChange(null);
  }, [open, problem, saved, draft, onChange]);

  // A port the setting uses stays listed even after its cable is pulled.
  const ports = faces.map((f) => ({
    port: f.port,
    caption: ifaceCaption(f.port, nameOf(f.neighborId)),
  }));
  if (draft.port !== undefined && !ports.some((p) => p.port === draft.port)) {
    ports.push({
      port: draft.port,
      caption: ifaceCaption(draft.port, undefined),
    });
    ports.sort((a, b) => a.port - b.port);
  }

  function apply(next: DhcpDraft) {
    setDraft(next);
    const config = draftToConfig(next);
    if (canSetDhcpServer(net, device.id, config) === null) onChange(config);
    else if (device.dhcpServer !== undefined) onChange(null);
  }

  const edit =
    (key: 'poolStart' | 'poolEnd' | 'gateway' | 'dns' | 'lease') =>
    (value: string) => {
      apply({ ...draft, [key]: value });
    };
  const describedBy = problem === null ? undefined : problemId;

  return (
    <section className={styles.section} aria-labelledby={`${base}-title`}>
      <h4 id={`${base}-title`} className={styles.sectionTitle}>
        DHCP server
      </h4>
      <label className={buttons.check}>
        <input
          type="checkbox"
          checked={open}
          aria-describedby={describedBy}
          onChange={(event) => {
            const on = event.target.checked;
            setOpen(on);
            // A pool nobody has typed yet starts from the interface's address as it is now.
            if (on) {
              apply(
                draft.poolStart === '' && draft.poolEnd === ''
                  ? startingDraft(net, device)
                  : draft,
              );
            } else if (device.dhcpServer !== undefined) onChange(null);
          }}
        />
        Hand out addresses (DHCP server)
      </label>
      {open ? (
        <>
          {isRouter ? (
            <div className={styles.select}>
              <label htmlFor={`${base}-port`}>
                Interface that hands them out
              </label>
              <select
                id={`${base}-port`}
                value={draft.port === undefined ? '' : String(draft.port)}
                aria-describedby={describedBy}
                onChange={(event) => {
                  const port = Number(event.target.value);
                  apply({
                    ...draft,
                    port: Number.isInteger(port) && port > 0 ? port : undefined,
                  });
                }}
              >
                {draft.port === undefined ? (
                  <option value="">Choose an interface</option>
                ) : null}
                {ports.map((p) => (
                  <option key={p.port} value={String(p.port)}>
                    {p.caption}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className={styles.fields}>
            <PanelField
              label="Pool start"
              value={draft.poolStart}
              example="192.168.1.100"
              invalidHint={addressHint}
              valid={(v) => parseIPv4(v.trim()) !== null}
              describedBy={describedBy}
              onChange={edit('poolStart')}
            />
            <PanelField
              label="Pool end"
              value={draft.poolEnd}
              example="192.168.1.199"
              invalidHint={addressHint}
              valid={(v) => parseIPv4(v.trim()) !== null}
              describedBy={describedBy}
              onChange={edit('poolEnd')}
            />
            <PanelField
              label="Gateway to hand out"
              value={draft.gateway}
              example="192.168.1.1"
              invalidHint={addressHint}
              valid={(v) => parseIPv4(v.trim()) !== null}
              describedBy={describedBy}
              onChange={edit('gateway')}
            />
            <PanelField
              label="DNS server to hand out"
              value={draft.dns}
              example="192.168.1.1"
              invalidHint={addressHint}
              valid={(v) => parseIPv4(v.trim()) !== null}
              describedBy={describedBy}
              onChange={edit('dns')}
            />
            <PanelField
              label="Lease length (seconds)"
              value={draft.lease}
              example="600"
              invalidHint="The lease is a whole number of seconds."
              valid={(v) => /^\s*\d+\s*$/.test(v)}
              describedBy={describedBy}
              onChange={edit('lease')}
            />
          </div>
          {problem === null ? (
            <p className={buttons.note}>
              The DHCP server is on. Computers set to obtain an address
              automatically can now ask for one.
            </p>
          ) : (
            <p id={problemId} className={buttons.fieldError}>
              {`${problem} The DHCP server stays off until this is fixed.`}
            </p>
          )}
        </>
      ) : null}
    </section>
  );
}

// Words for the ARP simulation, as pure functions: no React.
import type { FrameTrace } from '@/netcore/lan';
import { macForIndex } from '@/netcore/mac';
import type { MacTable } from '@/netcore/switching';
import { COMPUTER_NAMES, type ComputerId } from './logic';

export const IDS: readonly ComputerId[] = ['pc1', 'pc2', 'pc3'];
export type Word = 'sends' | 'gets it' | 'hears it' | 'hears nothing' | '';

export const nameOfMac = (mac: string): string => {
  const at = IDS.findIndex((_, i) => macForIndex(i + 1) === mac);
  return at < 0 ? mac : COMPUTER_NAMES[IDS[at] ?? 'pc1'];
};

function senderOf(trace: FrameTrace): ComputerId | null {
  return IDS.find((id) => id === trace.hops[0]?.device) ?? null;
}

export function wordFor(trace: FrameTrace | null, id: ComputerId): Word {
  if (trace === null) return '';
  if (senderOf(trace) === id) return 'sends';
  if (!trace.deliveredTo.includes(id)) return 'hears nothing';
  return trace.frame.payload.kind === 'arp' &&
    trace.frame.dst === 'ff:ff:ff:ff:ff:ff'
    ? 'hears it'
    : 'gets it';
}

/** One sentence about the frame on the wire. */
export function frameText(trace: FrameTrace | null): string {
  if (trace === null) return 'No frame is being sent.';
  const { frame } = trace;
  const from = nameOfMac(frame.src);
  const to =
    frame.dst === 'ff:ff:ff:ff:ff:ff'
      ? 'everyone (broadcast)'
      : nameOfMac(frame.dst);
  const { payload } = frame;
  // This lesson only ever sends ARP and echo; other payloads get a generic name.
  let kind = `IP ${payload.kind}`;
  if (payload.kind === 'arp') kind = `ARP ${payload.op}`;
  else if (payload.kind === 'icmp-echo') kind = `Echo ${payload.op}`;
  return `${kind} from ${from} to ${to}.`;
}

/** One sentence about what Switch1 has learned. */
export function tableText(table: MacTable): string {
  if (table.length === 0) return 'Switch1’s MAC table is empty.';
  const rows = table.map(
    (e) => `${nameOfMac(e.mac)} on port ${String(e.port)}`,
  );
  return `Switch1 has learned ${rows.join(' and ')}.`;
}

// Goals of the lab "Fill a switch table". Pure TypeScript: no React.
//
// Every goal is about the lab's own devices, found by name (ignoring case, like
// `canPing`): PC1, PC2, PC3 and Switch1. The table goal uses the shared
// `switchLearned` (MAC and port, never IP, and only while the row is fresh)
// and the ping goal uses `canPing`, never a raw `ping`. So extra devices
// elsewhere on the canvas, a direct cable, a moved cable or an expired table
// cannot tick a goal.

import { canPing, switchLearned, type LabTask } from '@/labs/labTasks';
import type { Device, Network } from '@/netcore/network';

const SWITCH = 'Switch1';
const PCS = ['PC1', 'PC2', 'PC3'] as const;

function listOf<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function named(net: Network, name: string): Device | undefined {
  const wanted = name.toLowerCase();
  return listOf<Device>((net as Network | undefined)?.devices).find(
    (d) => typeof d.name === 'string' && d.name.toLowerCase() === wanted,
  );
}

/**
 * Goal 1: PC1, PC2 and PC3 each have exactly one cable, and it ends on
 * Switch1 (a real switch, not a computer with the same name).
 */
export function pcsCabledToSwitch(net: Network): boolean {
  const sw = named(net, SWITCH);
  if (sw?.kind !== 'switch') return false;
  const links = listOf<Network['links'][number]>(
    (net as Network | undefined)?.links,
  );
  return PCS.every((name) => {
    const pc = named(net, name);
    if (pc?.kind !== 'pc') return false;
    const own = links.filter((l) => l.a === pc.id || l.b === pc.id);
    const [only] = own;
    return (
      own.length === 1 &&
      only !== undefined &&
      (only.a === sw.id || only.b === sw.id)
    );
  });
}

/**
 * True when no other device shares the address of the device called `name`.
 * `canPing` follows paths, so on its own it would still accept two computers
 * with the same address; this goal wants the clash gone.
 */
function hasOwnAddress(net: Network, name: string): boolean {
  const device = named(net, name);
  if (device?.ip === undefined || device.ip === '') return false;
  const same = listOf<Device>((net as Network | undefined)?.devices).filter(
    (d) => d.ip === device.ip,
  );
  return same.length === 1;
}

/** The three goals of the lab, in the order the learner sees them. */
export function switchLabTasks(): LabTask[] {
  return [
    {
      id: 'pcs-cabled-to-switch1',
      description: 'PC1, PC2 and PC3 are each cabled to Switch1',
      check: pcsCabledToSwitch,
    },
    {
      id: 'switch1-learned-all',
      description:
        'Switch1’s MAC table shows PC1, PC2 and PC3, each on the port of its own cable',
      check: (net, lan) =>
        PCS.every((name) => switchLearned(net, lan, SWITCH, name)),
    },
    {
      id: 'pc1-pc3-can-ping',
      description: 'PC1 can ping PC3 and PC3 can ping PC1',
      check: (net) =>
        hasOwnAddress(net, 'PC1') &&
        hasOwnAddress(net, 'PC3') &&
        canPing(net, 'PC1', 'PC3') &&
        canPing(net, 'PC3', 'PC1'),
    },
  ];
}

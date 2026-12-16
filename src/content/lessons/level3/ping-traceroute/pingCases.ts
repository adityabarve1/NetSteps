// The ping failures of section 2, produced by the practice terminal on the
// lesson network with one thing changed each time. Pure TypeScript: no React.
import { runCommand } from '@/netcore/terminal';
import type { Network } from '@/netcore/network';
import { TARGET, TRACE_NET, traceNet } from './labNet';
import { firstLine } from './tryPing';

export type PingCase = {
  id: 'healthy' | 'own-address' | 'router-net' | 'expired' | 'timeout';
  /** What was changed. */
  cause: string;
  /** Who made the answer, in plain words. */
  sender: string;
  windows: string;
  unix: string;
};

const wrongGateway: Network = {
  ...TRACE_NET,
  devices: TRACE_NET.devices.map((d) =>
    d.id === 'pc1' ? { ...d, gateway: '192.168.1.254' } : d,
  ),
};

type Spec = Omit<PingCase, 'windows' | 'unix'> & {
  net: Network;
  /** The ping command with the flag of each system. */
  windows: string;
  unix: string;
};

const SPECS: Spec[] = [
  {
    id: 'healthy',
    cause: 'Nothing is wrong',
    sender: 'PC2, the target',
    net: TRACE_NET,
    windows: `ping ${TARGET}`,
    unix: `ping ${TARGET}`,
  },
  {
    id: 'own-address',
    cause: "PC1's gateway is 192.168.1.254 and nobody owns that address",
    sender: 'PC1 itself',
    net: wrongGateway,
    windows: `ping ${TARGET}`,
    unix: `ping ${TARGET}`,
  },
  {
    id: 'router-net',
    cause: 'R1 has no row for the network of the target (172.16.0.9 here)',
    sender: 'R1, a router on the way',
    net: TRACE_NET,
    windows: 'ping 172.16.0.9',
    unix: 'ping 172.16.0.9',
  },
  {
    id: 'expired',
    cause: 'The TTL is 1, so R1 must drop the packet',
    sender: 'R1, a router on the way',
    net: TRACE_NET,
    windows: `ping -i 1 ${TARGET}`,
    unix: `ping -t 1 ${TARGET}`,
  },
  {
    id: 'timeout',
    cause: 'R2 has no row for the way back to PC1',
    sender: 'nobody',
    net: traceNet({ brokenReturn: true }),
    windows: `ping ${TARGET}`,
    unix: `ping ${TARGET}`,
  },
];

/** The five cases, each with the first answer line of `ping` on Windows and on Linux. */
export function pingCases(): PingCase[] {
  return SPECS.map((s) => ({
    id: s.id,
    cause: s.cause,
    sender: s.sender,
    windows: firstLine(
      runCommand(s.net, 'pc1', s.windows, 'windows').lines,
      'windows',
    ),
    unix: firstLine(runCommand(s.net, 'pc1', s.unix, 'unix').lines, 'unix'),
  }));
}

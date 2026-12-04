import type { Glossary } from '../types';
import { level1 } from './level1';
import { level1BandwidthLatency } from './level1BandwidthLatency';
import { level1ClientServer } from './level1ClientServer';
import { level1PacketCircuit } from './level1PacketCircuit';
import { level2Arp } from './level2Arp';
import { level2Core } from './level2Core';
import { level2Encapsulation } from './level2Encapsulation';
import { level2ErrorDetection } from './level2ErrorDetection';
import { level2Ethernet } from './level2Ethernet';
import { level2OsiTcpIp } from './level2OsiTcpIp';
import { level2Switches } from './level2Switches';
import { level3Core } from './level3Core';
import { level3Ipv4 } from './level3Ipv4';
import { level3Subnetting } from './level3Subnetting';
import { level3Vlsm } from './level3Vlsm';
import { level3Ipv6 } from './level3Ipv6';
import { level3Routers } from './level3Routers';
import { level3Nat } from './level3Nat';
import { level3Dhcp } from './level3Dhcp';
import { level3PingTraceroute } from './level3PingTraceroute';

// Every term in the course. Each level adds its own files and spreads them
// here once; a lesson never edits this file.
export const glossary: Glossary = {
  ...level1,
  ...level1ClientServer,
  ...level1BandwidthLatency,
  ...level1PacketCircuit,
  ...level2Core,
  ...level2OsiTcpIp,
  ...level2Encapsulation,
  ...level2Ethernet,
  ...level2Switches,
  ...level2Arp,
  ...level2ErrorDetection,
  ...level3Core,
  ...level3Ipv4,
  ...level3Subnetting,
  ...level3Vlsm,
  ...level3Ipv6,
  ...level3Routers,
  ...level3Nat,
  ...level3Dhcp,
  ...level3PingTraceroute,
};

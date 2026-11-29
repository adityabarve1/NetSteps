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
};

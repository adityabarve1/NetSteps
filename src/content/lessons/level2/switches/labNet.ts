// Pure data for the lab "Fill a switch table": no React.
import type { Network } from '@/netcore/network';

/**
 * Three configured computers and a switch, with no cables. The builder gives
 * each computer its own MAC address when the lab starts. The learner cables
 * them up and pings.
 */
export const SWITCH_LAB_START: Network = {
  devices: [
    {
      id: 'pc1',
      kind: 'pc',
      name: 'PC1',
      ip: '192.168.1.10',
      mask: '255.255.255.0',
      x: 80,
      y: 80,
    },
    {
      id: 'pc2',
      kind: 'pc',
      name: 'PC2',
      ip: '192.168.1.20',
      mask: '255.255.255.0',
      x: 400,
      y: 80,
    },
    {
      id: 'pc3',
      kind: 'pc',
      name: 'PC3',
      ip: '192.168.1.30',
      mask: '255.255.255.0',
      x: 240,
      y: 320,
    },
    { id: 'switch1', kind: 'switch', name: 'Switch1', x: 240, y: 190 },
  ],
  links: [],
};

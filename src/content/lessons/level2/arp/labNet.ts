// Pure data for the lab "Fill an ARP cache": no React.
import type { Network } from '@/netcore/network';

/**
 * Three configured computers already cabled to one switch. The builder gives
 * each computer its own MAC address when the lab starts. The caches start
 * empty: nobody has asked anything yet.
 */
export const ARP_LAB_START: Network = {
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
  links: [
    { id: 'pc1~switch1', a: 'pc1', b: 'switch1', bPort: 1 },
    { id: 'pc2~switch1', a: 'pc2', b: 'switch1', bPort: 2 },
    { id: 'pc3~switch1', a: 'pc3', b: 'switch1', bPort: 3 },
  ],
};

// Pure data for the "find a MAC" lab: no React.
import { macForIndex } from '@/netcore/mac';
import type { Network } from '@/netcore/network';

// The two-PC network of the "find the MAC" lab. PC2's address is not one of
// the examples in the lesson, so the learner has to read it from the terminal.
const PC1_MAC = macForIndex(0x1f);
export const PC2_MAC = macForIndex(0x4c);

export const FIND_MAC_NET: Network = {
  devices: [
    {
      id: 'pc1',
      kind: 'pc',
      name: 'PC1',
      ip: '192.168.1.10',
      mask: '255.255.255.0',
      mac: PC1_MAC,
      x: 0,
      y: 0,
    },
    {
      id: 'pc2',
      kind: 'pc',
      name: 'PC2',
      ip: '192.168.1.20',
      mask: '255.255.255.0',
      mac: PC2_MAC,
      x: 0,
      y: 0,
    },
    { id: 'sw1', kind: 'switch', name: 'Switch1', x: 0, y: 0 },
  ],
  links: [
    { id: 'l1', a: 'pc1', b: 'sw1', bPort: 1 },
    { id: 'l2', a: 'pc2', b: 'sw1', bPort: 2 },
  ],
};

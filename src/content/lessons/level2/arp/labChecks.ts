// Goals of the lab "Fill an ARP cache". Pure TypeScript: no React.
//
// Every goal is about the lab's own computers, found by name, and uses the
// shared `arpKnows`: PC1's FRESH cache must map the CURRENT IP of the other
// computer to its CURRENT MAC. So an expired entry, a changed IP, an entry for
// the wrong computer, or a cache on some other computer cannot tick a goal.

import { arpKnows, type LabTask } from '@/labs/labTasks';

/** The three goals of the lab, in the order the learner sees them. */
export function arpLabTasks(): LabTask[] {
  return [
    {
      id: 'pc1-knows-pc2',
      description: 'PC1’s ARP cache holds PC2’s address',
      check: (net, lan) => arpKnows(net, lan, 'PC1', 'PC2'),
    },
    {
      id: 'pc2-knows-pc1',
      description: 'PC2’s ARP cache holds PC1’s address',
      check: (net, lan) => arpKnows(net, lan, 'PC2', 'PC1'),
    },
    {
      id: 'pc1-knows-pc2-and-pc3',
      description: 'PC1’s ARP cache holds PC2 and PC3 at the same time',
      check: (net, lan) =>
        arpKnows(net, lan, 'PC1', 'PC2') && arpKnows(net, lan, 'PC1', 'PC3'),
    },
  ];
}

// Numbers of lesson 3.6 derived from the NAT engine. Pure TypeScript: no React.
import {
  NAT_PORT_FIRST,
  NAT_PORT_LAST,
  NAT_TIMEOUT_SECONDS,
} from '@/netcore/nat';

/** The dynamic port range the simulation hands out, derived from the engine. */
export const PORT_MATH = {
  first: NAT_PORT_FIRST,
  last: NAT_PORT_LAST,
  count: NAT_PORT_LAST - NAT_PORT_FIRST + 1,
} as const;

/** How long the simulation keeps an idle TCP row: 2 hours 4 minutes. */
export const TCP_IDLE_SECONDS = NAT_TIMEOUT_SECONDS.tcp;

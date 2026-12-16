// The router, DHCP and ICMP parts of the network builder's state logic. Pure
// TypeScript: no React, no clock, no randomness. Like `builderReducer`, every
// action returns a new `Network`, or the SAME object when it changes nothing,
// and none of them throws or mutates its input, even for hostile values.
//
// Rules worth knowing:
// - Interfaces are created when a router is cabled and are never removed by
//   unplugging (the interface goes down, as on a real router), so a configured
//   address survives a cable change.
// - Typed addresses are stored untouched, like `setConfig`; the validators in
//   `routerModel.ts` decide what a route, NAT setting or DHCP pool may be.
// - `icmp` absent means "on". `dhcp` absent means "off".

import type { Device, DeviceKind, Network } from '@/netcore/network';
import {
  MAX_ROUTES,
  ROUTER_INTERFACES,
  validateNat,
  validateStaticRoute,
  type DhcpServerConfig,
  type NatConfig,
  type RouterInterface,
  type StaticRoute,
} from '@/netcore/routerModel';
import {
  cleanDhcp,
  cleanNat,
  cleanRoute,
  dhcpProblem,
  find,
  isPort,
  isRecord,
  replace,
  sameFields,
} from './builderRouterClean';

/** A router in this builder has four ports. */
export const MAX_ROUTER_LINKS = ROUTER_INTERFACES;

export type RouterAction =
  | {
      type: 'setInterface';
      deviceId: string;
      port: number;
      /** A field left out (or `undefined`) is kept; an empty string clears it. */
      settings: { ip?: string; mask?: string };
    }
  | {
      type: 'addRoute';
      deviceId: string;
      /** Without an `id`, the lowest free `route<N>` is used. */
      route: Omit<StaticRoute, 'id'> & { id?: string };
    }
  | { type: 'removeRoute'; deviceId: string; routeId: string }
  | { type: 'setNat'; deviceId: string; nat: NatConfig | null }
  | { type: 'setDhcpServer'; deviceId: string; dhcp: DhcpServerConfig | null }
  | { type: 'setDhcpClient'; deviceId: string; enabled: boolean }
  | { type: 'setIcmp'; deviceId: string; enabled: boolean };

// ---- why an action would be refused (the panels show these) ----

/** Why `route` cannot be added to router `deviceId`, or `null` when it can. */
export function canAddRoute(
  net: Network,
  deviceId: string,
  route: Omit<StaticRoute, 'id'> & { id?: string },
): string | null {
  const device = find(net, deviceId);
  if (device?.kind !== 'router') return 'Only a router has static routes.';
  const routes = device.routes ?? [];
  if (routes.length >= MAX_ROUTES) {
    return `A router in this builder keeps at most ${String(MAX_ROUTES)} routes.`;
  }
  const full = cleanRoute({ ...route, id: route.id ?? nextRouteId(routes) });
  if (full === null) return 'The route is missing.';
  if (routes.some((r) => r.id === full.id)) {
    return 'There is already a route with that id.';
  }
  return validateStaticRoute(full);
}

/** Why NAT cannot be set on router `deviceId`, or `null` when it can. */
export function canSetNat(
  net: Network,
  deviceId: string,
  nat: NatConfig,
): string | null {
  const device = find(net, deviceId);
  if (device?.kind !== 'router') return 'Only a router can do NAT.';
  return validateNat(nat, device.interfaces ?? []);
}

/** Why DHCP cannot be served by `deviceId` with `dhcp`, or `null` when it can. */
export function canSetDhcpServer(
  net: Network,
  deviceId: string,
  dhcp: DhcpServerConfig,
): string | null {
  const device = find(net, deviceId);
  if (device?.kind !== 'router' && device?.kind !== 'server') {
    return 'Only a router or a server can run a DHCP server.';
  }
  const clean = cleanDhcp(dhcp);
  return clean === null
    ? 'The DHCP setting is missing.'
    : dhcpProblem(device, clean);
}

function nextRouteId(routes: readonly StaticRoute[]): string {
  const used = new Set(routes.map((r) => r.id));
  let n = 1;
  while (used.has(`route${String(n)}`)) n += 1;
  return `route${String(n)}`;
}

// ---- actions ----

function setInterface(
  net: Network,
  action: Extract<RouterAction, { type: 'setInterface' }>,
): Network {
  const device = find(net, action.deviceId);
  if (device?.kind !== 'router' || !isPort(action.port)) return net;
  const settings: unknown = action.settings;
  if (!isRecord(settings)) return net;
  const values = [settings.ip, settings.mask];
  if (values.some((v) => v !== undefined && typeof v !== 'string')) return net;
  const faces = device.interfaces ?? [];
  const face = faces.find((i) => i.port === action.port);
  if (face === undefined) return net;
  const next: RouterInterface = { port: face.port, mac: face.mac };
  for (const key of ['ip', 'mask'] as const) {
    const given = settings[key] as string | undefined;
    const value = given ?? face[key];
    if (value !== undefined && value !== '') next[key] = value;
  }
  if (sameFields(face, next)) return net;
  const interfaces = faces.map((i) => (i === face ? next : i));
  return replace(net, device, { ...device, interfaces });
}

function addRoute(
  net: Network,
  action: Extract<RouterAction, { type: 'addRoute' }>,
): Network {
  const device = find(net, action.deviceId);
  const raw: unknown = action.route;
  if (device?.kind !== 'router' || !isRecord(raw)) return net;
  const routes = device.routes ?? [];
  const route = cleanRoute({ ...raw, id: raw.id ?? nextRouteId(routes) });
  if (route === null || canAddRoute(net, action.deviceId, route) !== null) {
    return net;
  }
  return replace(net, device, { ...device, routes: [...routes, route] });
}

function removeRoute(
  net: Network,
  action: Extract<RouterAction, { type: 'removeRoute' }>,
): Network {
  const device = find(net, action.deviceId);
  if (device?.kind !== 'router') return net;
  const routes = device.routes ?? [];
  if (!routes.some((r) => r.id === action.routeId)) return net;
  return replace(net, device, {
    ...device,
    routes: routes.filter((r) => r.id !== action.routeId),
  });
}

function setNat(
  net: Network,
  action: Extract<RouterAction, { type: 'setNat' }>,
): Network {
  const device = find(net, action.deviceId);
  if (device?.kind !== 'router') return net;
  const without: Device = { ...device };
  delete without.nat;
  if (action.nat === null)
    return device.nat === undefined ? net : replace(net, device, without);
  const nat = cleanNat(action.nat);
  if (nat === null || canSetNat(net, action.deviceId, nat) !== null) return net;
  if (device.nat !== undefined && sameFields(device.nat, nat)) return net;
  return replace(net, device, { ...without, nat });
}

function setDhcpServer(
  net: Network,
  action: Extract<RouterAction, { type: 'setDhcpServer' }>,
): Network {
  const device = find(net, action.deviceId);
  if (device?.kind !== 'router' && device?.kind !== 'server') return net;
  const without: Device = { ...device };
  delete without.dhcpServer;
  if (action.dhcp === null) {
    return device.dhcpServer === undefined
      ? net
      : replace(net, device, without);
  }
  const dhcp = cleanDhcp(action.dhcp);
  if (dhcp === null || dhcpProblem(device, dhcp) !== null) return net;
  if (device.dhcpServer !== undefined && sameFields(device.dhcpServer, dhcp)) {
    return net;
  }
  return replace(net, device, { ...without, dhcpServer: dhcp });
}

function setDhcpClient(
  net: Network,
  action: Extract<RouterAction, { type: 'setDhcpClient' }>,
): Network {
  const device = find(net, action.deviceId);
  const kind: DeviceKind | undefined = device?.kind;
  if (device === undefined || (kind !== 'pc' && kind !== 'server')) return net;
  const enabled: unknown = action.enabled;
  if (typeof enabled !== 'boolean' || (device.dhcp === true) === enabled) {
    return net;
  }
  const next: Device = { ...device };
  if (enabled) next.dhcp = true;
  else delete next.dhcp;
  return replace(net, device, next);
}

function setIcmp(
  net: Network,
  action: Extract<RouterAction, { type: 'setIcmp' }>,
): Network {
  const device = find(net, action.deviceId);
  const enabled: unknown = action.enabled;
  if (device?.kind !== 'router' || typeof enabled !== 'boolean') return net;
  if ((device.icmp !== false) === enabled) return net;
  return replace(net, device, { ...device, icmp: enabled });
}

/** Apply one router, DHCP or ICMP action. */
export function routerReducer(net: Network, action: RouterAction): Network {
  switch (action.type) {
    case 'setInterface':
      return setInterface(net, action);
    case 'addRoute':
      return addRoute(net, action);
    case 'removeRoute':
      return removeRoute(net, action);
    case 'setNat':
      return setNat(net, action);
    case 'setDhcpServer':
      return setDhcpServer(net, action);
    case 'setDhcpClient':
      return setDhcpClient(net, action);
    case 'setIcmp':
      return setIcmp(net, action);
    default:
      return net; // an unknown type that only a hostile caller can send
  }
}

// VLSM planning: carve one parent block into differently sized subnets.
// Pure TypeScript: no React, no I/O. Split from cidr.ts to keep files small.

import { hostsToPrefix, parseCidr, prefixToMask } from './cidr';
import { formatIPv4 } from './ipv4';

export type VlsmRequest = { name: string; hosts: number };

export type VlsmAllocation = {
  name: string;
  hosts: number;
  cidr: string;
  network: string;
  firstHost: string;
  lastHost: string;
  broadcast: string;
  size: number;
  usableHosts: number;
  wasted: number;
};

export type VlsmResult =
  | {
      ok: true;
      allocations: VlsmAllocation[];
      freeBlocks: string[];
      totalWasted: number;
    }
  | {
      ok: false;
      reason: 'invalid-parent' | 'invalid-request' | 'does-not-fit';
      message: string;
      neededAddresses?: number;
      availableAddresses?: number;
    };

const MAX_REQUESTS = 64;
const MAX_HOSTS = 4294967294;

function validRequests(requests: unknown): requests is VlsmRequest[] {
  if (!Array.isArray(requests) || requests.length > MAX_REQUESTS) return false;
  return requests.every((r: unknown) => {
    if (typeof r !== 'object' || r === null) return false;
    const { name, hosts } = r as Partial<VlsmRequest>;
    return (
      typeof name === 'string' &&
      name.trim().length > 0 &&
      typeof hosts === 'number' &&
      Number.isInteger(hosts) &&
      hosts >= 1 &&
      hosts <= MAX_HOSTS
    );
  });
}

type Sized = { request: VlsmRequest; prefix: number; size: number };

/**
 * Largest request first (ties keep input order), each block aligned on its own
 * size and placed at the lowest free aligned address. `wasted` is the block's
 * usable hosts minus the hosts asked for. At most 64 requests.
 */
export function allocateVlsm(
  parent: string,
  requests: readonly VlsmRequest[],
  opts?: { allowSlash31?: boolean },
): VlsmResult {
  const p = parseCidr(parent);
  if (p === null) {
    return {
      ok: false,
      reason: 'invalid-parent',
      message:
        'The parent network is not a valid CIDR such as 192.168.10.0/24.',
    };
  }
  if (!validRequests(requests)) {
    return {
      ok: false,
      reason: 'invalid-request',
      message: `Give 1 to ${String(MAX_REQUESTS)} requests, each with a name and a whole number of hosts from 1 up.`,
    };
  }
  const base = (p.address & prefixToMask(p.prefix)) >>> 0;
  const available = 2 ** (32 - p.prefix);
  const sized: Sized[] = requests.map((request) => {
    const prefix = hostsToPrefix(request.hosts, opts);
    return { request, prefix, size: 2 ** (32 - prefix) };
  });
  const needed = sized.reduce((sum, s) => sum + s.size, 0);
  if (needed > available) {
    return {
      ok: false,
      reason: 'does-not-fit',
      message: `These requests need ${String(needed)} addresses but the parent has ${String(available)}.`,
      neededAddresses: needed,
      availableAddresses: available,
    };
  }
  // Array.prototype.sort is stable, so equal sizes keep their input order.
  const ordered = [...sized].sort((a, b) => b.size - a.size);
  let cursor = base;
  const allocations: VlsmAllocation[] = [];
  for (const { request, prefix, size } of ordered) {
    // Sizes only shrink and the parent is aligned, so the cursor stays aligned.
    const network = cursor;
    const broadcast = network + size - 1;
    const slash31 = prefix === 31;
    const usableHosts = slash31 ? 2 : size - 2;
    allocations.push({
      name: request.name,
      hosts: request.hosts,
      cidr: `${formatIPv4(network)}/${String(prefix)}`,
      network: formatIPv4(network),
      firstHost: formatIPv4(slash31 ? network : network + 1),
      lastHost: formatIPv4(slash31 ? broadcast : broadcast - 1),
      broadcast: formatIPv4(broadcast),
      size,
      usableHosts,
      wasted: usableHosts - request.hosts,
    });
    cursor += size;
  }
  const end = base + available;
  const freeBlocks: string[] = [];
  while (cursor < end) {
    // Largest aligned power of two that starts here and fits in what is left.
    let size = 1;
    while (cursor % (size * 2) === 0 && size * 2 <= end - cursor) size *= 2;
    freeBlocks.push(`${formatIPv4(cursor)}/${String(32 - Math.log2(size))}`);
    cursor += size;
  }
  return {
    ok: true,
    allocations,
    freeBlocks,
    totalWasted: allocations.reduce((sum, a) => sum + a.wasted, 0),
  };
}

/**
 * The "without VLSM" comparison: one prefix for every subnet, big enough for
 * the largest request. `null` for a bad parent or empty or invalid requests.
 */
export function fixedLengthPlan(
  parent: string,
  requests: readonly VlsmRequest[],
): {
  prefix: number;
  subnetsAvailable: number;
  subnetsNeeded: number;
  fits: boolean;
} | null {
  const p = parseCidr(parent);
  if (p === null || !validRequests(requests) || requests.length === 0) {
    return null;
  }
  const largest = Math.max(...requests.map((r) => r.hosts));
  const prefix = hostsToPrefix(largest);
  const subnetsAvailable = prefix < p.prefix ? 0 : 2 ** (prefix - p.prefix);
  return {
    prefix,
    subnetsAvailable,
    subnetsNeeded: requests.length,
    fits: subnetsAvailable >= requests.length,
  };
}

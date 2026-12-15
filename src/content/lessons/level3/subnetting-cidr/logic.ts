// Pure logic for lesson 3.2 "Subnetting and CIDR". No React. It builds the
// steps of the bit-slider simulation, answers "which octet decides?", checks
// whether two addresses share a network and makes practice problems. The
// subnet maths itself lives in src/netcore/cidr.ts and ipv4.ts; this file only
// calls it. Text that is not an address or a CIDR gives null or a friendly
// fallback. A prefix is a number the caller computed, so a bad one throws a
// RangeError.
import type { Problem, Rng } from '@/labs/practice';
import {
  hostsToPrefix,
  maskToPrefix,
  parseCidr,
  prefixToMask,
  splitSubnet,
  subnetInfo,
  type SubnetInfo,
} from '@/netcore/cidr';
import { formatIPv4, parseIPv4, sameSubnet } from '@/netcore/ipv4';

/** The address of the bit slider: a /24 network that the slider cuts up. */
export const SLIDER_ADDRESS = '192.168.1.0';

/** The worked example used all through the lesson: 192.168.10.77/26. */
export const WORKED_ADDRESS = '192.168.10.77';
export const WORKED_PREFIX = 26;

function checkPrefix(prefix: number): void {
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    throw new RangeError(`prefix must be 0 to 32, got ${String(prefix)}`);
  }
}

const bits32 = (n: number): string => n.toString(2).padStart(32, '0');

export type SliderState = {
  prefix: number;
  mask: string;
  /** The first `prefix` bits of the (masked) address. */
  networkBits: string;
  /** The remaining bits. After masking they are all 0. */
  hostBits: string;
  info: SubnetInfo;
};

/**
 * What the slider shows at one prefix: the mask, the network bits and host
 * bits of the example address after masking, and the subnet facts. Text that
 * is not an address falls back to `SLIDER_ADDRESS`.
 * @throws RangeError when `prefix` is not a whole number from 0 to 32.
 */
export function sliderState(
  prefix: number,
  address: string = SLIDER_ADDRESS,
): SliderState {
  checkPrefix(prefix);
  const usable = parseIPv4(address) === null ? SLIDER_ADDRESS : address;
  const info = subnetInfo(`${usable}/${String(prefix)}`);
  const network = parseIPv4(info?.network ?? '');
  if (info === null || network === null) {
    throw new RangeError(`no subnet for ${usable}/${String(prefix)}`);
  }
  const all = bits32(network);
  return {
    prefix,
    mask: info.mask,
    networkBits: all.slice(0, prefix),
    hostBits: all.slice(prefix),
    info,
  };
}

/**
 * For each of the 32 bits, whether it belongs to the network part or the host
 * part.
 * @throws RangeError when `prefix` is not a whole number from 0 to 32.
 */
export function bitColumns(prefix: number): ('network' | 'host')[] {
  checkPrefix(prefix);
  return Array.from({ length: 32 }, (_, i) =>
    i < prefix ? 'network' : 'host',
  );
}

export type SubnetQuestion = {
  info: SubnetInfo;
  /** How many addresses one subnet holds (network and broadcast included). */
  blockSize: number;
  /** 1 to 4: the first octet whose mask number is below 255 (4 for /32). */
  interestingOctet: number;
  /** 256 minus the mask number in that octet: the step between subnets there. */
  magicNumber: number;
};

/**
 * The "block size" shortcut for an address in CIDR form such as
 * "192.168.10.77/26". For a mask that keeps whole octets (/8, /16, /24) the
 * magic number is 256, one whole octet. `null` when the text is not a CIDR.
 */
export function subnetQuestion(input: string): SubnetQuestion | null {
  const cidr = parseCidr(input);
  const info = subnetInfo(input);
  if (cidr === null || info === null) return null;
  const mask = prefixToMask(cidr.prefix);
  const octets = [24, 16, 8, 0].map(
    (shift) => Math.floor(mask / 2 ** shift) % 256,
  );
  const index = octets.findIndex((o) => o < 255);
  const at = index === -1 ? 3 : index;
  return {
    info,
    blockSize: info.totalAddresses,
    interestingOctet: at + 1,
    magicNumber: 256 - (octets[at] ?? 0),
  };
}

/**
 * True when both addresses have the same network part under `prefix`. Text
 * that is not an address gives false.
 * @throws RangeError when `prefix` is not a whole number from 0 to 32.
 */
export function sameNetwork(a: string, b: string, prefix: number): boolean {
  checkPrefix(prefix);
  const x = parseIPv4(a);
  const y = parseIPv4(b);
  if (x === null || y === null) return false;
  return sameSubnet(x, y, prefixToMask(prefix));
}

export type AndWalk = {
  aBits: string;
  bBits: string;
  maskBits: string;
  aNetwork: string;
  bNetwork: string;
  aNetworkText: string;
  bNetworkText: string;
  same: boolean;
};

/**
 * Both addresses, the mask, and each address ANDed with the mask, all as 32
 * bits: the working behind "same network or not". `null` when either text is
 * not an address.
 * @throws RangeError when `prefix` is not a whole number from 0 to 32.
 */
export function andWalk(a: string, b: string, prefix: number): AndWalk | null {
  checkPrefix(prefix);
  const x = parseIPv4(a);
  const y = parseIPv4(b);
  if (x === null || y === null) return null;
  const mask = prefixToMask(prefix);
  const xn = (x & mask) >>> 0;
  const yn = (y & mask) >>> 0;
  return {
    aBits: bits32(x),
    bBits: bits32(y),
    maskBits: bits32(mask),
    aNetwork: bits32(xn),
    bNetwork: bits32(yn),
    aNetworkText: formatIPv4(xn),
    bNetworkText: formatIPv4(yn),
    same: xn === yn,
  };
}

export type SliderStep = { caption: string; state: SliderState };

const num = (n: number): string => n.toLocaleString('en-US');

function sliderCaption(state: SliderState): string {
  const p = state.prefix;
  const { usableHosts, hostBits } = state.info;
  const head = `/${String(p)}: ${String(p)} network bits and ${String(hostBits)} host bits, mask ${state.mask}.`;
  const hosts = `Each subnet has ${num(usableHosts)} usable hosts.`;
  if (p === 24) {
    return `${head} This is the starting point: one network with ${num(usableHosts)} usable hosts.`;
  }
  if (p > 24) {
    const count = splitSubnet(`${SLIDER_ADDRESS}/24`, p)?.length ?? 0;
    return `${head} The line moved right, so the /24 splits into ${String(count)} subnets. ${hosts}`;
  }
  const count = 2 ** (24 - p);
  return `${head} The line moved left. This one network is as big as ${num(count)} networks of /24 size. ${hosts}`;
}

/** The steps of the slider simulation: /24, then /25 to /27, then /16 and /8. */
export function sliderSteps(): SliderStep[] {
  return [24, 25, 26, 27, 16, 8].map((p) => {
    const state = sliderState(p);
    return { caption: sliderCaption(state), state };
  });
}

// ---- Practice problems -------------------------------------------------

/** The number of kinds of practice problem. */
export const SUBNET_KINDS = 8;

// A number in [0, 0.999999] whatever the generator returns.
function unit(rng: Rng): number {
  const r = rng();
  return Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
}
const pick = (rng: Rng, n: number) => Math.floor(unit(rng) * n);

const PRIVATE_BLOCKS = [
  { base: 10 * 2 ** 24, size: 2 ** 24 },
  { base: 172 * 2 ** 24 + 16 * 2 ** 16, size: 2 ** 20 },
  { base: 192 * 2 ** 24 + 168 * 2 ** 16, size: 2 ** 16 },
] as const;

function privateAddress(rng: Rng): number {
  const block = PRIVATE_BLOCKS[pick(rng, PRIVATE_BLOCKS.length)];
  return (block?.base ?? 0) + pick(rng, block?.size ?? 1);
}

// The kind of the last problem made from each random source, so that one lab
// session never asks the same kind twice in a row. Keyed by the source, so a
// fresh seed starts fresh and the same seed gives the same problems.
const lastKind = new WeakMap<Rng, number>();

function chooseKind(rng: Rng): number {
  const last = lastKind.get(rng);
  const kind =
    last === undefined
      ? pick(rng, SUBNET_KINDS)
      : (last + 1 + pick(rng, SUBNET_KINDS - 1)) % SUBNET_KINDS;
  lastKind.set(rng, kind);
  return kind;
}

/** A private address and a prefix from 8 to 30, with some host bits set. */
function draw(rng: Rng): { ip: string; prefix: number; info: SubnetInfo } {
  const prefix = 8 + pick(rng, 23);
  const ip = formatIPv4((privateAddress(rng) | 1) >>> 0);
  const info = subnetInfo(`${ip}/${String(prefix)}`);
  if (info === null) throw new RangeError('could not draw a subnet');
  return { ip, prefix, info };
}

// How the block-size method finds the network of an address.
function workings(ip: string, prefix: number): string {
  const q = subnetQuestion(`${ip}/${String(prefix)}`);
  if (q === null) return '';
  if (prefix % 8 === 0) {
    return `A /${String(prefix)} mask keeps the first ${String(prefix / 8)} numbers whole and sets the rest to 0.`;
  }
  const value = Number(ip.split('.')[q.interestingOctet - 1]);
  const start = Math.floor(value / q.magicNumber) * q.magicNumber;
  return `The mask is ${q.info.mask}, so the subnets step by ${String(q.magicNumber)} in number ${String(q.interestingOctet)}. ${String(value)} lies between ${String(start)} and ${String(start + q.magicNumber - 1)}, so the block starts at ${String(start)}.`;
}

type AddressKindProblem = 'network' | 'broadcast' | 'firstHost';

const ADDRESS_QUESTION: Record<
  AddressKindProblem,
  { kind: number; ask: string; field: 'network' | 'broadcast' | 'firstHost' }
> = {
  network: { kind: 0, ask: 'network address', field: 'network' },
  broadcast: { kind: 1, ask: 'broadcast address', field: 'broadcast' },
  firstHost: { kind: 2, ask: 'first usable host address', field: 'firstHost' },
};

const ADDRESS_WHY: Record<AddressKindProblem, string> = {
  network:
    'The network address has every host bit set to 0, so it is the start of the block.',
  broadcast:
    'The broadcast address has every host bit set to 1, so it is the last address of the block.',
  firstHost:
    'The first usable host is one more than the network address, because the network address itself is not given to a device.',
};

function addressProblem(rng: Rng, which: AddressKindProblem): Problem {
  const { ip, prefix, info } = draw(rng);
  const q = ADDRESS_QUESTION[which];
  const value = info[q.field];
  return {
    id: `subnet-${which}-${ip}-${String(prefix)}`,
    prompt: `What is the ${q.ask} of ${ip}/${String(prefix)}? Type it as four numbers with dots.`,
    answer: parseIPv4(value) ?? 0,
    tolerance: 0,
    explanation: `${workings(ip, prefix)} ${ADDRESS_WHY[which]} The answer is ${value}.`,
    params: { kind: q.kind, prefix },
    answerText: { value, format: 'ipv4' },
  };
}

function usableHostsProblem(rng: Rng): Problem {
  const { ip, prefix, info } = draw(rng);
  return {
    id: `subnet-hosts-${ip}-${String(prefix)}`,
    prompt: `How many usable host addresses are in ${ip}/${String(prefix)}? Type the number without commas.`,
    answer: info.usableHosts,
    tolerance: 0,
    explanation: `A /${String(prefix)} leaves ${String(info.hostBits)} host bits, so the block has 2 to the power ${String(info.hostBits)} = ${String(info.totalAddresses)} addresses. The network address and the broadcast address are not usable, so ${String(info.usableHosts)} are.`,
    params: { kind: 3, prefix },
  };
}

function maskProblem(rng: Rng): Problem {
  const { prefix, info } = draw(rng);
  const answer = maskToPrefix(parseIPv4(info.mask) ?? 0) ?? prefix;
  return {
    id: `subnet-mask-${info.mask}`,
    prompt: `A network uses the mask ${info.mask}. Which prefix length is that? Type the number after the slash.`,
    answer,
    tolerance: 0,
    explanation: `Count the 1 bits of the mask ${info.mask}: there are ${String(answer)} of them, so the prefix is /${String(answer)}.`,
    params: { kind: 4, prefix: answer },
  };
}

function sameSubnetProblem(rng: Rng): Problem {
  // Prefix 20 to 30. A different network differs in one of the last 3
  // network bits (bit 17 or later, so the address stays private).
  const prefix = 20 + pick(rng, 11);
  const blocks = [PRIVATE_BLOCKS[0], PRIVATE_BLOCKS[2]] as const;
  const block = blocks[pick(rng, 2)];
  const a = (block?.base ?? 0) + pick(rng, block?.size ?? 1);
  const size = 2 ** (32 - prefix);
  const netA = Math.floor(a / size) * size;
  const wantSame = pick(rng, 2) === 0;
  // XOR works on 32-bit numbers, so turn the result back into an unsigned one.
  const flipped = (netA ^ (size * 2 ** pick(rng, 3))) >>> 0;
  const b = (wantSame ? netA : flipped) + pick(rng, size);
  const ip = formatIPv4(a);
  const other = formatIPv4(b);
  const same = sameNetwork(ip, other, prefix);
  const x = subnetInfo(`${ip}/${String(prefix)}`)?.network ?? '';
  const y = subnetInfo(`${other}/${String(prefix)}`)?.network ?? '';
  return {
    id: `subnet-same-${ip}-${other}-${String(prefix)}`,
    prompt: `Are ${ip} and ${other} on the same subnet with the prefix /${String(prefix)}? Type 1 for yes or 0 for no.`,
    answer: same ? 1 : 0,
    tolerance: 0,
    explanation: `Keep the first ${String(prefix)} bits of each address. ${ip} is in the network ${x}. ${other} is in the network ${y}. ${same ? 'They are the same, so the answer is 1.' : 'They are different, so the answer is 0.'}`,
    params: { kind: 5, prefix },
  };
}

const HOST_NEEDS = [
  5, 10, 20, 25, 50, 60, 100, 120, 200, 500, 1000, 2000,
] as const;

function hostsProblem(rng: Rng): Problem {
  const hosts = HOST_NEEDS[pick(rng, HOST_NEEDS.length)] ?? 50;
  const answer = hostsToPrefix(hosts);
  const info = subnetInfo(`10.0.0.0/${String(answer)}`);
  const smaller = subnetInfo(`10.0.0.0/${String(answer + 1)}`);
  return {
    id: `subnet-fit-${String(hosts)}`,
    prompt: `Which /N is the smallest subnet that still has at least ${String(hosts)} usable hosts? Type N.`,
    answer,
    tolerance: 0,
    explanation: `A /${String(answer)} has ${String(info?.usableHosts)} usable hosts, which is enough. The next smaller subnet, /${String(answer + 1)}, has only ${String(smaller?.usableHosts ?? 0)}, which is too few. So the answer is ${String(answer)}.`,
    params: { kind: 6, hosts },
  };
}

function cidrProblem(rng: Rng): Problem {
  const { ip, prefix, info } = draw(rng);
  return {
    id: `subnet-cidr-${ip}-${String(prefix)}`,
    prompt: `Write the network of ${ip}/${String(prefix)} in CIDR form: the network address, a slash and the prefix.`,
    answer: prefix,
    tolerance: 0,
    explanation: `${workings(ip, prefix)} The network address is ${info.network} and the prefix stays ${String(prefix)}, so the answer is ${info.cidr}.`,
    params: { kind: 7, prefix },
    answerText: { value: info.cidr, format: 'cidr' },
  };
}

/**
 * Practice problems in eight kinds: network, broadcast and first usable host
 * addresses (text answers), usable host count, prefix from a dotted mask,
 * same subnet (1 or 0), which /N fits a host count, and the network in CIDR
 * form (text answer). One random source never gives the same kind twice in a
 * row. Any random source, even a bad one, gives a valid problem.
 */
export function generateSubnetProblem(rng: Rng): Problem {
  const kind = chooseKind(rng);
  if (kind === 0) return addressProblem(rng, 'network');
  if (kind === 1) return addressProblem(rng, 'broadcast');
  if (kind === 2) return addressProblem(rng, 'firstHost');
  if (kind === 3) return usableHostsProblem(rng);
  if (kind === 4) return maskProblem(rng);
  if (kind === 5) return sameSubnetProblem(rng);
  if (kind === 6) return hostsProblem(rng);
  return cidrProblem(rng);
}

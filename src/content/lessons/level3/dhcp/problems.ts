// Practice problems for lesson 3.7. Pure TypeScript: no React. Every answer is
// worked out by the DHCP rules (`leaseTimes`, `chooseOffer`) or by the lesson's
// own DORA steps, never by a second copy of them.
import type { Problem, Rng } from '@/labs/practice';
import { chooseOffer, leaseTimes } from '@/netcore/dhcp';
import { parseIPv4 } from '@/netcore/ipv4';
import { DORA_MESSAGES } from './doraOrder';

/** The number of kinds of practice problem. */
export const DHCP_KINDS = 4;

// A number in [0, 0.999999] whatever the generator returns.
function unit(rng: Rng): number {
  const r = rng();
  return Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
}
const pick = (rng: Rng, n: number): number => Math.floor(unit(rng) * n);

// One lab session never asks the same kind twice in a row.
const lastKind = new WeakMap<Rng, number>();

function chooseKind(rng: Rng): number {
  const last = lastKind.get(rng);
  const kind =
    last === undefined
      ? pick(rng, DHCP_KINDS)
      : (last + 1 + pick(rng, DHCP_KINDS - 1)) % DHCP_KINDS;
  lastKind.set(rng, kind);
  return kind;
}

const LEASE_HOURS = [2, 4, 8, 12, 24] as const;

function leaseOf(seconds: number) {
  return leaseTimes({
    ip: '192.168.1.100',
    mask: '255.255.255.0',
    serverIp: '192.168.1.1',
    serverId: 'r1',
    leaseSeconds: seconds,
    acquiredAt: 0,
  });
}

function timerProblem(rng: Rng, kind: 0 | 1): Problem {
  const hours = LEASE_HOURS[pick(rng, LEASE_HOURS.length)] ?? 8;
  const t = leaseOf(hours * 3600);
  const minutes = (kind === 0 ? t.t1 : t.t2) / 60;
  const what =
    kind === 0
      ? 'first asks its server to renew'
      : 'broadcasts to any server (rebinds)';
  const percent = kind === 0 ? '50' : '87.5';
  return {
    id: `dhcp-${kind === 0 ? 't1' : 't2'}-${String(hours)}`,
    prompt: `A DHCP lease is ${String(hours)} hours long. By the standard defaults, after how many minutes does the client ${what}?`,
    answer: minutes,
    tolerance: 0,
    unit: 'minutes',
    explanation: `The default is ${percent} percent of the lease. The lease is ${String(hours)} hours, which is ${String(hours * 60)} minutes, and ${percent} percent of that is ${String(minutes)} minutes. A server can set other times with options 58 and 59.`,
    params: { kind, hours },
  };
}

function poolProblem(rng: Rng): Problem {
  const first = 20 + pick(rng, 100);
  const size = 2 + pick(rng, 40);
  const startText = `192.168.1.${String(first)}`;
  const endText = `192.168.1.${String(first + size - 1)}`;
  // Hand every address out once, in order; the rules say when the pool is empty.
  const config = {
    poolStart: startText,
    poolEnd: endText,
    leaseSeconds: 600,
  };
  const held: {
    mac: string;
    ip: string;
    acquiredAt: number;
    leaseSeconds: number;
  }[] = [];
  for (let i = 0; i < 300; i += 1) {
    const mac = `02:00:00:00:00:${i.toString(16).padStart(2, '0')}`;
    const offer = chooseOffer(
      { config, staticIps: new Set() },
      held,
      mac,
      undefined,
      0,
    );
    if (offer === null) break;
    held.push({ mac, ip: offer.ip, acquiredAt: 0, leaseSeconds: 600 });
  }
  const answer = held.length;
  const last = parseIPv4(endText) ?? 0;
  return {
    id: `dhcp-pool-${startText}-${endText}`,
    prompt: `A DHCP pool runs from ${startText} to ${endText}, both included. How many computers can hold a lease from it at the same time?`,
    answer,
    tolerance: 0,
    explanation: `Count both ends: ${String(last - (parseIPv4(startText) ?? 0))} + 1 = ${String(answer)}. Each computer needs its own address, so one more computer would find the pool full and fall back to a link-local address.`,
    params: { kind: 2, first, size, end: first + size - 1 },
  };
}

const NAMES = {
  discover: 'DISCOVER',
  offer: 'OFFER',
  request: 'REQUEST',
  ack: 'ACK',
} as const;
const PLACES = ['first', 'second', 'third', 'fourth'] as const;

function orderProblem(rng: Rng): Problem {
  // A shuffled numbering of the four messages (Fisher-Yates with the given source).
  const numbered = [...DORA_MESSAGES];
  for (let i = numbered.length - 1; i > 0; i -= 1) {
    const j = pick(rng, i + 1);
    const a = numbered[i];
    const b = numbered[j];
    if (a !== undefined && b !== undefined) {
      numbered[i] = b;
      numbered[j] = a;
    }
  }
  const place = pick(rng, 4);
  const wanted = DORA_MESSAGES[place];
  const answer = numbered.findIndex((m) => m === wanted) + 1;
  const key = numbered
    .map((m, i) => `${String(i + 1)} = ${NAMES[m]}`)
    .join(', ');
  const word = PLACES[place] ?? 'first';
  return {
    id: `dhcp-order-${numbered.join('-')}-${String(place)}`,
    prompt: `The four messages of a new client are numbered like this: ${key}. Which number is the message that is sent as the ${word} message of the exchange (Discover, Offer, Request, Acknowledge)? Type the number.`,
    answer,
    tolerance: 0,
    explanation: `The order is always DISCOVER, OFFER, REQUEST, ACK (DORA). The ${word} message is ${wanted === undefined ? '' : NAMES[wanted]}, and in your list that is number ${String(answer)}.`,
    params: { kind: 3, place, answer },
  };
}

/**
 * Practice problems in four kinds: when a client first renews (T1), when it
 * rebinds (T2), how many addresses a pool holds, and which number stands for a
 * message in the DORA order. One random source never gives the same kind twice
 * in a row. Any random source, even a bad one, gives a valid problem.
 */
export function generateDhcpProblem(rng: Rng): Problem {
  const kind = chooseKind(rng);
  if (kind === 0 || kind === 1) return timerProblem(rng, kind);
  if (kind === 2) return poolProblem(rng);
  return orderProblem(rng);
}

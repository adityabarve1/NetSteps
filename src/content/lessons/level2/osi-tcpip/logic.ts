// Pure logic for lesson 2.1 "OSI and TCP/IP". No React. The layer tables and
// the journey steps live in layers.ts and steps.ts (to keep each file small)
// and are re-exported here, so callers import everything from './logic'.
import type { Problem, Rng } from '@/labs/practice';
import {
  OSI_LAYERS,
  TCPIP_LAYERS,
  type LayerInfo,
  type ModelKind,
} from './layers';
import type { JourneyStep } from './steps';

export * from './layers';
export * from './steps';

/** The name of the chunk of data at this step of a journey. */
export function chunkAt(model: ModelKind, step: JourneyStep): string {
  if (step.side === 'wire') return 'bits';
  const layers = model === 'tcpip' ? TCPIP_LAYERS : OSI_LAYERS;
  return layers.find((l) => l.number === step.layer)?.pdu ?? 'data';
}

export type LayerItem = {
  item: string;
  /** The OSI layer where the item belongs: 1 to 7. */
  osi: number;
  /** One sentence saying why. */
  why: string;
};

// Items with one clear home. Nothing here is a protocol that sits between two
// layers (ARP) or one that is hard to place (TLS): the lesson discusses those
// in text instead of asking about them.
export const LAYER_ITEMS: readonly LayerItem[] = [
  {
    item: 'a web page request (HTTP)',
    osi: 7,
    why: 'HTTP is the language a browser and a web server speak, so it is an application protocol.',
  },
  {
    item: 'an email being sent (SMTP)',
    osi: 7,
    why: 'SMTP is the application protocol mail programs and mail servers use to send email.',
  },
  {
    item: 'a DNS lookup',
    osi: 7,
    why: 'DNS is an application protocol: a program asks a server to turn a name into an address.',
  },
  {
    item: 'TCP',
    osi: 4,
    why: 'TCP is a transport protocol: it carries data between programs on two computers and makes delivery reliable.',
  },
  {
    item: 'UDP',
    osi: 4,
    why: 'UDP is a transport protocol: it carries data between programs on two computers without making delivery reliable.',
  },
  {
    item: 'a port number',
    osi: 4,
    why: 'A port number says which program on a computer should get the data, which is transport work.',
  },
  {
    item: 'an IP address',
    osi: 3,
    why: 'An IP address names a device on a network, and it is used to send packets across many networks.',
  },
  {
    item: 'a router choosing a path',
    osi: 3,
    why: 'A router reads the IP address in each packet to pick the next hop, which is network layer work.',
  },
  {
    item: 'a MAC address',
    osi: 2,
    why: 'A MAC address names a network adapter on one local link, which is data link work.',
  },
  {
    item: 'an ordinary switch forwarding frames',
    osi: 2,
    why: 'An ordinary switch forwards frames by their MAC addresses, so it works at the data link layer.',
  },
  {
    item: 'an Ethernet frame',
    osi: 2,
    why: 'A frame is the data link layer’s chunk of data: it carries MAC addresses and goes across one link.',
  },
  {
    item: 'voltage on a copper cable',
    osi: 1,
    why: 'Voltage on copper is the signal itself, and sending signals is the physical layer’s job.',
  },
  {
    item: 'a hub repeating bits',
    osi: 1,
    why: 'A hub copies every bit it receives out of its other ports without reading it, which is physical layer work.',
  },
  {
    item: 'light pulses in a fibre cable',
    osi: 1,
    why: 'Light pulses are the signal on a fibre, and sending signals is the physical layer’s job.',
  },
];

/** The six items of the try-it, in on-screen order. */
export const TRY_ITEMS: readonly string[] = [
  'a web page request (HTTP)',
  'UDP',
  'a router choosing a path',
  'a MAC address',
  'voltage on a copper cable',
  'a port number',
];

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function layerNamed(osi: number): LayerInfo | undefined {
  return OSI_LAYERS.find((l) => l.number === osi);
}

/**
 * "At which OSI layer does <item> belong?" The answer is the layer number
 * (1 to 7). A generator that returns 1, a negative number or NaN still gets a
 * valid item.
 */
export function generateLayerProblem(rng: Rng): Problem {
  const r = rng();
  const last = LAYER_ITEMS.length - 1;
  const index = Number.isFinite(r)
    ? Math.min(last, Math.max(0, Math.floor(r * LAYER_ITEMS.length)))
    : 0;
  const entry = LAYER_ITEMS[index] ?? LAYER_ITEMS[0];
  if (entry === undefined) throw new RangeError('LAYER_ITEMS is empty');
  const layer = layerNamed(entry.osi);
  const n = String(entry.osi);
  return {
    id: `layer-${slug(entry.item)}`,
    prompt: `At which OSI layer does ${entry.item} belong? Type a number from 1 to 7.`,
    answer: entry.osi,
    tolerance: 0,
    explanation: `It belongs at layer ${n}, the ${layer?.name ?? ''} layer, whose job is to ${layer?.job ?? ''}. ${entry.why}`,
    params: { osi: entry.osi },
  };
}

export type SortVerdict = {
  allRight: boolean;
  /** Wrong plus unanswered. */
  toFix: number;
  unanswered: number;
  headline: string;
  wrong: {
    item: string;
    chosen: number | null;
    correct: number;
    why: string;
  }[];
};

/**
 * Checks the try-it: each entry is an item and the OSI layer the learner chose
 * (null for none yet). Unknown items, out-of-range or fractional choices count
 * as to fix. Never throws.
 */
export function sortVerdict(
  entries: { item: string; chosen: number | null }[],
): SortVerdict {
  const wrong: SortVerdict['wrong'] = [];
  let unanswered = 0;
  for (const { item, chosen } of entries) {
    if (chosen === null) unanswered += 1;
    const known = LAYER_ITEMS.find((i) => i.item === item);
    if (known === undefined) {
      wrong.push({
        item,
        chosen,
        correct: 0,
        why: 'This item is not one the lesson knows about.',
      });
    } else if (chosen !== known.osi) {
      wrong.push({ item, chosen, correct: known.osi, why: known.why });
    }
  }
  const toFix = wrong.length;
  const allRight = entries.length > 0 && toFix === 0;
  const headline =
    entries.length === 0
      ? 'Nothing to check yet'
      : allRight
        ? 'All in the right layer'
        : `${String(toFix)} to fix`;
  return { allRight, toFix, unanswered, headline, wrong };
}

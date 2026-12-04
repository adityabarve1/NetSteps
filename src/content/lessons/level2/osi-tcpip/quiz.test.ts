// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { OSI_LAYERS, TCPIP_LAYERS, osiToTcpIp } from './logic';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: 'Layer 3, the network layer',
    wrong: {
      0: 'Layer 2 is where a switch works',
      2: 'Layer 4 is where TCP and UDP work',
      3: 'Layer 7 is where application protocols',
    },
  },
  {
    right: 'Application',
    wrong: {
      0: 'transport layer matches OSI layer 4 only',
      1: 'internet layer matches OSI layer 3',
      2: 'link layer covers OSI layers 1 and 2',
    },
  },
  {
    right: 'The data link layer’s header, the frame header',
    wrong: {
      1: 'The IP header carries IP addresses instead',
      2: 'carries port numbers',
      3: 'holds no MAC addresses',
    },
  },
  {
    right:
      'False: the internet runs on the TCP/IP protocols, and OSI is a reference model for describing networks',
    wrong: {
      0: 'not designed as seven layers',
      1: 'never replaced TCP/IP',
      3: 'does use layers',
    },
  },
  {
    right: 'The physical layer, because the signal can no longer travel',
    wrong: {
      0: 'only the symptom you see',
      2: 'the settings are correct',
      3: 'as a result of the broken cable',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 2.1 quiz', () => {
  it('has exactly 5 questions with unique ids', () => {
    expect(quiz).toHaveLength(5);
    expect(new Set(quiz.map((q) => q.id)).size).toBe(5);
  });

  it.each(quiz.map((q, i) => [q.id, i] as const))(
    '%s: the right option, 3 or 4 distinct options, and an explanation for each wrong one',
    (_id, i) => {
      const q = quiz[i];
      const key = KEY[i];
      if (q === undefined || key === undefined) throw new Error('missing');
      expect(q.options[q.correctIndex]).toBe(key.right);
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      expect(q.options.length).toBeLessThanOrEqual(4);
      expect(new Set(q.options).size).toBe(q.options.length);
      const wrongIndexes = q.options
        .map((_, j) => j)
        .filter((j) => j !== q.correctIndex);
      expect(Object.keys(key.wrong).map(Number)).toEqual(wrongIndexes);
      for (const phrase of Object.values(key.wrong)) {
        expect(q.explanation).toContain(phrase);
      }
    },
  );

  it('spreads the right answers over the positions', () => {
    const positions = quiz.map((q) => q.correctIndex);
    expect(positions).toEqual([1, 3, 0, 2, 1]);
    positions.slice(1).forEach((p, i) => {
      expect(p).not.toBe(positions[i]);
    });
  });

  it('keeps every explanation sentence short (30 words at most)', () => {
    for (const q of quiz) {
      for (const s of sentences(q.explanation)) {
        expect(words(s).length, `${q.id}: "${s}"`).toBeLessThanOrEqual(30);
      }
    }
  });

  it('asks at least two number or scenario questions', () => {
    // q1 and q2 carry layer numbers; q3 and q5 describe a situation.
    expect(
      quiz.filter((q) => /\d/.test(q.prompt)).length,
    ).toBeGreaterThanOrEqual(2);
    expect(quiz[2]?.prompt).toContain('Your laptop sends data to the router');
    expect(quiz[4]?.prompt).toContain('is unplugged');
  });

  it('the next-hop question agrees with the layer table', () => {
    const layer = (n: number) => OSI_LAYERS.find((l) => l.number === n);
    expect(quiz[0]?.prompt).toContain('destination IP address');
    expect(layer(3)?.name).toBe('Network');
    expect(layer(3)?.examples).toContain('a router');
    expect(layer(2)?.examples).toContain('a switch');
    expect(layer(4)?.examples).toEqual(['TCP', 'UDP']);
    expect(quiz[0]?.explanation).toContain(
      'so a router, which reads them, works at layer 3',
    );
  });

  it('the mapping question agrees with osiToTcpIp and the TCP/IP table', () => {
    const q = quiz[1];
    expect(q?.prompt).toContain('OSI layers 5, 6 and 7');
    for (const n of [5, 6, 7]) expect(osiToTcpIp(n)).toBe('application');
    expect(osiToTcpIp(4)).toBe('transport');
    expect(osiToTcpIp(3)).toBe('internet');
    expect(osiToTcpIp(2)).toBe('link');
    expect(osiToTcpIp(1)).toBe('link');
    expect(q?.options.slice().sort()).toEqual(
      TCPIP_LAYERS.map((l) => l.name).sort(),
    );
    expect(q?.options[q.correctIndex]).toBe(TCPIP_LAYERS[0]?.name);
  });

  it('the frame question blames layer 2, whose chunk of data is the frame', () => {
    expect(OSI_LAYERS.find((l) => l.number === 2)?.pdu).toBe('frame');
    expect(quiz[2]?.options[quiz[2].correctIndex]).toMatch(/^The data link/);
  });

  it('the cable question blames the physical layer, which carries the signal', () => {
    expect(OSI_LAYERS.find((l) => l.number === 1)?.name).toBe('Physical');
    expect(quiz[4]?.options[quiz[4].correctIndex]).toMatch(
      /^The physical layer/,
    );
  });
});

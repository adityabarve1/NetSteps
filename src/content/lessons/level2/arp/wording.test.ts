// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = __dirname;
const files = readdirSync(dir).filter(
  (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f),
);

// Words the writing guide bans, the product name (defined once in
// src/config/site.ts, never repeated in a lesson) and the "layer 8" joke.
const BANNED =
  /\b(simply|just|obviously|easy|easily|of course|clearly|basically)\b/i;

describe('lesson 2.5 wording', () => {
  it.each(files)('%s has no banned words', (f) => {
    const text = readFileSync(join(dir, f), 'utf8');
    expect(BANNED.exec(text)?.[0]).toBeUndefined();
  });

  it('never hard-codes the product name', () => {
    for (const f of files) {
      expect(readFileSync(join(dir, f), 'utf8'), f).not.toMatch(/NetSteps/);
    }
  });

  it('has no "layer 8" jokes and no unsafe commands anywhere in the lesson', () => {
    for (const f of files) {
      const text = readFileSync(join(dir, f), 'utf8');
      expect(text, f).not.toMatch(/layer 8/i);
      expect(text, f).not.toMatch(
        /localhost|nmap|arp -d|arp -s|sudo|ifconfig \w+ (hw|ether) |wireshark|tcpdump/i,
      );
    }
  });

  it('the lab and the real-computer exercise never mention attack or scan words', () => {
    for (const f of ['lab.tsx', 'real.tsx']) {
      expect(readFileSync(join(dir, f), 'utf8'), f).not.toMatch(
        /scan|spoof|attack|poison|flood the|sniff/i,
      );
    }
  });
});

// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCidr } from '@/netcore/cidr';
import { SPECIAL_BLOCKS } from './blocks';

const dir = __dirname;
const files = readdirSync(dir).filter(
  (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f),
);

// Words the writing guide bans, and the product name (defined once in
// src/config/site.ts, never repeated in a lesson).
const BANNED =
  /\b(simply|just|obviously|easy|easily|of course|clearly|basically)\b/i;

// Commands and tools that must never appear in this lesson's text (the plan's
// real-computer safety list for Level 3).
const UNSAFE =
  /localhost|nmap|scan|spoof|route (add|delete)|ip route (add|del)|ip addr add|ipconfig \/(release|renew)|dhclient|netsh|sudo|ifconfig \w+ (hw|ether) |wireshark|tcpdump/i;

describe('lesson 3.1 wording', () => {
  it.each(files)('%s has no banned words', (f) => {
    const text = readFileSync(join(dir, f), 'utf8');
    expect(BANNED.exec(text)?.[0]).toBeUndefined();
  });

  it('never hard-codes the product name', () => {
    for (const f of files) {
      expect(readFileSync(join(dir, f), 'utf8'), f).not.toMatch(/NetSteps/);
    }
  });

  it('"about one address in seven is reserved or private" matches the special blocks', () => {
    // 255.255.255.255/32 lies inside 240.0.0.0/4, so it is not counted twice.
    const total = SPECIAL_BLOCKS.filter(
      (b) => b.range !== '255.255.255.255/32',
    ).reduce(
      (sum, b) => sum + 2 ** (32 - (parseCidr(b.range)?.prefix ?? 32)),
      0,
    );
    expect(total / 2 ** 32).toBeGreaterThan(1 / 7 - 0.01);
    expect(total / 2 ** 32).toBeLessThan(1 / 7 + 0.01);
    const text = readFileSync(join(dir, 's8-mistakes.tsx'), 'utf8');
    expect(text).toContain('About one address in seven');
    expect(text).not.toContain('Billions of them');
  });

  it('has no unsafe real-computer commands and no real servers', () => {
    for (const f of files) {
      const text = readFileSync(join(dir, f), 'utf8');
      expect(text, f).not.toMatch(UNSAFE);
      expect(text, f).not.toMatch(/\b8\.8\.8\.8\b|\b1\.1\.1\.1\b/);
    }
  });
});

// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = __dirname;
const files = readdirSync(dir).filter(
  (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f),
);

// Words the writing guide bans, and the product name (defined once in
// src/config/site.ts, never repeated in a lesson).
const BANNED =
  /\b(simply|just|obviously|easy|easily|of course|clearly|basically)\b/i;

// Tools and commands that must never appear in this lesson at all.
const UNSAFE =
  /localhost|nmap|scan|spoof|route (add|delete)|ip route (add|del)|ip addr add|netsh|sudo|wireshark|tcpdump/i;

// ipconfig /renew, /release and dhclient exist only inside the simulator: they
// may be named in the lab and the simulation text, never in the part of the
// lesson that is about the learner's own computer (real.tsx and its samples).
const SIMULATOR_ONLY = /ipconfig \/(release|renew)|dhclient/i;

describe('lesson 3.7 wording', () => {
  it.each(files)('%s has no banned words', (f) => {
    const text = readFileSync(join(dir, f), 'utf8');
    expect(BANNED.exec(text)?.[0]).toBeUndefined();
  });

  it('never hard-codes the product name', () => {
    for (const f of files) {
      expect(readFileSync(join(dir, f), 'utf8'), f).not.toMatch(/NetSteps/);
    }
  });

  it('has no unsafe real-computer commands and no real servers', () => {
    for (const f of files) {
      const text = readFileSync(join(dir, f), 'utf8');
      expect(text, f).not.toMatch(UNSAFE);
      expect(text, f).not.toMatch(/\b8\.8\.8\.8\b|\b1\.1\.1\.1\b/);
    }
  });

  it('the real-computer part never names a command that changes a connection', () => {
    const text = readFileSync(join(dir, 'real.tsx'), 'utf8');
    expect(text).not.toMatch(SIMULATOR_ONLY);
  });

  it('the lab says the changing commands are for the simulator only', () => {
    const text = readFileSync(join(dir, 'lab.tsx'), 'utf8');
    expect(text).toContain('exist only in this simulator');
    expect(text).toContain('Do not');
  });
});

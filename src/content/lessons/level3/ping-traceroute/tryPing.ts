// The try-it of lesson 3.8: one ping with a chosen TTL on the lesson network.
// Pure TypeScript: no React. The verdict comes from `ipPing`, the printed line
// from the practice terminal's own `ping` command, so the lesson never words an
// answer by hand.
import { emptyLanState } from '@/netcore/lan';
import { ipPing } from '@/netcore/ipEngine';
import { runCommand } from '@/netcore/terminal';
import type { TerminalOs } from '@/netcore/terminal';
import { TARGET, traceNet } from './labNet';

export type TryOptions = {
  /** The TTL of the ping, a whole number from 1 to 255. */
  ttl: number;
  /** R2 forwards but sends no ICMP errors. */
  silentR2: boolean;
  /** R2 has no row for the way back to PC1. */
  brokenReturn: boolean;
  os: TerminalOs;
};

export type TryResult = {
  verdict: 'reply' | 'expired' | 'timeout';
  /** The address that answered, or null when nothing did. */
  from: string | null;
  /** The first answer line the practice terminal prints, or a note when it prints none. */
  line: string;
  /** One or two plain sentences about what happened. */
  meaning: string;
};

const NO_LINE =
  'No line is printed. Linux prints nothing for a ping that got no answer.';

/** The first answer line of a `ping` output, or a note when Linux printed none. */
export function firstLine(lines: string[], os: TerminalOs): string {
  const found =
    os === 'windows'
      ? lines[1]
      : lines.find((l) => l.startsWith('64 bytes') || l.startsWith('From '));
  return found ?? NO_LINE;
}

/**
 * Pings 192.168.2.10 from PC1 with the given TTL and says what came back.
 * @throws RangeError unless `ttl` is a whole number from 1 to 255.
 */
export function tryPing(opts: TryOptions): TryResult {
  if (!Number.isInteger(opts.ttl) || opts.ttl < 1 || opts.ttl > 255) {
    throw new RangeError(
      `tryPing needs a TTL from 1 to 255, got ${String(opts.ttl)}`,
    );
  }
  const net = traceNet({
    silentR2: opts.silentR2,
    brokenReturn: opts.brokenReturn,
  });
  const r = ipPing(net, emptyLanState(), 'pc1', TARGET, { ttl: opts.ttl });
  const flag = opts.os === 'windows' ? '-i' : '-t';
  const typed = `ping ${flag} ${String(opts.ttl)} ${TARGET}`;
  const line = firstLine(runCommand(net, 'pc1', typed, opts.os).lines, opts.os);
  if (r.outcome === 'ok') {
    return {
      verdict: 'reply',
      from: TARGET,
      line,
      meaning: `The request had enough TTL to reach PC2, and the reply found its way back. The reply arrived with TTL ${String(r.replyTtl ?? 0)}.`,
    };
  }
  if (r.outcome === 'ttl-exceeded' && r.errorFrom !== undefined) {
    return {
      verdict: 'expired',
      from: r.errorFrom,
      line,
      meaning: `The TTL ran out at the router that owns ${r.errorFrom}. That router sent back an ICMP time exceeded message (type 11, code 0). The answer is from a router, not from the target.`,
    };
  }
  const reason =
    opts.brokenReturn && opts.ttl >= 2
      ? 'R2 has no row for the way back to PC1, so nothing it sends to PC1 can travel on.'
      : opts.silentR2 && opts.ttl === 2
        ? 'The packet ran out at R2, but R2 is set to send no ICMP messages.'
        : 'Nothing came back.';
  return {
    verdict: 'timeout',
    from: null,
    line,
    meaning: `${reason} From PC1's side the cause is invisible: it sees only silence.`,
  };
}

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { curriculum } from '../src/content/curriculum.ts';
import { buildSitemap } from './make-seo.ts';

function locs(xml: string): string[] {
  return [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1] ?? '');
}

describe('buildSitemap with Level 3 (real curriculum)', () => {
  const urls = locs(buildSitemap('https://example.test', curriculum));
  const lessonUrls = urls.filter((u) => u.includes('/learn/level-'));

  it('lists the twenty lesson URLs of Levels 1 to 3 in course order', () => {
    const expected = curriculum
      .slice(0, 3)
      .flatMap((level) => level.lessons)
      .map((l) => `https://example.test/learn/${l.levelId}/${l.id}`);
    expect(expected).toHaveLength(20);
    expect(lessonUrls.slice(0, 20)).toEqual(expected);
    expect(lessonUrls.slice(12, 20)).toEqual(
      [
        'l3-ipv4',
        'l3-subnetting-cidr',
        'l3-vlsm',
        'l3-ipv6',
        'l3-routers-routing-tables',
        'l3-nat',
        'l3-dhcp',
        'l3-ping-traceroute',
      ].map((id) => `https://example.test/learn/level-3/${id}`),
    );
  });
});

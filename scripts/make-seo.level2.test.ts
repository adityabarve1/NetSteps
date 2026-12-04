// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { curriculum } from '../src/content/curriculum.ts';
import { buildSitemap } from './make-seo.ts';

function locs(xml: string): string[] {
  return [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1] ?? '');
}

describe('buildSitemap with Levels 1 and 2 built (real curriculum)', () => {
  const urls = locs(buildSitemap('https://example.test', curriculum));
  const lessonUrls = urls.filter((u) => u.includes('/learn/level-'));

  it('lists all twelve lesson URLs, in course order', () => {
    expect(lessonUrls).toEqual(
      curriculum
        .flatMap((level) => level.lessons)
        .filter((lesson) => lesson.built)
        .map((l) => `https://example.test/learn/${l.levelId}/${l.id}`),
    );
    expect(lessonUrls).toHaveLength(12);
    expect(lessonUrls.slice(6)).toEqual(
      [
        'l2-osi-tcpip',
        'l2-encapsulation',
        'l2-ethernet-and-mac-addresses',
        'l2-switches',
        'l2-arp',
        'l2-error-detection',
      ].map((id) => `https://example.test/learn/level-2/${id}`),
    );
  });

  it('lists no Level 3 to 7 lesson, and 16 URLs in all', () => {
    expect(urls.some((u) => /\/level-[3-7]\//.test(u))).toBe(false);
    expect(urls).toHaveLength(16);
  });
});

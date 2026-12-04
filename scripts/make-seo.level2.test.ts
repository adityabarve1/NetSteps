// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { curriculum } from '../src/content/curriculum.ts';
import { buildSitemap } from './make-seo.ts';

function locs(xml: string): string[] {
  return [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1] ?? '');
}

describe('buildSitemap (real curriculum)', () => {
  const urls = locs(buildSitemap('https://example.test', curriculum));
  const lessonUrls = urls.filter((u) => u.includes('/learn/level-'));

  it('lists one URL per built lesson, in course order, and none for unbuilt lessons', () => {
    expect(lessonUrls).toEqual(
      curriculum
        .flatMap((level) => level.lessons)
        .filter((lesson) => lesson.built)
        .map((l) => `https://example.test/learn/${l.levelId}/${l.id}`),
    );
    const unbuilt = curriculum
      .flatMap((level) => level.lessons)
      .filter((lesson) => !lesson.built);
    for (const lesson of unbuilt) {
      expect(lessonUrls.some((u) => u.endsWith(`/${lesson.id}`))).toBe(false);
    }
    // Levels 1 and 2 lead the list, in order.
    expect(lessonUrls.slice(6, 12)).toEqual(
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

  it('has the four fixed URLs plus one per built lesson', () => {
    expect(urls).toHaveLength(4 + lessonUrls.length);
  });
});

import { describe, expect, it } from 'vitest';
import { curriculum } from '@/content/curriculum';
import type { LevelMeta } from '@/content/types';
import { builtLessonIds, firstUnbuiltLesson } from './curriculumTestKit';

const allBuilt: LevelMeta[] = curriculum.map((level) => ({
  ...level,
  lessons: level.lessons.map((lesson) => ({ ...lesson, built: true })),
}));

describe('firstUnbuiltLesson', () => {
  it('returns the first lesson in course order that is not built', () => {
    const found = firstUnbuiltLesson();
    expect(found).toBeDefined();
    expect(found?.lesson.built).toBe(false);
    expect(found?.lesson.levelId).toBe(found?.levelId);
    const lessons = curriculum.flatMap((level) => level.lessons);
    const at = lessons.findIndex((lesson) => lesson === found?.lesson);
    expect(at).toBeGreaterThanOrEqual(0);
    const before = lessons.slice(0, at);
    expect(before.every((lesson) => lesson.built)).toBe(true);
  });

  it('is the first Level 2 lesson while nothing in Level 2 is built', () => {
    const level2 = curriculum[1];
    if (level2?.lessons.some((lesson) => lesson.built) === true) return;
    expect(firstUnbuiltLesson()?.lesson.id).toBe('l2-osi-tcpip');
    expect(firstUnbuiltLesson()?.levelId).toBe('level-2');
  });

  it('returns undefined when every lesson is built', () => {
    expect(firstUnbuiltLesson(allBuilt)).toBeUndefined();
  });

  it('returns undefined for an empty curriculum', () => {
    expect(firstUnbuiltLesson([])).toBeUndefined();
  });
});

describe('builtLessonIds', () => {
  it('lists the built lessons in course order, starting with Level 1', () => {
    const ids = builtLessonIds();
    expect(ids.slice(0, 6)).toEqual([
      'l1-what-is-a-network',
      'l1-lan-wan-man',
      'l1-topologies',
      'l1-client-server-p2p',
      'l1-bandwidth-latency',
      'l1-packet-vs-circuit',
    ]);
  });

  it('lists all 47 lessons for a fully built fixture, and none for an empty one', () => {
    expect(builtLessonIds(allBuilt)).toHaveLength(47);
    expect(builtLessonIds([])).toEqual([]);
  });
});

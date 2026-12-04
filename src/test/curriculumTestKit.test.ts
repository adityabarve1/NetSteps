import { describe, expect, it } from 'vitest';
import { curriculum } from '@/content/curriculum';
import type { LevelMeta } from '@/content/types';
import {
  builtCount,
  builtLessonIds,
  firstUnbuiltLesson,
  lastBuiltLesson,
  levelsWithoutBuiltLessons,
} from './curriculumTestKit';

const noneBuilt: LevelMeta[] = curriculum.map((level) => ({
  ...level,
  lessons: level.lessons.map((lesson) => ({ ...lesson, built: false })),
}));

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

describe('builtCount', () => {
  it('counts the built lessons of the real curriculum', () => {
    expect(builtCount()).toBe(builtLessonIds().length);
    expect(builtCount()).toBeGreaterThanOrEqual(12);
  });

  it('counts every lesson of a fully built fixture, and none for an empty one', () => {
    expect(builtCount(allBuilt)).toBe(47);
    expect(builtCount(noneBuilt)).toBe(0);
    expect(builtCount([])).toBe(0);
  });
});

describe('levelsWithoutBuiltLessons', () => {
  it('is empty for a fully built fixture and for no levels', () => {
    expect(levelsWithoutBuiltLessons(allBuilt)).toEqual([]);
    expect(levelsWithoutBuiltLessons([])).toEqual([]);
  });

  it('lists all seven levels when nothing is built', () => {
    expect(levelsWithoutBuiltLessons(noneBuilt)).toHaveLength(7);
  });

  it('lists exactly the levels with no built lesson in the real curriculum', () => {
    const ids = levelsWithoutBuiltLessons().map((level) => level.id);
    expect(ids).toEqual(
      curriculum
        .filter((level) => !level.lessons.some((lesson) => lesson.built))
        .map((level) => level.id),
    );
    // Levels 1 and 2 are built; Levels 4 to 7 are not in Phase 3.
    expect(ids).not.toContain('level-1');
    expect(ids).not.toContain('level-2');
    expect(ids).toEqual(
      expect.arrayContaining(['level-4', 'level-5', 'level-6', 'level-7']),
    );
  });
});

describe('lastBuiltLesson', () => {
  it('is the last built lesson in course order', () => {
    const ids = builtLessonIds();
    const last = lastBuiltLesson();
    expect(last?.lesson.id).toBe(ids[ids.length - 1]);
    expect(last?.lesson.levelId).toBe(last?.levelId);
  });

  it('is the last lesson of the course for a fully built fixture', () => {
    const lessons = curriculum.flatMap((level) => level.lessons);
    expect(lastBuiltLesson(allBuilt)?.lesson.id).toBe(lessons.at(-1)?.id);
  });

  it('is undefined when nothing is built', () => {
    expect(lastBuiltLesson([])).toBeUndefined();
    expect(lastBuiltLesson(noneBuilt)).toBeUndefined();
  });
});

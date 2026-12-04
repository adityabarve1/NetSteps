import { curriculum } from '@/content/curriculum';
import type { LessonMeta, LevelId, LevelMeta } from '@/content/types';
import type { LessonId } from '@/progress/types';

// Helpers so tests never name a specific lesson as "not built yet": that stops
// being true the moment the lesson ships. Ask for whichever lesson is first
// without a build instead.

// The first lesson in course order with `built: false`, or undefined when every
// lesson is built.
export function firstUnbuiltLesson(
  levels: LevelMeta[] = curriculum,
): { levelId: LevelId; lesson: LessonMeta } | undefined {
  for (const level of levels) {
    const lesson = level.lessons.find((l) => !l.built);
    if (lesson !== undefined) return { levelId: level.id, lesson };
  }
  return undefined;
}

// Ids of the built lessons, in course order.
export function builtLessonIds(levels: LevelMeta[] = curriculum): LessonId[] {
  return levels.flatMap((level) =>
    level.lessons.filter((l) => l.built).map((l) => l.id),
  );
}

// How many lessons are built.
export function builtCount(levels: LevelMeta[] = curriculum): number {
  return builtLessonIds(levels).length;
}

// Levels with no built lesson at all (the ones the UI labels "Coming soon").
export function levelsWithoutBuiltLessons(
  levels: LevelMeta[] = curriculum,
): LevelMeta[] {
  return levels.filter((level) => !level.lessons.some((l) => l.built));
}

// The last built lesson in course order, or undefined when nothing is built.
export function lastBuiltLesson(
  levels: LevelMeta[] = curriculum,
): { levelId: LevelId; lesson: LessonMeta } | undefined {
  let last: { levelId: LevelId; lesson: LessonMeta } | undefined;
  for (const level of levels) {
    for (const lesson of level.lessons) {
      if (lesson.built) last = { levelId: level.id, lesson };
    }
  }
  return last;
}

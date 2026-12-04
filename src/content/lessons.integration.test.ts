// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { curriculum } from './curriculum';
import { glossary } from './glossary';
import { level3 } from './levels/level3';
import { loadLesson } from './loaders';
import type { Lesson, LessonMeta } from './types';

// Checks across every built lesson of every level. Per-lesson rules live in
// validate.test.ts and validateLesson.test.ts; the built set equals the
// registered loaders in curriculum.test.ts. This file only looks for clashes
// between lessons and for glossary links that point nowhere.

const here = import.meta.dirname;
const allLessons = curriculum.flatMap((level) => level.lessons);
const builtIds = allLessons.filter((l) => l.built).map((l) => l.id);

async function loadAll(): Promise<Lesson[]> {
  const lessons: Lesson[] = [];
  for (const id of builtIds) {
    const lesson = await loadLesson(id);
    if (lesson === undefined) throw new Error(`${id} did not load`);
    lessons.push(lesson);
  }
  return lessons;
}

function duplicates(values: string[]): string[] {
  return values.filter((value, i) => values.indexOf(value) !== i);
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [path]
      : [];
  });
}

describe('the built lessons together', () => {
  it('have at least four lessons to compare', () => {
    expect(builtIds.length).toBeGreaterThanOrEqual(4);
  });

  it('use a different primary simulation each', async () => {
    const ids = (await loadAll()).map((l) => l.primarySimulationId);
    expect(duplicates(ids)).toEqual([]);
  });

  it('use a different lab id each, across all lessons', async () => {
    const ids = (await loadAll()).flatMap((l) => l.labs.map((lab) => lab.id));
    expect(duplicates(ids)).toEqual([]);
  });

  it('list no lab id in the curriculum for more than one lesson', () => {
    const ids = curriculum.flatMap((level) =>
      level.lessons.flatMap((lesson) => lesson.labIds),
    );
    expect(duplicates(ids)).toEqual([]);
  });

  it('never repeat the same set of options in two quiz questions of one lesson', async () => {
    for (const lesson of await loadAll()) {
      const sets = lesson.quiz.map((q) =>
        JSON.stringify([...q.options].sort()),
      );
      expect(duplicates(sets), lesson.id).toEqual([]);
    }
  });

  it('use only <Term> ids that exist in the shared glossary', () => {
    const missing: string[] = [];
    for (const file of sourceFiles(join(here, 'lessons'))) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/<Term\s+id="([^"]+)"/g)) {
        const id = m[1] ?? '';
        if (!Object.hasOwn(glossary, id)) missing.push(`${file}: ${id}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('the glossary files', () => {
  it('have no duplicate keys, within or between files', () => {
    const dir = join(here, 'glossary');
    const files = readdirSync(dir).filter(
      (name) =>
        /^level\d/.test(name) &&
        name.endsWith('.ts') &&
        !name.endsWith('.test.ts'),
    );
    expect(files.length).toBeGreaterThanOrEqual(20);
    const keys = files.flatMap((name) =>
      [
        ...readFileSync(join(dir, name), 'utf8').matchAll(
          /^ {2}'?([\w-]+)'?: \{/gm,
        ),
      ].map((m) => m[1] ?? ''),
    );
    expect(keys.length).toBeGreaterThan(20);
    expect(duplicates(keys)).toEqual([]);
    expect(new Set(keys)).toEqual(new Set(Object.keys(glossary)));
  });
});

describe('Level 3 registries', () => {
  const dir = join(here, 'glossary');
  const L3_FILES = [
    'level3Core',
    'level3Ipv4',
    'level3Subnetting',
    'level3Vlsm',
    'level3Ipv6',
    'level3Routers',
    'level3Nat',
    'level3Dhcp',
    'level3PingTraceroute',
  ];

  it('has nine glossary files, each spread into the glossary exactly once', () => {
    const index = readFileSync(join(dir, 'index.ts'), 'utf8');
    for (const name of L3_FILES) {
      expect(existsSync(join(dir, `${name}.ts`)), name).toBe(true);
      expect(index.split(`...${name},`).length - 1, name).toBe(1);
    }
  });

  it('keeps the eight permanent Level 3 lesson ids, in spec order', () => {
    expect(level3.lessons.map((l) => l.id)).toEqual([
      'l3-ipv4',
      'l3-subnetting-cidr',
      'l3-vlsm',
      'l3-ipv6',
      'l3-routers-routing-tables',
      'l3-nat',
      'l3-dhcp',
      'l3-ping-traceroute',
    ]);
  });

  it('has a loader anchor comment for every Level 3 lesson, in course order', () => {
    const text = readFileSync(join(here, 'loaders.ts'), 'utf8');
    const at = level3.lessons.map((l) =>
      text.indexOf(`// ${l.id}
`),
    );
    for (const i of at) expect(i).toBeGreaterThan(0);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
});

describe('lesson folders', () => {
  const lessonsDir = join(here, 'lessons');
  const levelDirs = readdirSync(lessonsDir, { withFileTypes: true }).filter(
    (entry) => entry.isDirectory(),
  );

  // A lesson's folder is src/content/lessons/level<N>/<id without "l<N>-">.
  const folderOf = (lesson: LessonMeta) => {
    const level = curriculum.find((l) => l.id === lesson.levelId);
    const n = String(level?.number);
    return `level${n}/${lesson.id.slice(`l${n}-`.length)}`;
  };

  it('are named level<N>', () => {
    expect(levelDirs.length).toBeGreaterThan(0);
    for (const dir of levelDirs) expect(dir.name).toMatch(/^level[1-7]$/);
  });

  it('exist only for built lessons: no folder for an unbuilt lesson id', () => {
    const stray = allLessons
      .filter((lesson) => !lesson.built)
      .map(folderOf)
      .filter((folder) => existsSync(join(lessonsDir, folder)));
    expect(stray).toEqual([]);
  });

  it('exist for every built lesson, under level<N> of its own level', () => {
    for (const lesson of allLessons.filter((l) => l.built)) {
      expect(existsSync(join(lessonsDir, folderOf(lesson))), lesson.id).toBe(
        true,
      );
    }
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const OBJAVA = readFileSync('.github/workflows/objavi.yml', 'utf8');

describe('objavljivanje', () => {
  it('koristi samo alate zaključane na tačnu izmenu, jer oznaka kao v7 može da se premesti na drugi kod', () => {
    const alati = [...OBJAVA.matchAll(/uses: (\S+)/g)].map((m) => m[1]!);
    expect(alati).toHaveLength(4);
    for (const a of alati) expect(a).toMatch(/^actions\/[\w-]+@[0-9a-f]{40}$/);
  });

  it('ne pokreće skripte biblioteka, a pravo da objavi ima samo poslednji korak', () => {
    expect(OBJAVA).toContain('run: npm ci --ignore-scripts\n');
    expect(OBJAVA).toContain('persist-credentials: false');
    expect(OBJAVA.split('  objavi:')[0]).not.toMatch(/: write|pull_request/);
  });
});

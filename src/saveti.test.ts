import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IZVORI } from './izvori.ts';
import { promeniJezik } from './jezik.ts';
import { MERE_SUTA, orijentirZa } from './obrada/sazetak.ts';
import type { Ishod } from './podaci.ts';
import { analiza, sut } from './proba-zapisi.ts';
import { PRAVILA, savetZa } from './saveti.ts';
import { grupisi } from './trening.ts';

const DOBRO_STRANA = { 'ugao-lopte': 60, 'glava-dizanje': 10, 'koleno-cucanj': 110, 'lakat-posle': 170, 'trup-izbacaj': 0, ritam: 0.3, 'ruka-gore': 1.2 };
const DOBRO_SPREDA = {
  'lakat-u-stranu': 0, 'podlaktica-pre': 10, 'podlaktica-izbacaj': 10, 'pomocna-na-lopti': 0, 'pomocna-pusta': 0.05, 'pomocna-dlan-posle': 0,
  'pomocna-saka-posle': 0, 'kolena-cucanj': 1.2, stav: 1, 'trup-bocno-izbacaj': 0, 'glava-bocno-izbacaj': 0, 'ruka-gore': 1.2,
};
const DOBAR_SKOK = { ...DOBRO_STRANA, 'izbacaj-skok': 0, doskok: 0, 'visina-skoka': 0.3 };
const strana = (mere = {}, n = 5, ishodi: (Ishod | null)[] = []) =>
  analiza(Array.from({ length: n }, (_, i) => sut({ ...DOBRO_STRANA, ...mere }, ishodi[i] ?? null)));
const spreda = (mere = {}, n = 5) => analiza(Array.from({ length: n }, () => sut({ ...DOBRO_SPREDA, ...mere })), { pogled: 'spreda' });
const savet = (a: Parameters<typeof grupisi>[0], uzrast: number | null = 30) => savetZa(grupisi(a), uzrast);

describe('savet', () => {
  it('nema ga kad je šuteva malo, i kaže koliko treba', () => {
    const r = savet([strana({ 'trup-izbacaj': -20 }, 4)]);
    expect(r.savet).toBeNull();
    expect(r.nema).toContain('bar 5 šuteva');
    expect(savet([]).nema).toContain('najviše 0');
  });

  it('nema ga kad ništa ne odstupa', () => {
    const r = savet([strana(), spreda()]);
    expect(r).toMatchObject({ savet: null, kasnije: [] });
    expect(r.nema).toContain('ništa ne odstupa');
  });

  it('jedan je, a prvo ide stav, pa ostalo redom', () => {
    const r = savet([strana({ 'trup-izbacaj': -12, 'ruka-gore': 0.3, 'lakat-posle': 140, 'glava-dizanje': -20 }), spreda({ stav: 0.6 })]);
    expect(r.savet!.id).toBe('stav-uzak');
    expect(r.savet!.vidjeno).toContain('na 5 od 5 šuteva');
    expect(r.kasnije.map((k) => k.naslov.sr)).toEqual([
      'Diži se pravo naviše', 'Ruka ostaje gore dok lopta ne stigne do koša', 'Ispruži ruku do kraja', 'Pogled na obruč pre nego što lopta krene gore',
    ]);
  });

  it('ono što je u granicama greške merenja nije razlog za savet', () => {
    expect(savet([strana({ 'trup-izbacaj': -7.5, 'lakat-posle': 158, 'glava-dizanje': -7 })]).savet).toBeNull();
  });

  it('ravan šut se javlja prema udaljenosti, a strm nikad', () => {
    const ravan = (ugao: number, udaljenost: number | null) => {
      const a = strana({ 'ugao-lopte': ugao });
      return savet([{ ...a, udaljenost }]).savet?.id;
    };
    // Sa 3 m je donja granica 50°, a sa slobodnih bacanja 45°. Greška merenja je 3°.
    expect([ravan(46, 3), ravan(48, 3), ravan(46, 4.2), ravan(41, 4.2), ravan(41, null)]).toEqual(['ravan', undefined, undefined, 'ravan', 'ravan']);
    expect(ravan(85, 3)).toBeUndefined();
    expect(savet([strana({ 'ugao-lopte': 40 })]).savet!.vidjeno).toBe('Lopta izlazi iz šake ravno, u proseku pod 40°. Ispod orijentira je na 5 od 5 šuteva.');
  });

  it('skok šut: doskok na drugom mestu i izbačaj na padu, a rani izbačaj nije razlog', () => {
    const skok = (mere = {}, a = {}) => savet([{ ...strana({ ...DOBAR_SKOK, ...mere }), vrsta: 'skok', ...a }]).savet;
    expect(skok()).toBeNull();
    expect(skok({ doskok: -1.2 })!.vidjeno).toBe('Mesto doskoka je u proseku 1,2 stopala nazad od mesta odraza, a van orijentira je na 5 od 5 šuteva.');
    // Sme malo napred, a greška merenja je 0,2 stopala.
    expect([1.6, 1.9].map((doskok) => skok({ doskok })?.id)).toEqual([undefined, 'doskok']);
    expect(skok({ 'izbacaj-skok': 0.12 })!.vidjeno).toBe('Lopta napušta šaku kad telo već pada, u proseku 0,12 s posle vrha, i tako je na 5 od 5 šuteva.');
    expect(skok({ 'izbacaj-skok': -0.25 })).toBeNull();
    // Isti brojevi kad se šutira iz mesta ne znače ništa.
    expect(skok({ doskok: -1.2, 'izbacaj-skok': 0.12 }, { vrsta: 'mesto' })).toBeNull();
    const uStranu = { ...spreda({ 'doskok-u-stranu': -1 }), vrsta: 'skok' } as const;
    expect(savet([uStranu]).savet!.vidjeno).toContain('1,0 stopala ka pomoćnoj ruci od mesta odraza');
  });

  it('pomoćna ruka se ne ispravlja mlađima ni kad se uzrast ne zna', () => {
    const a = [spreda({ 'pomocna-dlan-posle': 55 })];
    expect(savet(a, 30).savet!.id).toBe('pomocna');
    expect(savet([spreda({ 'pomocna-na-lopti': -45 })], 14).savet!.id).toBe('pomocna-mesto');
    for (const [uzrast, zasto] of [[12, 'Mlađima'], [null, 'nisu upisani']] as const) {
      const r = savet(a, uzrast);
      expect(r.savet).toBeNull();
      expect(r.kasnije[0]!.odlozeno).toContain(zasto);
    }
  });

  it('po promašajima samo kad ih je dovoljno i kad je jedna vrsta jasno češća', () => {
    const id = (ishodi: Ishod[]) => savet([strana({}, ishodi.length, ishodi)]).savet?.id;
    expect(id(['kratak', 'kratak', 'kratak', 'kratak'])).toBeUndefined();
    expect(id(['kratak', 'kratak', 'kratak', 'kratak', 'dugacak'])).toBe('kratki');
    expect(id(['levo', 'desno', 'desno', 'desno', 'desno'])).toBe('u-stranu');
    expect(id(['kratak', 'dugacak', 'levo', 'desno', 'pogodak', 'kratak'])).toBeUndefined();
    expect(id(['pogodak', 'pogodak', 'pogodak', 'pogodak', 'pogodak', 'pogodak'])).toBeUndefined();
  });

  it('kad ništa drugo ne odstupa, savet je ono što se najviše razlikuje od šuta do šuta', () => {
    const a = strana();
    a.sutevi.forEach((s, i) => { s.mere['koleno-cucanj'] = [101, 112, 124, 105, 118][i]!; });
    const { savet: s } = savet([a]);
    expect(s!.id).toBe('isto');
    expect(s!.vidjeno).toContain('„Savijanje kolena“');
  });

  it('na engleskom je isti savet, sa engleskim brojevima', () => {
    promeniJezik('en');
    const skok = savet([{ ...strana({ ...DOBAR_SKOK, doskok: -1.2 }), vrsta: 'skok' }]).savet!;
    const isti = savet([strana({ 'ugao-lopte': 40 })]).savet!;
    promeniJezik('sr');
    expect(skok).toMatchObject({
      id: 'doskok',
      vidjeno: 'Compared with takeoff, the landing is 1.2 foot lengths backward on average, and it is outside the reference in 5 of 5 shots.',
    });
    expect(isti.vidjeno).toBe('The ball leaves the hand flat, at 40° on average. It is below the reference in 5 of 5 shots.');
  });
});

describe('izvori', () => {
  const struka = readFileSync(new URL('../docs/struka.md', import.meta.url), 'utf8');

  it('svaki savet i svaki orijentir ima izvor, i to isti kao u docs/struka.md', () => {
    const svi = [
      ...PRAVILA.map((p) => p.izvori),
      ...Object.values(MERE_SUTA).flat().flatMap((m) =>
        (['mesto', 'skok'] as const).flatMap((vrsta) => [orijentirZa(m, 3, vrsta)?.izvori ?? []].filter((i) => i.length))),
    ];
    for (const izvori of svi) {
      expect(izvori.length).toBeGreaterThan(0);
      for (const b of izvori) expect(IZVORI[b], String(b)).toBeDefined();
    }
    for (const [b, { adresa }] of Object.entries(IZVORI)) {
      expect(struka.split('\n').some((r) => r.startsWith(`${b}. `) && r.endsWith(adresa)), b).toBe(true);
    }
  });
});

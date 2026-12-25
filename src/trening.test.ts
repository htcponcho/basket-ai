import { describe, expect, it } from 'vitest';
import { MERE_SUTA } from './obrada/sazetak.ts';
import type { Vrsta } from './obrada/skok.ts';
import { analiza, sut } from './proba-zapisi.ts';
import { grupisi, oceni, oceniSve, poIshodu, ZA_POREDJENJE } from './trening.ts';

const mera = (id: string) => MERE_SUTA.strana.find((m) => m.id === id)!;
const grupa = (id: string, v: number[], udaljenost: number | null = 3, vrsta: Vrsta = 'mesto') =>
  ({ sutevi: v.map((x) => sut({ [id]: x })), udaljenost, vrsta });

describe('šta sme da se poredi', () => {
  it('samo snimci iste vrste šuta, sa iste strane, udaljenosti i istim brojem slika', () => {
    const s = [sut()];
    const g = grupisi([
      analiza(s), analiza(s), analiza(s, { fps: 119 }), analiza(s, { fps: 60 }), analiza(s, { udaljenost: 4.2 }),
      analiza(s, { pogled: 'spreda' }), analiza(s, { ruka: 'leva' }), analiza(s, { smer: -1 }), analiza(s, { metoda: 2 }), analiza(s, { igrac: 'b' }),
      analiza(s, { vrsta: 'skok' }), analiza(s, { vrsta: 'kretanje' }), analiza(s, { vrsta: null }),
    ]);
    // Bez upisane vrste je snimak iz vremena kad se nije razlikovala, i računa se kao šut iz mesta.
    expect(g.map((x) => x.analize.length)).toEqual([4, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  });

  it('kad udaljenost nije upisana, snimak je sam za sebe', () => {
    const g = grupisi([analiza([sut()], { udaljenost: null }), analiza([sut()], { udaljenost: null })]);
    expect(g).toHaveLength(2);
  });

  it('ono što nije šut se ne računa', () => {
    expect(grupisi([analiza([sut(), { ...sut(), nijeSut: true }])])[0]!.sutevi).toHaveLength(1);
  });
});

describe('ocena jedne mere', () => {
  it('sa manje od pet šuteva nema zaključka', () => {
    expect(oceni(mera('trup-izbacaj'), grupa('trup-izbacaj', [20, 20, 20, 20])).nalaz).toBeNull();
  });

  it('razlika od orijentira manja od greške merenja je samo „na granici“', () => {
    const polozaj = (x: number) => oceni(mera('trup-izbacaj'), grupa('trup-izbacaj', Array(6).fill(x))).nalaz!.polozaj;
    // Orijentir je −5 do 5, a greška 3.
    expect([-9, -7, 0, 5, 8, 8.5].map(polozaj)).toEqual(['ispod', 'granica', 'u', 'u', 'granica', 'iznad']);
  });

  it('mera bez orijentira nema položaj', () => {
    expect(oceni(mera('ritam'), grupa('ritam', Array(6).fill(0.3))).nalaz!.polozaj).toBeNull();
  });

  it('nejednako je samo kad je razlika veća od one koju pravi samo merenje', () => {
    const nejednako = (v: number[]) => oceni(mera('koleno-cucanj'), grupa('koleno-cucanj', v)).nalaz!.nejednako;
    expect(nejednako([108, 110, 112, 109, 111])).toBe(0);
    expect(nejednako([95, 110, 125, 100, 118])).toBeGreaterThan(5);
  });

  it('za skok šut važi drugi orijentir za koleno, a skok i doskok se ocenjuju samo tada', () => {
    const koleno = (vrsta: Vrsta) => oceni(mera('koleno-cucanj'), grupa('koleno-cucanj', Array(5).fill(124), 3, vrsta));
    expect([koleno('mesto'), koleno('skok')].map((x) => [x.nalaz!.polozaj, x.orijentir!.izvori])).toEqual([['u', [3, 4]], ['iznad', [29, 30, 31]]]);
    const mere = (vrsta: Vrsta) => oceniSve(grupisi([analiza([sut()], { vrsta })])[0]!).map((x) => x.mera.id);
    expect(mere('mesto')).not.toContain('doskok');
    expect(mere('skok')).toEqual(expect.arrayContaining([...mere('mesto'), 'doskok', 'izbacaj-skok', 'visina-skoka']));
    expect(mere('kretanje')).toEqual(mere('skok'));
  });

  it('koliko ruka treba da ostane gore zavisi od udaljenosti', () => {
    const od = (udaljenost: number | null) => oceni(mera('ruka-gore'), grupa('ruka-gore', Array(5).fill(1), udaljenost));
    expect(od(2).orijentir!.zona![0]).toBe(0.6);
    expect(od(6.75).orijentir!.zona![0]).toBe(1.3);
    expect(od(null).orijentir!.zona![0]).toBe(0.9);
    const ugao = (udaljenost: number | null) => oceni(mera('ugao-lopte'), grupa('ugao-lopte', Array(5).fill(47), udaljenost)).nalaz!.polozaj;
    expect([ugao(2), ugao(4), ugao(6.75), ugao(null)]).toEqual(['granica', 'u', 'u', 'u']);
    expect(od(6.75).nalaz!.polozaj).toBe('ispod');
  });
});

describe('pogodak i promašaj', () => {
  const sutevi = (pogodaka: number, promasaja: number, razlika: number) =>
    grupisi([analiza([
      ...Array.from({ length: pogodaka }, (_, i) => sut({ 'koleno-cucanj': 110 + (i % 5), ritam: 0.3 + (i % 3) / 100 }, 'pogodak')),
      ...Array.from({ length: promasaja }, (_, i) => sut({ 'koleno-cucanj': 110 + razlika + (i % 5), ritam: 0.3 + (i % 3) / 100 }, 'kratak')),
      sut({ 'koleno-cucanj': 60 }),
    ])])[0]!;

  it('bez dovoljno šuteva samo broji', () => {
    expect(poIshodu(sutevi(ZA_POREDJENJE, ZA_POREDJENJE - 1, 30))).toEqual({ pogodaka: 12, promasaja: 11, razlike: null });
  });

  it('kad ih ima dovoljno, prijavljuje samo pouzdanu razliku', () => {
    const { razlike } = poIshodu(sutevi(15, 15, 8));
    expect(razlike!.map((r) => r.mera.id)).toEqual(['koleno-cucanj']);
    expect(razlike![0]!.promasaj - razlike![0]!.pogodak).toBeCloseTo(8, 5);
    expect(poIshodu(sutevi(15, 15, 0)).razlike).toEqual([]);
  });
});

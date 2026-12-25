import { describe, expect, it } from 'vitest';
import { BROJEVA_KRETNJE } from './obrada/kretnja.ts';
import {
  aktivanIgrac, type Analiza, bezSameGodine, dan, type Igrac, jesteVrsta, napraviKopiju, odVrste, poDanima, type Podaci, pravi, procitajKopiju,
  PRVI, type SacuvanSut, spoji, ucinak, uzrast, vrstaSuta, vrsteNa,
} from './podaci.ts';

const igrac = (id: string, izmenjeno = 1): Igrac => ({ id, ime: `Igrač ${id}`, rodjen: '2014-05', ruka: 'desna', izmenjeno });
const sut = (s: Partial<SacuvanSut> = {}): SacuvanSut => ({
  vreme: 1.5, dizanje: -0.61, cucanj: -0.25, rucno: false, nijeSut: false, ishod: null, mere: { 'koleno-cucanj': 104.25 }, kretnja: null, ...s,
});
const analiza = (id: string, a: Partial<Analiza> = {}): Analiza => ({
  id, igrac: 'a', snimljeno: new Date(2026, 11, 24, 18, 5).getTime(), izmenjeno: 1, pogled: 'strana', vrsta: 'skok', ruka: 'desna', smer: 1,
  udaljenost: 4.6, nagib: -0.6, izvorNagiba: 'libela', metoda: 1, fps: 120, napomena: 'veče, „hladno“', sutevi: [sut()], ...a,
});

describe('rezervna kopija', () => {
  const kretnja = Int16Array.from({ length: BROJEVA_KRETNJE }, (_, i) => (i * 37) % 60_000 - 30_000);
  const podaci: Podaci = {
    igraci: [igrac('a'), { ...igrac('b'), rodjen: null, ruka: null }],
    analize: [
      analiza('1', { sutevi: [sut({ kretnja, ishod: 'kratak' }), sut({ vreme: null, dizanje: null, cucanj: null, nijeSut: true, mere: {} })] }),
      analiza('2', { igrac: 'b', udaljenost: null, nagib: null, izvorNagiba: null }),
      analiza('3', { vrsta: 'mesto', udaljenost: 4.2 }),
      analiza('4', { vrsta: 'kretanje', pogled: 'spreda' }),
    ],
  };

  it('vraća tačno ono što je sačuvano', () => {
    const { napravljena, ...isto } = procitajKopiju(napraviKopiju(podaci, 123));
    expect(napravljena).toBe(123);
    expect(isto).toEqual(podaci);
  });

  it('odbija tuđ, oštećen i noviji fajl', () => {
    for (const los of ['', 'zdravo', '[]', 'null', '{"vrsta":"nesto"}']) expect(() => procitajKopiju(los)).toThrow('nije rezervna kopija');
    const dobra = napraviKopiju(podaci, 1);
    expect(() => procitajKopiju(dobra.replace('"verzija":2', '"verzija":3'))).toThrow('novije verzije');
    const pokvari = (f: (z: { igraci: unknown[]; analize: Record<string, unknown>[] }) => void) => {
      const z = JSON.parse(dobra);
      f(z);
      return () => procitajKopiju(JSON.stringify(z));
    };
    expect(pokvari((z) => { z.analize[0]!.pogled = 'odozgo'; })).toThrow('oštećena');
    expect(pokvari((z) => { z.analize[0]!.snimljeno = 'juče'; })).toThrow('oštećena');
    expect(pokvari((z) => { delete z.analize[1]!.sutevi; })).toThrow('oštećena');
    expect(pokvari((z) => { (z.analize[0]!.sutevi as SacuvanSut[])[0]!.kretnja = 'AAAA' as never; })).toThrow('oštećena');
    for (const rodjen of ['2014', '2014-13', '2014-5', 'maj 2014.', true]) {
      expect(pokvari((z) => { (z.igraci[0] as Record<string, unknown>).rodjen = rodjen; })).toThrow('oštećena');
    }
    // Analiza bez svog igrača.
    expect(pokvari((z) => { z.igraci.pop(); })).toThrow('oštećena');
  });

  it('čita i kopiju iz vremena kad se vrsta šuta nije razlikovala', () => {
    const z = JSON.parse(napraviKopiju(podaci, 1));
    delete z.analize[0].vrsta;
    const { analize } = procitajKopiju(JSON.stringify(z));
    expect(analize.map((a) => [a.vrsta, vrstaSuta(a)])).toEqual([[null, 'mesto'], ['skok', 'skok'], ['mesto', 'mesto'], ['kretanje', 'kretanje']]);
    z.analize[0].vrsta = 'zakucavanje';
    expect(() => procitajKopiju(JSON.stringify(z))).toThrow('oštećena');
  });

  it('čita i kopiju iz vremena kad se upisivala samo godina rođenja, ali bez te godine', () => {
    const z = JSON.parse(napraviKopiju(podaci, 1));
    z.verzija = 1;
    z.igraci[0].rodjen = 2014;
    expect(procitajKopiju(JSON.stringify(z)).igraci).toEqual([{ ...igrac('a'), rodjen: null }, podaci.igraci[1]]);
  });

  it('polja koja aplikacija ne poznaje se ne prenose', () => {
    const z = JSON.parse(napraviKopiju(podaci, 1));
    z.igraci[0].tajna = 1;
    expect(procitajKopiju(JSON.stringify(z)).igraci[0]).toEqual(podaci.igraci[0]);
  });
});

describe('spajanje kopije sa onim što je na telefonu', () => {
  it('dodaje novo, zadržava novije i ništa ne briše', () => {
    const ovde: Podaci = { igraci: [igrac('a', 5)], analize: [analiza('1', { izmenjeno: 10 }), analiza('2', { izmenjeno: 10 }), analiza('9')] };
    const kopija: Podaci = {
      igraci: [igrac('a', 4), igrac('b')],
      analize: [analiza('1', { izmenjeno: 9 }), analiza('2', { izmenjeno: 11 }), analiza('3')],
    };
    const s = spoji(ovde, kopija);
    expect(s.upisi.igraci.map((i) => i.id)).toEqual(['b']);
    expect(s.upisi.analize.map((a) => a.id)).toEqual(['3', '2']);
    expect([s.novih, s.zamenjenih, s.istih]).toEqual([1, 1, 1]);
  });

  it('na prazan telefon vraća sve', () => {
    const kopija: Podaci = { igraci: [igrac('a')], analize: [analiza('1'), analiza('2')] };
    expect(spoji({ igraci: [], analize: [] }, kopija).upisi).toEqual(kopija);
  });
});

describe('pregled podataka', () => {
  it('dok niko nije izabran, igrač iz kopije ne postaje aktivan', () => {
    const drugi = { ...PRVI, id: 'a1', ime: 'Drugi' };
    expect(aktivanIgrac([drugi, PRVI], null)).toBe(PRVI);
    expect(aktivanIgrac([drugi, PRVI], 'a1')).toBe(drugi);
    // Izabran je u međuvremenu obrisan.
    expect(aktivanIgrac([drugi], 'nema')).toBe(drugi);
    expect(aktivanIgrac([], null)).toBe(PRVI);
  });

  it('snimci istog dana su zajedno, najnoviji prvi', () => {
    const u = (d: number, h: number) => new Date(2026, 11, d, h).getTime();
    const g = poDanima([analiza('1', { snimljeno: u(24, 18) }), analiza('2', { snimljeno: u(25, 9) }), analiza('3', { snimljeno: u(24, 20) })]);
    expect(g.map((x) => x.analize.map((a) => a.id))).toEqual([['2'], ['3', '1']]);
    expect(g[1]!.dan).toBe(dan(u(24, 1)));
  });

  it('u učinak ulaze samo pravi šutevi sa upisanim ishodom', () => {
    const s = [sut({ ishod: 'pogodak' }), sut({ ishod: 'levo' }), sut(), sut({ ishod: 'pogodak', nijeSut: true })];
    expect(ucinak(s)).toEqual({ pogodaka: 1, upisano: 2 });
    expect(pravi(analiza('1', { sutevi: s }))).toHaveLength(3);
  });

  it('uzrast su navršene godine, a mesec rođendana se računa kao da je rođendan već bio', () => {
    const [mart, maj, decembar] = [2, 4, 11].map((m) => new Date(2026, m, 1).getTime());
    expect([mart, maj, decembar].map((kada) => uzrast(igrac('a'), kada!))).toEqual([11, 12, 12]);
    expect(uzrast({ ...igrac('a'), rodjen: '2014-12' }, new Date(2026, 10, 30).getTime())).toBe(11);
    expect(uzrast({ ...igrac('a'), rodjen: '2014-01' }, new Date(2026, 0, 1).getTime())).toBe(12);
    expect(uzrast({ ...igrac('a'), rodjen: null }, 0)).toBeNull();
  });

  it('godina bez meseca, kako se ranije upisivala, se ne koristi', () => {
    const stari = { ...igrac('a'), rodjen: 2014 } as unknown as Igrac;
    expect(bezSameGodine(stari)).toEqual({ ...igrac('a'), rodjen: null });
    expect(bezSameGodine(igrac('a'))).toEqual(igrac('a'));
  });

  it('po vrsti šuta, a snimak bez upisane vrste je šut iz mesta', () => {
    const sve = [analiza('1', { vrsta: 'kretanje' }), analiza('2', { vrsta: null }), analiza('3', { vrsta: 'mesto' })];
    expect(odVrste(sve, null)).toEqual(sve);
    expect(odVrste(sve, 'mesto').map((a) => a.id)).toEqual(['2', '3']);
    expect(odVrste(sve, 'skok')).toEqual([]);
    expect(vrsteNa(sve)).toEqual(['mesto', 'kretanje']);
    expect(['mesto', 'skok', 'kretanje', 'toString', '1766-720', '', undefined].map(jesteVrsta)).toEqual([true, true, true, false, false, false, false]);
  });
});

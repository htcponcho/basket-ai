import { describe, expect, it, vi } from 'vitest';
import { BROJEVA_KRETNJE } from './obrada/kretnja.ts';
import {
  aktivanIgrac, type Analiza, bezSameGodine, dan, type Igrac, jesteVrsta, napraviKopiju, odVrste, otvoriKopiju, poDanima, type Podaci, pravi, procitajKopiju,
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
    expect(procitajKopiju(napraviKopiju(podaci, 123))).toEqual({ ...podaci, napravljena: 123, ostecenih: 0 });
  });

  type Sirovo = { napravljena: unknown; igraci: Record<string, unknown>[]; analize: (Record<string, unknown> & { sutevi: Record<string, unknown>[] })[] };
  const izmenjena = (f: (z: Sirovo) => void, p = podaci) => {
    const z = JSON.parse(napraviKopiju(p, 1)) as Sirovo;
    f(z);
    return procitajKopiju(JSON.stringify(z));
  };

  it('odbija tuđ, oštećen i noviji fajl', () => {
    for (const los of ['', 'zdravo', '[]', 'null', '{"vrsta":"nesto"}']) expect(() => procitajKopiju(los)).toThrow('nije rezervna kopija');
    const dobra = napraviKopiju(podaci, 1);
    expect(() => procitajKopiju(dobra.replace('"verzija":2', '"verzija":3'))).toThrow('novije verzije');
    for (const deo of ['igraci', 'analize'] as const) expect(() => izmenjena((z) => { z[deo] = {} as never; }), deo).toThrow('oštećena');
    for (const v of [1e300, -1, 'juče']) expect(() => izmenjena((z) => { z.napravljena = v; })).toThrow('oštećena');
    // Kad ne može da se pročita nijedan snimak, bolje je to reći nego prijaviti da je sve vraćeno.
    expect(() => izmenjena((z) => { for (const a of z.analize) a.pogled = 'odozgo'; })).toThrow('oštećena');
  });

  it('preskače samo pokvaren snimak, a broji i nemoguće vrednosti, jer bi neke od njih oborile svaki ekran', () => {
    const vreme = [1e300, -1, Date.UTC(2100, 0) + 1, 'juče'];
    const slucajevi: Record<string, unknown[]> = {
      pogled: ['odozgo'], vrsta: ['zakucavanje'], snimljeno: vreme, izmenjeno: vreme, id: ['', 'a/b', 'a#b', 'a'.repeat(101)], igrac: ['nema ga'],
      fps: [-5, 1e300], udaljenost: [-1, 1e300], nagib: [1e300], metoda: [0, 1e300], sutevi: [undefined, [], Array(2001).fill(sut())],
    };
    const uSutu: Record<string, unknown[]> = {
      vreme: [1e300], dizanje: [-1e300], mere: [null, { stav: 1e308 }, { stav: null }], kretnja: ['AAAA'], ishod: ['mozda'],
    };
    const ostalo = { igraci: podaci.igraci, analize: podaci.analize.slice(1), napravljena: 1, ostecenih: 1 };
    const probaj = (polja: Record<string, unknown[]>, gde: (z: Sirovo) => Record<string, unknown>) => {
      for (const [polje, vrednosti] of Object.entries(polja)) {
        for (const v of vrednosti) expect(izmenjena((z) => { gde(z)[polje] = v; }), `${polje}: ${JSON.stringify(v)?.slice(0, 40)}`).toEqual(ostalo);
      }
    };
    probaj(slucajevi, (z) => z.analize[0]!);
    probaj(uSutu, (z) => z.analize[0]!.sutevi[0]!);
  });

  it('zbog nečitljivog podatka o igraču ne gubi njegove snimke', () => {
    const { igraci, analize, ostecenih } = izmenjena((z) => Object.assign(z.igraci[0]!, { ime: 5, rodjen: '9999-12', ruka: 'obe', izmenjeno: 1e300 }));
    expect(igraci[0]).toEqual({ id: 'a', ime: '?', rodjen: null, ruka: null, izmenjeno: 0 });
    expect([analize, ostecenih]).toEqual([podaci.analize, 0]);
    for (const rodjen of ['2014', '2014-13', '2014-5', 'maj 2014.', '0000-01', true, 2014]) {
      expect(izmenjena((z) => { z.igraci[0]!.rodjen = rodjen; }).igraci[0], String(rodjen)).toEqual({ ...igrac('a'), rodjen: null });
    }
    // Bez igrača nema ni kome da pripadaju.
    expect(izmenjena((z) => { z.igraci.pop(); })).toMatchObject({ igraci: [podaci.igraci[0]], ostecenih: 1 });
  });

  it('prima i najneobičnije što aplikacija može da sačuva', () => {
    const krajnosti = analiza('4102444800000-86400', {
      snimljeno: Date.UTC(2100, 0), fps: 960, udaljenost: 28, nagib: -90, metoda: 9, napomena: 'a'.repeat(500),
      sutevi: [sut({ vreme: 3600, dizanje: -30, mere: { stav: 5000, 'mera iz neke buduće verzije': -720 } }), ...Array.from({ length: 1200 }, () => sut())],
    });
    const sve = { igraci: [igrac('a'), PRVI, igrac(crypto.randomUUID(), 0)], analize: [krajnosti, analiza('0-2', { snimljeno: 0, izmenjeno: 0, fps: 0 })] };
    expect(izmenjena(() => undefined, sve)).toEqual({ ...sve, napravljena: 1, ostecenih: 0 });
  });

  it('tuđ fajl odbija po prvim znakovima, a da ga ceo ne učita', async () => {
    const film = new Blob(['{"film": 1}']);
    const ceo = vi.spyOn(film, 'text');
    await expect(otvoriKopiju(film)).rejects.toThrow('nije rezervna kopija');
    expect(ceo).not.toHaveBeenCalled();
    expect((await otvoriKopiju(new Blob([napraviKopiju(podaci, 5)]))).napravljena).toBe(5);
  });

  it('čita i kopiju iz vremena kad se vrsta šuta nije razlikovala', () => {
    const z = JSON.parse(napraviKopiju(podaci, 1));
    delete z.analize[0].vrsta;
    const { analize } = procitajKopiju(JSON.stringify(z));
    expect(analize.map((a) => [a.vrsta, vrstaSuta(a)])).toEqual([[null, 'mesto'], ['skok', 'skok'], ['mesto', 'mesto'], ['kretanje', 'kretanje']]);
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

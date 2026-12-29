import { describe, expect, it } from 'vitest';
import { type Analiza, dan, type Ishod } from './podaci.ts';
import { analiza, sut } from './proba-zapisi.ts';
import { PRAVILA } from './saveti.ts';
import { type Spisak, spisakZa } from './spisak.ts';

const DAN = 86_400_000;
const POCETAK = new Date(2026, 9, 5, 17).getTime();
const kada = (d: number) => POCETAK + d * DAN;

const DOBRO_STRANA = { 'ugao-lopte': 56, 'glava-dizanje': 10, 'koleno-cucanj': 110, 'lakat-posle': 170, 'trup-izbacaj': 0, ritam: 0.3, 'ruka-gore': 1.2 };
const DOBRO_SPREDA = { 'pomocna-na-lopti': 0, 'pomocna-dlan-posle': 0, 'kolena-cucanj': 1.2, stav: 1, 'trup-bocno-izbacaj': 0, 'ruka-gore': 1.2 };
const snimak = (d: number, sutevi: ReturnType<typeof sut>[], a: Partial<Analiza> = {}) => analiza(sutevi, { snimljeno: kada(d), ...a });
const strana = (d: number, mere = {}, a: Partial<Analiza> = {}, n = 5) => snimak(d, Array.from({ length: n }, () => sut({ ...DOBRO_STRANA, ...mere })), a);
const spreda = (d: number, mere = {}, a: Partial<Analiza> = {}, n = 5) =>
  snimak(d, Array.from({ length: n }, () => sut({ ...DOBRO_SPREDA, ...mere })), { pogled: 'spreda', metoda: 2, ...a });

const posle = (d: number, analize: Analiza[], uzrast: number | null = 30) => spisakZa(analize, dan(kada(d)), uzrast);
const kratko = ({ sada, ceka, sredjeno }: Spisak) => ({
  sada: sada && `${sada.pravilo.id} ${sada.stanje}`,
  ceka: ceka.map((s) => `${s.pravilo.id} ${s.stanje}`),
  sredjeno: sredjeno.map((s) => s.pravilo.id),
});

describe('spisak za vežbanje', () => {
  it('posle prvog treninga: prvo što se vežba, a ostalo čeka istim redom kao u savetu', () => {
    const s = posle(0, [strana(0, { 'ruka-gore': 0.3, 'lakat-posle': 140 }), spreda(0, { stav: 0.6 })]);
    expect(kratko(s)).toEqual({ sada: 'stav-uzak vidjeno', ceka: ['ruka-gore vidjeno', 'lakat-posle vidjeno'], sredjeno: [] });
    expect(s.sada!.vidjeno).toContain('na 5 od 5 šuteva');
  });

  it('sređeno je tek kad je dobro na dva treninga zaredom', () => {
    const a = [spreda(0, { stav: 0.6 }), spreda(2, { stav: 0.95 }), spreda(5, { stav: 1 })];
    expect(kratko(posle(0, a)).sada).toBe('stav-uzak vidjeno');
    expect(kratko(posle(2, a)).sada).toBe('stav-uzak dobro');
    const s = posle(5, a);
    expect(kratko(s)).toEqual({ sada: null, ceka: [], sredjeno: ['stav-uzak'] });
    expect(s.sredjeno[0]!).toMatchObject({ kada: dan(kada(0)), dobro: [dan(kada(2)), dan(kada(5))] });
  });

  it('na granici nije dobro, i prekida niz', () => {
    // Orijentir je od 0,8, a merenje greši oko 0,05.
    const a = [spreda(0, { stav: 0.6 }), spreda(1, { stav: 0.9 }), spreda(2, { stav: 0.77 }), spreda(3, { stav: 0.9 })];
    expect([1, 2, 3].map((d) => kratko(posle(d, a)).sada)).toEqual(['stav-uzak dobro', 'stav-uzak granica', 'stav-uzak dobro']);
  });

  const kroz = (...stavovi: number[]) => stavovi.map((stav, d) => spreda(d, { stav }));

  it('kad se posle sređenog jasno pogorša, vraća se odmah, i opet traži dva dobra treninga', () => {
    const a = kroz(0.6, 0.9, 1, 0.6, 1, 1, 0.6);
    expect(posle(0, a).sada!.ponovo).toBe(false);
    expect(kratko(posle(2, a)).sredjeno).toEqual(['stav-uzak']);
    for (const d of [3, 6]) {
      expect(posle(d, a)).toMatchObject({ sada: { stanje: 'vidjeno', ponovo: true }, sredjeno: [] });
    }
    expect(posle(4, a)).toMatchObject({ sada: { stanje: 'dobro', ponovo: true }, sredjeno: [] });
    expect(kratko(posle(5, a))).toEqual({ sada: null, ceka: [], sredjeno: ['stav-uzak'] });
  });

  it('kad je posle sređenog opet na granici, prvi put se to vidi, a drugi put zaredom se vraća', () => {
    const a = kroz(0.6, 0.9, 1, 0.77, 0.77, 1, 1);
    expect(posle(2, a).sredjeno[0]!.slabi).toEqual([]);
    expect(posle(3, a).sredjeno[0]!.slabi).toEqual([dan(kada(3))]);
    expect(posle(4, a)).toMatchObject({ sada: { stanje: 'granica', ponovo: true, slabi: [dan(kada(3)), dan(kada(4))] }, sredjeno: [] });
    expect(kratko(posle(5, a)).sada).toBe('stav-uzak dobro');
    expect(kratko(posle(6, a)).sredjeno).toEqual(['stav-uzak']);
    // Između je bilo dobro, pa nije zaredom.
    const naizmenicno = kroz(0.6, 0.9, 1, 0.77, 1, 0.77);
    expect(posle(4, naizmenicno).sredjeno[0]!.slabi).toEqual([]);
    expect(posle(5, naizmenicno).sredjeno[0]!.slabi).toHaveLength(1);
  });

  it('i kad se vrati na snimku bez udaljenosti, ostaje na spisku dok se ne proveri', () => {
    const a = [...kroz(0.6, 0.9, 1), spreda(3, { stav: 0.6 }, { udaljenost: null }), strana(4), spreda(5), spreda(6)];
    expect(posle(3, a)).toMatchObject({ sada: { stanje: 'vidjeno', ponovo: true }, sredjeno: [] });
    expect(posle(4, a)).toMatchObject({ sada: { stanje: 'nije', ponovo: true, drugde: true, kada: dan(kada(3)) }, sredjeno: [] });
    expect(kratko(posle(5, a)).sada).toBe('stav-uzak dobro');
    expect(kratko(posle(6, a)).sredjeno).toEqual(['stav-uzak']);
    // Takav snimak prekida i niz koji još nije završen, pa i kad je istog dana na drugom snimku bilo dobro.
    const usput = [...kroz(0.6, 0.9, 1), spreda(2, { stav: 0.6 }, { udaljenost: null }), spreda(3)];
    expect(posle(2, usput)).toMatchObject({ sada: { stanje: 'vidjeno', ponovo: false }, sredjeno: [] });
    expect(kratko(posle(3, usput)).sada).toBe('stav-uzak dobro');
  });

  it('svako pravilo se posle sređenog vrati kad se greška vrati', () => {
    const rucno = (d: number, kratkih: number) => snimak(d, Array.from({ length: 5 }, (_, k) => sut({ ...DOBRO_STRANA, 'ruka-gore': k < kratkih ? 0.3 : 1.2 })));
    const uz = (d: number, ishodi: Ishod[]) => snimak(d, ishodi.map((i) => sut(DOBRO_STRANA, i)));
    const koleno = (d: number, v: number[]) => snimak(d, v.map((k) => sut({ ...DOBRO_STRANA, 'koleno-cucanj': k })));
    const [kratki, razni]: Ishod[][] = [['kratak', 'kratak', 'kratak', 'kratak', 'dugacak'], ['kratak', 'levo', 'dugacak', 'desno', 'dugacak']];
    const [seta, isto] = [[101, 112, 124, 105, 118], [110, 110, 110, 110, 110]];
    for (const [id, lose, dobro] of [
      ['ruka-gore', (d: number) => rucno(d, 4), (d: number) => rucno(d, 0)],
      ['kratki', (d: number) => uz(d, kratki!), (d: number) => uz(d, razni!)],
      ['isto', (d: number) => koleno(d, seta!), (d: number) => koleno(d, isto!)],
    ] as const) {
      const a = [lose(0), dobro(1), dobro(2), lose(3)];
      expect(kratko(posle(2, a)).sredjeno, id).toEqual([id]);
      expect(posle(3, a), id).toMatchObject({ sada: { pravilo: { id }, stanje: 'vidjeno', ponovo: true }, sredjeno: [] });
    }
  });

  it('ne može da bude sređeno po snimku sa druge strane, druge udaljenosti, druge vrste šuta ili sa premalo šuteva', () => {
    const vidjeno = spreda(0, { stav: 0.6 });
    for (const drugi of [
      (d: number) => strana(d), (d: number) => spreda(d, {}, { udaljenost: 6 }), (d: number) => spreda(d, {}, { vrsta: 'skok' }),
      (d: number) => spreda(d, {}, { fps: 60 }), (d: number) => spreda(d, {}, {}, 4),
    ]) {
      expect(kratko(posle(2, [vidjeno, drugi(1), drugi(2)]))).toEqual({ sada: 'stav-uzak nije', ceka: [], sredjeno: [] });
    }
  });

  it('dok na jednom mestu nije sređeno, nije sređeno', () => {
    const daleko = { udaljenost: 6 };
    const a = [
      spreda(0, { stav: 0.6 }), spreda(0, { stav: 0.6 }, daleko), spreda(1), spreda(2), spreda(2, { stav: 0.7 }, daleko),
      spreda(3, {}, daleko), spreda(4, {}, daleko),
    ];
    expect(kratko(posle(2, a)).sada).toBe('stav-uzak vidjeno');
    expect(posle(3, a).sada).toMatchObject({ stanje: 'dobro', grupa: { udaljenost: 6 } });
    expect(kratko(posle(4, a)).sredjeno).toEqual(['stav-uzak']);
  });

  it('bez udaljenosti se ne poredi, i ne vuče se u sledeće treninge', () => {
    const a = [0, 1, 2].map((d) => spreda(d, { stav: d ? 1 : 0.6 }, { udaljenost: null }));
    expect(kratko(posle(0, a)).sada).toBe('stav-uzak vidjeno');
    expect(kratko(posle(2, a))).toEqual({ sada: null, ceka: [], sredjeno: [] });
  });

  it('prvo ide ono što je viđeno na ovom treningu, pa ono od ranije', () => {
    const s = posle(1, [spreda(0, { stav: 0.6 }), strana(1, { 'lakat-posle': 140, 'glava-dizanje': -20 })]);
    expect(kratko(s)).toEqual({ sada: 'lakat-posle vidjeno', ceka: ['glava vidjeno', 'stav-uzak nije'], sredjeno: [] });
  });

  it('kasniji treninzi i mereno na stariji način ne ulaze', () => {
    expect(kratko(posle(0, [spreda(0, { stav: 0.6 }), spreda(1), spreda(2)])).sredjeno).toEqual([]);
    expect(kratko(posle(1, [spreda(0, { stav: 0.6 }, { metoda: 1 }), spreda(1)]))).toEqual({ sada: null, ceka: [], sredjeno: [] });
  });

  it('pomoćna ruka mlađima čeka uzrast i nikad nije ono što se sada vežba', () => {
    const a = [spreda(0, { 'pomocna-dlan-posle': 55 })];
    expect(kratko(posle(0, a, 30)).sada).toBe('pomocna vidjeno');
    for (const uzrast of [12, null]) {
      const s = posle(0, a, uzrast);
      expect(s.sada).toBeNull();
      expect(s.ceka[0]!.odlozeno).toContain('tek od 14. godine');
    }
  });

  it('ruka gore: jedan kratak šut od pet je u redu, dva nisu', () => {
    const ruka = (d: number, kratkih: number) =>
      snimak(d, Array.from({ length: 5 }, (_, k) => sut({ ...DOBRO_STRANA, 'ruka-gore': k < kratkih ? 0.3 : 1.2 })));
    expect(kratko(posle(1, [ruka(0, 4), ruka(1, 1)])).sada).toBe('ruka-gore dobro');
    expect(kratko(posle(1, [ruka(0, 4), ruka(1, 2)])).sada).toBe('ruka-gore granica');
  });

  it('promašaji se gledaju sa istog mesta, svejedno odakle je snimano', () => {
    const uz = (d: number, ishodi: Ishod[], a: Partial<Analiza> = {}) => snimak(d, ishodi.map((i) => sut(DOBRO_STRANA, i)), a);
    const vidjeno = uz(0, ['kratak', 'kratak', 'kratak', 'kratak', 'dugacak']);
    const stanje = (...a: Analiza[]) => kratko(posle(1, [vidjeno, ...a])).sada;
    expect(stanje(uz(1, ['kratak', 'kratak', 'levo', 'dugacak', 'desno']))).toBe('kratki dobro');
    expect(stanje(uz(1, ['kratak', 'kratak', 'kratak', 'levo', 'dugacak', 'desno']))).toBe('kratki granica');
    expect(stanje(uz(1, ['kratak', 'levo', 'dugacak', 'desno']))).toBe('kratki nije');
    expect(stanje(uz(1, ['kratak', 'levo', 'dugacak', 'desno', 'desno'], { udaljenost: 5 }))).toBe('kratki nije');
    expect(stanje(snimak(1, (['kratak', 'levo', 'dugacak', 'desno', 'desno'] as const).map((i) => sut(DOBRO_SPREDA, i)), { pogled: 'spreda', metoda: 2 }))).toBe('kratki dobro');
    // Kad skoro sve ulazi, promašaja je premalo za udeo, a jasno je da više nije problem.
    const ulazi = Array<Ishod>(9).fill('pogodak');
    expect(stanje(uz(1, [...ulazi, 'kratak']))).toBe('kratki dobro');
    expect(stanje(uz(1, [...ulazi, 'promasaj']))).toBe('kratki nije');
  });

  it('ujednačenost se proverava na istoj meri na kojoj je viđena', () => {
    const koleno = [101, 112, 124, 105, 118];
    const seta = snimak(0, koleno.map((k) => sut({ ...DOBRO_STRANA, 'koleno-cucanj': k })));
    expect(kratko(posle(0, [seta])).sada).toBe('isto vidjeno');
    expect(kratko(posle(1, [seta, strana(1)])).sada).toBe('isto dobro');
    const { 'koleno-cucanj': _, ...bezKolena } = DOBRO_STRANA;
    expect(kratko(posle(1, [seta, snimak(1, Array.from({ length: 5 }, () => sut(bezKolena)))])).sada).toBe('isto nije');
  });

  it('svako pravilo ume da kaže da je sređeno, a dok ga ima nikad to ne kaže', () => {
    const mere: Record<string, [object, 'strana' | 'spreda', object?]> = {
      'stav-uzak': [{ stav: 0.6 }, 'spreda'], 'stav-sirok': [{ stav: 1.6 }, 'spreda'], trup: [{ 'trup-izbacaj': -12 }, 'strana'],
      doskok: [{ doskok: -1.2 }, 'strana', { doskok: 0 }], kasno: [{ 'izbacaj-skok': 0.12 }, 'strana', { 'izbacaj-skok': 0 }],
      'ruka-gore': [{ 'ruka-gore': 0.3 }, 'spreda'], 'lakat-posle': [{ 'lakat-posle': 140 }, 'strana'], ravan: [{ 'ugao-lopte': 40 }, 'strana'],
      glava: [{ 'glava-dizanje': -20 }, 'strana'], pomocna: [{ 'pomocna-dlan-posle': 55 }, 'spreda'], 'pomocna-mesto': [{ 'pomocna-na-lopti': -45 }, 'spreda'],
    };
    const ostala = PRAVILA.filter((p) => !mere[p.id]).map((p) => p.id);
    expect(ostala).toEqual(['kratki', 'u-stranu', 'isto']);
    for (const [id, [lose, pogled, dobro = {}]] of Object.entries(mere)) {
      const vrsta = ['doskok', 'kasno'].includes(id) ? 'skok' : 'mesto';
      const na = pogled === 'strana' ? strana : spreda;
      const a = [na(0, lose, { vrsta }), na(1, dobro, { vrsta }), na(2, dobro, { vrsta })];
      expect(kratko(posle(0, a)).sada, id).toBe(`${id} vidjeno`);
      expect(kratko(posle(2, a)).sredjeno, id).toEqual([id]);
      expect(posle(3, [...a, na(3, lose, { vrsta })]), id).toMatchObject({ sada: { pravilo: { id }, stanje: 'vidjeno', ponovo: true }, sredjeno: [] });
      expect(kratko(posle(2, [0, 1, 2].map((d) => na(d, lose, { vrsta })))).sredjeno, id).toEqual([]);
    }
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { izracunaj, libelaZa, pocetniIzbori, vrednostiIz, zaIstoriju } from './analiza.ts';
import type { Nalaz, OpisSnimka } from './obrada/poruke.ts';
import { suter } from './obrada/proba-suter.ts';
import { nadjiSuteve } from './obrada/sutevi.ts';
import { osobine } from './obrada/uglovi.ts';
import type { Analiza, Igrac } from './podaci.ts';

const pokret = suter({ izbacaji: [1.5, 4], trajanje: 6, usporenje: 4 });
const o = osobine(pokret.tacke, pokret.vremena.length)!;
const nalaz: Nalaz = { pokret, osobine: { ...o, nagib: 1 }, sutevi: nadjiSuteve(pokret, o) };
const opis = { snimljeno: 1_000_000, frejmovi: { fps: 30, broj: pokret.vremena.length }, usporenje: 4 } as OpisSnimka;
const igrac: Igrac = { id: 'a', ime: 'A', rodjen: null, ruka: null, izmenjeno: 1 };
const obradi = (stara?: Analiza, promene = {}) =>
  zaIstoriju(nalaz, opis, izracunaj(nalaz, null, { ...pocetniIzbori(nalaz, igrac, 4.6, stara), ...promene }), 7);

describe('zapis za istoriju', () => {
  it('ima izmereno za svaki šut, u stvarnom vremenu i kad je snimak usporen', () => {
    const a = obradi();
    expect(a).toMatchObject({ igrac: 'a', pogled: 'strana', ruka: 'desna', udaljenost: 4.6, nagib: 1, izvorNagiba: 'pozadina', fps: 120 });
    expect(a.sutevi.map((s) => s.vreme)).toEqual([expect.closeTo(1.5, 1), expect.closeTo(4, 1)]);
    expect(a.sutevi[0]!.cucanj).toBeCloseTo(-0.25, 1);
    expect(a.sutevi[0]!.mere['koleno-cucanj']).toBeCloseTo(105, -1);
    expect(a.sutevi[0]!.kretnja).not.toBeNull();
  });

  it('ponovna obrada zadržava ono što je korisnik upisao', () => {
    const prva = obradi();
    const [s1, s2] = [prva.sutevi[0]!, prva.sutevi[1]!];
    const stara: Analiza = {
      ...prva, igrac: 'b', ruka: 'leva', pogled: 'spreda', napomena: 'x', nagib: -2, izvorNagiba: 'rucno',
      sutevi: [{ ...s1, ishod: 'kratak' }, { ...s2, nijeSut: true, rucno: true, vreme: s2.vreme! + 0.05 }],
    };
    const nova = obradi(stara);
    expect(nova).toMatchObject({ igrac: 'b', ruka: 'leva', pogled: 'spreda', napomena: 'x', nagib: -2, izvorNagiba: 'rucno' });
    expect(nova.sutevi[0]).toMatchObject({ ishod: 'kratak', rucno: false });
    expect(nova.sutevi[1]).toMatchObject({ nijeSut: true, rucno: true });
    expect(nova.sutevi[1]!.vreme).toBeCloseTo(s2.vreme! + 0.05, 2);
  });

  it('kad se broj šuteva promeni, upisano ide uz šut u isto vreme', () => {
    const a = obradi();
    const nova = obradi({ ...a, sutevi: [{ ...a.sutevi[1]!, ishod: 'levo' }] });
    expect(nova.sutevi.map((s) => s.ishod)).toEqual([null, 'levo']);
  });

  it('ono što nije šut zadržava brojeve, ali se ne prikazuje', () => {
    const a = obradi();
    a.sutevi[1]!.nijeSut = true;
    expect(Object.keys(a.sutevi[1]!.mere).length).toBeGreaterThan(3);
    for (const [prvi, drugi] of vrednostiIz(a)) {
      expect(prvi).not.toBeUndefined();
      expect(drugi).toBeNull();
    }
  });
});

describe('nagib iz libele', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('ima prednost nad pozadinom, a uz stari snimak se uzima ono što je sačuvano', () => {
    vi.stubGlobal('localStorage', { getItem: () => null });
    const stara: Analiza = { ...obradi(), nagib: 0.4, izvorNagiba: 'libela' };
    expect(libelaZa(opis)).toBeNull();
    const libela = libelaZa(opis, stara);
    expect(izracunaj(nalaz, libela, pocetniIzbori(nalaz, igrac, null, stara))).toMatchObject({ izvorNagiba: 'libela', o: { nagib: 0.4 } });
  });
});

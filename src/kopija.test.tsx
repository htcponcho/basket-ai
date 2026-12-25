import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Pocetna } from './ekrani/Pocetna.tsx';
import { promeniJezik } from './jezik.ts';
import { poslednjaKopija, stanjeKopije, vanKopije } from './kopija.ts';
import { PRVI } from './podaci.ts';
import { analiza } from './proba-zapisi.ts';

vi.mock('./bezMreze.ts', () => ({ useIkonica: () => null }));

const SADA = new Date(2026, 11, 25, 12).getTime();

describe('podsetnik na rezervnu kopiju', () => {
  let zapisano: string | null = null;
  beforeEach(() => {
    vi.useFakeTimers({ now: SADA });
    vi.stubGlobal('localStorage', { getItem: () => zapisano, setItem: () => undefined });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
  });
  afterEach(() => {
    promeniJezik('sr');
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const snimci = [analiza([], { izmenjeno: SADA - 3000 }), analiza([], { izmenjeno: SADA - 1000 })];

  it('broji samo ono što je novo ili izmenjeno posle kopije', () => {
    expect([null, SADA - 5000, SADA - 2000, SADA - 1000].map((k) => vanKopije(snimci, k))).toEqual([2, 2, 1, 0]);
  });

  it('na početnoj piše samo dok nešto nije u kopiji', () => {
    zapisano = null;
    expect([stanjeKopije([]), stanjeKopije(snimci)]).toEqual(['Izvoz i uvoz podataka', 'Još nije napravljena']);
    zapisano = String(SADA - 2000);
    expect(stanjeKopije(snimci)).toBe('Nije u kopiji: 1 snimak');
    promeniJezik('en');
    expect(stanjeKopije(snimci)).toBe('Not in the backup: 1 clip');
    zapisano = String(SADA);
    expect(stanjeKopije(snimci)).toBe('Export and import data');
  });

  it('početna ga zaista prikazuje', () => {
    zapisano = null;
    const skladiste = { podaci: { igraci: [PRVI], analize: snimci }, aktivan: PRVI };
    const html = renderToStaticMarkup(<Pocetna skladiste={skladiste as never} obrada={{} as never} bezMreze={{ zameni: null } as never} />);
    expect(html).toContain('<strong>Rezervna kopija</strong><span>Još nije napravljena</span>');
  });

  it('besmisleno zapamćeno vreme je isto kao da kopije nema', () => {
    for (zapisano of ['1e300', '-5', 'juče', '', String(SADA + 1)]) expect(poslednjaKopija(), zapisano).toBeNull();
    zapisano = String(SADA);
    expect(poslednjaKopija()).toBe(SADA);
  });

  it('radi i kad pregledač ne dozvoljava čuvanje', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('zabranjeno'); } });
    expect(stanjeKopije(snimci)).toBe('Još nije napravljena');
  });
});

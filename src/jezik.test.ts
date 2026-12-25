import { afterEach, describe, expect, it, vi } from 'vitest';

/** Jezik se čita jednom, pri učitavanju, pa svaki test učitava fajl iz početka. */
async function saZapamcenim(zapamceno: string | null) {
  vi.resetModules();
  const cuvanje = { getItem: () => zapamceno, setItem: vi.fn() };
  vi.stubGlobal('localStorage', cuvanje);
  return { ...(await import('./jezik.ts')), cuvanje };
}

describe('jezik', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('je srpski dok korisnik ne izabere engleski, a izbor se pamti', async () => {
    expect((await saZapamcenim(null)).jezik()).toBe('sr');
    expect((await saZapamcenim('nešto treće')).jezik()).toBe('sr');
    const { jezik, tr, promeniJezik, pratiJezik, cuvanje } = await saZapamcenim('en');
    expect([jezik(), tr('šut', 'shot'), tr({ sr: 'šut', en: 'shot' })]).toEqual(['en', 'shot', 'shot']);
    const javi = vi.fn();
    const odjavi = pratiJezik(javi);
    promeniJezik('sr');
    odjavi();
    promeniJezik('en');
    expect(javi).toHaveBeenCalledTimes(1);
    expect(cuvanje.setItem.mock.calls).toEqual([['jezik', 'sr'], ['jezik', 'en']]);
  });

  it('radi i kad pregledač ne dozvoljava čuvanje', async () => {
    vi.resetModules();
    const ne = () => {
      throw new Error('zabranjeno');
    };
    vi.stubGlobal('localStorage', { getItem: ne, setItem: ne });
    const { jezik, promeniJezik } = await import('./jezik.ts');
    promeniJezik('en');
    expect(jezik()).toBe('en');
  });

  it('poruka naše greške je na oba jezika, a tuđa ostaje kakva jeste', async () => {
    const { Greska, porukaGreske } = await saZapamcenim(null);
    expect(porukaGreske(new Greska('nema', 'none'))).toEqual({ sr: 'nema', en: 'none' });
    expect(porukaGreske(new TypeError('x is undefined'))).toEqual({ sr: 'x is undefined', en: 'x is undefined' });
    expect(porukaGreske('prekid')).toEqual({ sr: 'prekid', en: 'prekid' });
    const uvod = { sr: 'Nije uspelo', en: 'It failed' };
    expect(porukaGreske(new Error('no moov box'), uvod)).toEqual({ sr: 'Nije uspelo: no moov box', en: 'It failed: no moov box' });
    expect(porukaGreske(new Greska('nema', 'none'), uvod)).toEqual({ sr: 'nema', en: 'none' });
  });
});

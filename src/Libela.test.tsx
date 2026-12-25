import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Dozvola, Polozaj } from './libela.ts';
import { PrikazLibele } from './Libela.tsx';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/26.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) Chrome/159.0.0.0 Mobile Safari/537.36';

function crtaj(dozvola: Dozvola | null, stanje: 'cekam' | 'nema' | 'lezi' | Polozaj = 'cekam', userAgent = IPHONE): string {
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 5 });
  return renderToStaticMarkup(<PrikazLibele dozvola={dozvola} stanje={stanje} zapamceno={null} ukljuci={() => undefined} />);
}

describe('dozvola za libelu', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('dugme postoji samo dok korisnik još nije pitan', () => {
    expect(crtaj('treba')).toMatch(/<b lang="en">Allow<\/b>.*<button type="button">Uključi libelu<\/button>/);
    for (const d of [null, 'ima', 'odbijena'] as const) expect(crtaj(d)).not.toContain('<button');
  });

  it('kad je odbijena, piše kako da telefon ponovo pita, a na Androidu gde se to menja', () => {
    expect(crtaj('odbijena')).toContain('Zatvori do kraja aplikaciju');
    expect(crtaj('odbijena', 'cekam', ANDROID)).toContain('U podešavanjima pregledača');
  });

  it('kad nagib stiže, prikazuje se bez obzira na dozvolu', () => {
    vi.stubGlobal('screen', {});
    vi.stubGlobal('window', {});
    for (const d of [null, 'treba', 'ima'] as const) expect(crtaj(d, { nagib: 0.1, gledanje: 0, okret: 0 })).toContain('Levo-desno');
  });
});

describe('prikaz nagiba', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Za svaki smer: broj, mesto na skali i poruka. */
  function smerovi(nagib: number, gledanje: number) {
    vi.stubGlobal('screen', {});
    vi.stubGlobal('window', {});
    return [...crtaj('ima', { nagib, gledanje, okret: 0 }).matchAll(/<b class="[^"]*">([^<]+)<\/b>.*?tacka ova" style="left:([\d.]+)%.*?role="status">([^<]+)</g)]
      .map(([, stepeni, mesto, poruka]) => [stepeni, Number(mesto), poruka]);
  }

  it('oba smera pišu stepene sve do nule', () => {
    expect(smerovi(0, 0)).toEqual([['0,0°', 50, 'Pravo'], ['0,0°', 50, 'Pravo']]);
    expect(smerovi(-0.44, 0.62)).toEqual([['0,4°', expect.closeTo(54.4), 'Nagni ga još malo ulevo.'], ['0,6°', expect.closeTo(46.9), 'Pravo']]);
  });

  it('kaže na koju stranu da se nagne', () => {
    // Kamera gleda nagore kad je vrh telefona nagnut ka onome ko snima.
    expect(smerovi(3, 3.24)).toEqual([['3,0°', 20, 'Nagni ga udesno.'], ['3,2°', expect.closeTo(33.8), 'Nagni ga još malo napred, ka igraču.']]);
    expect(smerovi(-12, -14)).toEqual([['12,0°', 100, 'Nagni ga ulevo.'], ['14,0°', 100, 'Nagni ga nazad, ka sebi.']]);
  });
});

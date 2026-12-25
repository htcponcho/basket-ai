import { describe, expect, it } from 'vitest';
import { ADRESA, csp as napravi, CSP_RAZVOJ } from './csp.ts';

const CSP = napravi(ADRESA);

const pravilo = (csp: string, ime: string) =>
  csp.split('; ').find((p) => p.startsWith(`${ime} `))?.slice(ime.length + 1);

describe.each([['objavljena', CSP], ['razvojna', CSP_RAZVOJ]])('CSP: %s', (_, csp) => {
  it('podrazumevano zabranjuje sve', () => expect(pravilo(csp, 'default-src')).toBe("'none'"));
  it('dozvoljava vezu samo sa svojom adresom', () => expect(pravilo(csp, 'connect-src')).toBe("'self'"));
  it('nema nijednu spoljnu adresu', () => expect(csp.replace(`blob: ${ADRESA}sw.js;`, 'blob:;')).not.toMatch(/https?:|wss?:|\*/));
});

describe('objavljena CSP', () => {
  it('ne dozvoljava ubačene skripte', () => {
    expect(pravilo(CSP, 'script-src')).toBe("'self' 'wasm-unsafe-eval'");
  });
  it('radnika pušta samo iz blob adrese, jer on nasleđuje blokadu, i još samo sw.js', () => {
    expect(pravilo(CSP, 'worker-src')).toBe('blob: https://htcponcho.github.io/basket-ai/sw.js');
  });
});

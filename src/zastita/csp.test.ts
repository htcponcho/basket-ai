import { describe, expect, it } from 'vitest';
import { CSP, CSP_RAZVOJ } from './csp.ts';

const pravilo = (csp: string, ime: string) =>
  csp.split('; ').find((p) => p.startsWith(`${ime} `))?.slice(ime.length + 1);

describe.each([['objavljena', CSP], ['razvojna', CSP_RAZVOJ]])('CSP: %s', (_, csp) => {
  it('podrazumevano zabranjuje sve', () => expect(pravilo(csp, 'default-src')).toBe("'none'"));
  it('dozvoljava vezu samo sa svojom adresom', () => expect(pravilo(csp, 'connect-src')).toBe("'self'"));
  it('nema nijednu spoljnu adresu', () => expect(csp).not.toMatch(/https?:|wss?:|\*/));
});

describe('objavljena CSP', () => {
  it('ne dozvoljava ubačene skripte', () => {
    expect(pravilo(CSP, 'script-src')).toBe("'self' 'wasm-unsafe-eval'");
  });
  it('radnika pušta samo iz blob adrese, jer on nasleđuje blokadu', () => {
    expect(pravilo(CSP, 'worker-src')).toBe('blob:');
  });
});

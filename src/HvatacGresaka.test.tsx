/** Samo hvatanje radi tek u pregledaču, pa se ovde proverava šta se posle njega pamti i crta. */
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HvatacGresaka } from './HvatacGresaka.tsx';

function posleGreske(adresa: string): string {
  const h = new HvatacGresaka({ adresa, children: 'ekran' });
  expect(h.render()).toBe('ekran');
  h.state = { ...h.state, ...HvatacGresaka.getDerivedStateFromError(new RangeError('Invalid time value')) };
  return renderToStaticMarkup(h.render() as ReactElement);
}

describe('ekran koji ne može da se prikaže', () => {
  it('umesto bele strane kaže šta je bilo i nudi izlaz', () => {
    const html = posleGreske('istorija');
    for (const t of ['Podaci na uređaju nisu obrisani', 'Učitaj ponovo', 'Invalid time value']) expect(html).toContain(t);
  });

  it('ne šalje na ekran koji je upravo pao, a kopija može da se napravi i kad padne njena strana', () => {
    const izlazi = (adresa: string) => {
      const html = posleGreske(adresa);
      return [...[...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]), html.includes('Napravi kopiju')];
    };
    expect(izlazi('')).toEqual(['#/kopija', false]);
    expect(izlazi('istorija/skok')).toEqual(['#/', '#/kopija', false]);
    expect(izlazi('kopija')).toEqual(['#/', true]);
  });

  it('sa druge adrese kreće iz početka, a na istoj ne pokušava bez kraja', () => {
    const pao = { adresa: 'istorija', greska: { sr: 'x', en: 'x' } };
    expect(HvatacGresaka.getDerivedStateFromProps({ adresa: 'istorija' }, pao)).toBeNull();
    expect(HvatacGresaka.getDerivedStateFromProps({ adresa: 'kopija' }, pao)).toEqual({ adresa: 'kopija', greska: null });
  });
});

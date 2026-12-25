import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Ikonica } from './Ikonica.tsx';

const pregledac = vi.hoisted(() => ({ nudi: false }));
vi.mock('./bezMreze.ts', () => ({ useIkonica: () => (pregledac.nudi ? () => undefined : null) }));

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/159.0.0.0 Safari/537.36';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) Chrome/159.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/26.0 Mobile/15E148 Safari/604.1';

function crtaj(userAgent: string, nudi: boolean, { uputstvo = false, saIkonice = false } = {}): string {
  pregledac.nudi = nudi;
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 0 });
  vi.stubGlobal('matchMedia', () => ({ matches: saIkonice }));
  return renderToStaticMarkup(<Ikonica uputstvo={uputstvo} />);
}

describe('ikonica', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('na računaru se zove drugačije nego na telefonu, a kad je pregledač ne nudi, nema ničega', () => {
    expect(crtaj(WINDOWS, true)).toMatch(/<button.*>Dodaj ikonicu na računar<\/button>/);
    expect(crtaj(ANDROID, true)).toMatch(/<button.*>Dodaj ikonicu na telefon<\/button>/);
    expect(crtaj(WINDOWS, false, { uputstvo: true })).toBe('');
  });

  it('na Androidu bez dugmeta uputstvo stoji samo u podešavanjima', () => {
    expect(crtaj(ANDROID, false)).toBe('');
    expect(crtaj(ANDROID, false, { uputstvo: true })).toContain('tri tačke');
  });

  it('na iPhone-u je uputstvo umesto dugmeta, i na početnoj', () => {
    const html = crtaj(IPHONE, false);
    expect(html).toContain('Dodaj ikonicu na iPhone');
    expect(html).toContain('Add to Home Screen');
    expect(html).not.toContain('<button');
  });

  it('kad je aplikacija otvorena sa ikonice, više se ne nudi', () => {
    for (const [uredjaj, nudi] of [[WINDOWS, true], [ANDROID, false], [IPHONE, false]] as const) {
      expect(crtaj(uredjaj, nudi, { uputstvo: true, saIkonice: true })).toBe('');
    }
  });
});

import { type ReactNode } from 'react';

export interface Kolona {
  kljuc: number;
  /** Za čitač ekrana: šta je izmereno u ovoj koloni. */
  opis: string;
  /** Glavna vrednost i sve pojedinačne. Bez glavne vrednosti linija se tu prekida. */
  glavna: number | null;
  ostale: number[];
}

/** Lepi brojevi za skalu, dva do pet. */
export function podeoci(min: number, max: number): number[] {
  const grubo = (max - min) / 3;
  const red = 10 ** Math.floor(Math.log10(grubo));
  const korak = red * ([1, 2, 5, 10].find((k) => k * red >= grubo) ?? 10);
  const prvi = Math.ceil(min / korak - 1e-9);
  return Array.from({ length: Math.floor(max / korak + 1e-9) - prvi + 1 }, (_, i) => (prvi + i) * korak);
}

/** Najviše kolona na kojima se vide i pojedinačni šutevi. */
export const GUSTO = 20;

/**
 * Jedna kolona po treningu, istim razmakom. Dodir kolone je bira, a šta u njoj piše prikazuje strana koja crta grafikon.
 */
export function Grafikon({ kolone, od, doo, zona, krajevi, oznaka, izabrana, izaberi, ispod }: {
  kolone: Kolona[];
  od: number;
  doo: number;
  zona?: [number, number];
  krajevi?: [string, string];
  oznaka: (v: number) => string;
  izabrana: number;
  izaberi: (kljuc: number) => void;
  ispod: ReactNode;
}) {
  const y = (v: number) => (100 * (Math.min(doo, Math.max(od, v)) - od)) / (doo - od);
  const x = (i: number) => (100 * (i + 0.5)) / kolone.length;
  // Reči na krajevima skale i broj ne smeju da stanu jedno preko drugog.
  const brojevi = podeoci(od, doo).filter((v) => !krajevi || (y(v) > 17 && y(v) < 83));
  const delovi: string[][] = [[]];
  kolone.forEach((k, i) => {
    if (k.glavna === null) delovi.push([]);
    else delovi.at(-1)!.push(`${x(i)},${100 - y(k.glavna)}`);
  });
  return (
    <div className="grafikon">
      <div className="skala" aria-hidden="true">
        {krajevi && <><span className="gore">{krajevi[1]}</span><span className="dole">{krajevi[0]}</span></>}
        {brojevi.map((v) => <span key={v} style={{ bottom: `${y(v)}%` }}>{oznaka(v)}</span>)}
      </div>
      <div className="crtez">
        {zona && y(zona[1]) > y(zona[0]) && <i className="zona" style={{ bottom: `${y(zona[0])}%`, height: `${y(zona[1]) - y(zona[0])}%` }} />}
        {brojevi.map((v) => <i key={v} className="crta" style={{ bottom: `${y(v)}%` }} />)}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {delovi.map((d, i) => d.length > 1 && <polyline key={i} points={d.join(' ')} vectorEffect="non-scaling-stroke" />)}
        </svg>
        {kolone.map((k, i) => (
          <button
            key={k.kljuc}
            type="button"
            className={kolone.length > GUSTO ? 'gusto' : ''}
            style={{ left: `${x(i) - 50 / kolone.length}%`, width: `${100 / kolone.length}%` }}
            aria-label={k.opis}
            aria-pressed={k.kljuc === izabrana}
            onClick={() => izaberi(k.kljuc)}
            onMouseEnter={() => izaberi(k.kljuc)}
          >
            {kolone.length <= GUSTO && k.ostale.map((v, j) => <i key={j} className="tacka" style={{ bottom: `${y(v)}%` }} />)}
            {k.glavna !== null && <i className="tacka ova" style={{ bottom: `${y(k.glavna)}%` }} />}
          </button>
        ))}
      </div>
      <div className="ispod tiho">{ispod}</div>
    </div>
  );
}

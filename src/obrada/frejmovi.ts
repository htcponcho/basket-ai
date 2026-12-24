/** Računanje brzine snimka iz vremena pojedinačnih slika. Bez pregledača, da može da se testira. */

export interface StatistikaFrejmova {
  broj: number;
  trajanje: number;
  /** Prosečan broj slika u sekundi, onako kako je zapisano u fajlu. */
  fps: number;
  /** Najveći razmak između dve susedne slike, u odnosu na uobičajeni. 1 znači savršeno ravnomerno. */
  najveciRazmak: number;
}

function medijana(sortirano: number[]): number {
  const s = Math.floor(sortirano.length / 2);
  return sortirano.length % 2 ? sortirano[s]! : (sortirano[s - 1]! + sortirano[s]!) / 2;
}

/** `vremena` su u sekundama i ne moraju biti poređana (u fajlu idu redom dekodiranja). */
export function statistikaFrejmova(vremena: number[]): StatistikaFrejmova | null {
  if (vremena.length < 2) return null;
  const t = [...vremena].sort((a, b) => a - b);
  const razmaci = t.slice(1).map((v, i) => v - t[i]!);
  const raspon = t[t.length - 1]! - t[0]!;
  if (raspon <= 0) return null;
  const uobicajen = medijana([...razmaci].sort((a, b) => a - b));
  const fps = razmaci.length / raspon;
  return {
    broj: t.length,
    trajanje: raspon + uobicajen,
    fps,
    najveciRazmak: uobicajen > 0 ? Math.max(...razmaci) / uobicajen : Infinity,
  };
}

/**
 * Android u usporene snimke upisuje kojom brzinom je kamera stvarno snimala.
 * Fajl tada može da se pušta na 30 slika u sekundi iako je snimljen na 120.
 */
export function brzinaKamere(oznake: Record<string, unknown> | undefined): number | null {
  const v = oznake?.['com.android.capture.fps'];
  let broj = NaN;
  if (typeof v === 'number') broj = v;
  else if (typeof v === 'string') broj = Number.parseFloat(v);
  else if (v instanceof Uint8Array && v.byteLength === 4) {
    broj = new DataView(v.buffer, v.byteOffset, 4).getFloat32(0);
  }
  return Number.isFinite(broj) && broj > 0 ? broj : null;
}

/** Koliko puta je snimak usporen. 1 znači da se pušta stvarnom brzinom. */
export function usporenje(fpsFajla: number, fpsKamere: number | null): number {
  if (!fpsKamere) return 1;
  const odnos = fpsKamere / fpsFajla;
  return odnos > 1.1 ? odnos : 1;
}

/** Veličina na koju se slika smanjuje pre prepoznavanja tela, bez povećavanja. */
export function umanji(sirina: number, visina: number, najduza: number): [number, number] {
  const k = Math.min(1, najduza / Math.max(sirina, visina));
  return [Math.round(sirina * k), Math.round(visina * k)];
}

/** Uzastopne slike za koje važi uslov, kao parovi [prva, poslednja]. */
export function opsezi(broj: number, uslov: (slika: number) => boolean): [number, number][] {
  const rezultat: [number, number][] = [];
  for (let i = 0; i < broj; i++) {
    if (!uslov(i)) continue;
    const poslednji = rezultat.at(-1);
    if (poslednji && poslednji[1] === i - 1) poslednji[1] = i;
    else rezultat.push([i, i]);
  }
  return rezultat;
}

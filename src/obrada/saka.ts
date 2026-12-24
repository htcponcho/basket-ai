/**
 * Pomoćna šaka oko izbačaja, iz modela šake. Model tela na šaci ima samo zglob i korene dva prsta.
 * Koliko je ovo tačno i zašto se za prste i palac ne piše broj: docs/struka.md, odeljak 5.
 */
import type { HandLandmarkerResult } from '@mediapipe/tasks-vision';
import { PO_SACI, type Saka, type Strana, tacka, uzmi } from './tacke.ts';

/** Koliko se pre i posle izbačaja gleda, u stvarnim sekundama. */
export const SAKA_PRE_S = 0.25;
export const SAKA_POSLE_S = 0.2;

/** Šaka dalje od zgloba koji je našao model tela, u dužinama trupa, nije ta šaka. */
const NAJDALJE = 0.35;

/** Zglob i koreni kažiprsta i malog prsta. Oni određuju ravan dlana i na njima model najmanje greši. */
const ZGLOB = 0;
const KAZIPRST = 5;
const MALI_PRST = 17;

/** Kvadrat na slici, u pikselima. */
export interface Isecak {
  x: number;
  y: number;
  stranica: number;
}

/** Deo slike oko šake. Na celoj slici je šaka premala da bi je model našao. */
export function isecakSake(tacke: Float32Array, slika: number, strana: Strana, trup: number): Isecak {
  const zglob = uzmi(tacke, slika, tacka('saka', strana));
  const a = uzmi(tacke, slika, tacka('prsti', strana));
  const b = uzmi(tacke, slika, tacka('mali', strana));
  // Sredina isečka je malo iznad korena prstiju, da stanu i ispruženi prsti i zglob.
  const sredina = (od: number, k1: number, k2: number) => od + 1.5 * ((k1 + k2) / 2 - od);
  return { x: sredina(zglob.x, a.x, b.x) - trup / 2, y: sredina(zglob.y, a.y, b.y) - trup / 2, stranica: trup };
}

/**
 * Okrenutost dlana gledano odozgo, u stepenima. 0 je dlan okrenut u stranu, ka lopti. Pozitivno je ka kameri,
 * to jest ka košu. Negativno je od kamere, a to dok je šaka na lopti znači da je ispred lopte.
 */
export function okretDlana(t: { x: number; y: number; z: number }[], strana: Strana): number {
  // Desna šaka je leva u ogledalu.
  const ogledalo = strana === 'leva' ? 1 : -1;
  const od = (i: number) => ({
    x: ogledalo * (t[i]!.x - t[ZGLOB]!.x),
    y: t[i]!.y - t[ZGLOB]!.y,
    z: t[i]!.z - t[ZGLOB]!.z,
  });
  const a = od(KAZIPRST);
  const b = od(MALI_PRST);
  // Pravac upravan na dlan, koji kod leve šake izlazi iz nadlanice.
  return (Math.atan2(a.x * b.y - a.y * b.x, a.y * b.z - a.z * b.y) * 180) / Math.PI;
}

/** Upisuje šaku koju je model našao u isečku. Vraća da li je to zaista tražena šaka. */
export function upisiSaku(
  saka: Saka, slika: number, nalaz: HandLandmarkerResult, isecak: Isecak, telo: Float32Array, trup: number,
): boolean {
  const zglob = uzmi(telo, slika, tacka('saka', saka.strana));
  const sve = nalaz.landmarks.map((l, k) => ({
    k,
    tacke: l.map((t) => [isecak.x + t.x * isecak.stranica, isecak.y + t.y * isecak.stranica] as const),
  }));
  const daljina = ({ tacke }: (typeof sve)[number]) => Math.hypot(tacke[ZGLOB]![0] - zglob.x, tacke[ZGLOB]![1] - zglob.y);
  // Na lopti su obe šake, pa se uzima bliža zglobu pomoćne ruke.
  const nasa = sve.sort((a, b) => daljina(a) - daljina(b))[0];
  if (!nasa || !(daljina(nasa) < NAJDALJE * trup)) return false;
  // Kad levu šaku proglasi za desnu, model je i dlan pogrešno okrenuo.
  if (nalaz.handedness[nasa.k]?.[0]?.categoryName !== (saka.strana === 'leva' ? 'Left' : 'Right')) return false;
  saka.tacke.set(nasa.tacke.flat(), slika * PO_SACI);
  saka.dlan[slika] = okretDlana(nalaz.worldLandmarks[nasa.k]!, saka.strana);
  return true;
}

/** Položaji tačaka tela kroz ceo snimak. Numeracija je iz MediaPipe modela. */

export const BROJ_TACAKA = 33;
/** Po tački: x i y u pikselima slike i vidljivost od 0 do 1. */
export const POLJA = 3;
export const PO_SLICI = BROJ_TACAKA * POLJA;
/** Glava, ruke i trup sa kukovima su prvih 25 tačaka, a za njima idu kolena, članci i stopala. */
export const GORNJI_DEO = 25 * POLJA;

export type Strana = 'desna' | 'leva';
export const STRANE: Strana[] = ['desna', 'leva'];

export const NOS = 0;
/** Spoljni ugao oka. */
export const OKO: Record<Strana, number> = { leva: 3, desna: 6 };
/** Leva strana tela. Desna tačka je uvek za jedan veća. Na šaci su to koreni kažiprsta i malog prsta. */
const LEVA = { uho: 7, rame: 11, lakat: 13, saka: 15, mali: 17, prsti: 19, kuk: 23, koleno: 25, clanak: 27, stopalo: 31 };
export type Deo = keyof typeof LEVA;

export function tacka(deo: Deo, strana: Strana): number {
  return LEVA[deo] + (strana === 'desna' ? 1 : 0);
}

export const druga = (s: Strana): Strana => (s === 'desna' ? 'leva' : 'desna');

/** Šaka ima 21 tačku, a svaka x i y u pikselima slike. */
export const PO_SACI = 21 * 2;

export interface Saka {
  /** Koja šaka je merena. */
  strana: Strana;
  /** Za svaku sliku `PO_SACI` brojeva. NaN gde šaka nije tražena ili nije pouzdano nađena. */
  tacke: Float32Array;
  /** Za svaku sliku okrenutost dlana u stepenima: vidi `okretDlana`. */
  dlan: Float32Array;
}

/** Gde je sredina lopte u nekom trenutku, u pikselima i stvarnim sekundama. */
export interface MestoLopte {
  t: number;
  x: number;
  y: number;
}

/** Putanja lopte posle jednog izbačaja, kao kosi hitac. U pikselima i stvarnim sekundama, a naniže je pozitivno. */
export interface Let {
  /** Vreme izbačaja, za koje važe mesto i brzina. */
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Poluprečnik lopte. */
  r: number;
  /** Do kog vremena i na koliko slika se lopta videla. */
  doo: number;
  slika: number;
  /** Koliko ugao šeta kad se izostavi deo slika, u stepenima. */
  greska: number;
  /** Mesta na kojima je lopta viđena posle `doo`, dokle god se vidi: najdalje do koša. Služi samo za crtanje. */
  dalje?: MestoLopte[];
}

export interface Pokret {
  sirina: number;
  visina: number;
  /** Vreme svake slike u fajlu, u sekundama. */
  vremena: Float64Array;
  /** Koliko puta je snimak usporen. 1 znači da se pušta stvarnom brzinom. */
  usporenje: number;
  /** Za svaku sliku `PO_SLICI` brojeva. NaN gde telo, ili njegov gornji deo, nije pouzdano nađeno. */
  tacke: Float32Array;
  /** Pomoćna šaka oko izbačaja. Meri se samo na snimku spreda. */
  saka?: Saka;
  /** Let lopte na šutevima na kojima se dovoljno vidi. Meri se samo na snimku sa strane. */
  lopta?: Let[];
}

export interface T {
  x: number;
  y: number;
  /** Vidljivost po modelu, 0–1. */
  v: number;
}

export function uzmi(tacke: Float32Array, slika: number, redniBroj: number): T {
  const o = slika * PO_SLICI + redniBroj * POLJA;
  return { x: tacke[o]!, y: tacke[o + 1]!, v: tacke[o + 2]! };
}

export function medijana(v: number[]): number {
  return v.length ? [...v].sort((a, b) => a - b)[v.length >> 1]! : NaN;
}

export const imaTelo = (tacke: Float32Array, slika: number): boolean => !Number.isNaN(tacke[slika * PO_SLICI]);

/** Stvarno vreme slike u sekundama, i kad je snimak usporen. */
export const sekunda = (p: Pokret, slika: number): number => p.vremena[slika]! / p.usporenje;

/** Prva slika od zadatog vremena, u stvarnim sekundama. */
export function slikaOd(p: Pokret, vreme: number): number {
  let a = 0;
  let b = p.vremena.length;
  while (a < b) {
    const s = (a + b) >> 1;
    if (sekunda(p, s) < vreme) a = s + 1;
    else b = s;
  }
  return a;
}

/** Redni brojevi slika između dva vremena, u stvarnim sekundama. */
export function slikeIzmedju(p: Pokret, od: number, doo: number): number[] {
  const slike: number[] = [];
  for (let i = slikaOd(p, od); i < p.vremena.length && sekunda(p, i) <= doo; i++) slike.push(i);
  return slike;
}

/** Slika čije je vreme najbliže traženom. `vremena` su poređana. */
export function najblizaSlika(vremena: Float64Array, vreme: number): number {
  let a = 0;
  let b = vremena.length - 1;
  while (b - a > 1) {
    const s = (a + b) >> 1;
    if (vremena[s]! <= vreme) a = s;
    else b = s;
  }
  return Math.abs(vremena[b]! - vreme) < Math.abs(vremena[a]! - vreme) ? b : a;
}

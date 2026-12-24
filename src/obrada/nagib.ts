/**
 * Nagib telefona, iz onoga što u pozadini stoji uspravno: stubova, vrata, prozora, ivica zgrada.
 * Telefon svoj nagib ne upisuje u snimak. Koliko je procena tačna: docs/struka.md, odeljak 5.
 */

/** Više slika istog snimka sabranih u jednu. Ono što stoji ostaje oštro, a igrač i lišće se razmažu. */
export interface Pozadina {
  sirina: number;
  visina: number;
  /** Prosečna osvetljenost piksela, 0–255, red po red. */
  siva: Float32Array;
  /** Koliko se piksel menja od slike do slike (standardno odstupanje). */
  nemir: Float32Array;
}

/** Prava, skoro uspravna ivica. */
export interface Linija {
  x: number;
  duzina: number;
  /** Otklon od uspravnog na slici, u stepenima. Pozitivno znači da je vrh udesno. */
  ugao: number;
  /** Prosečno odstupanje od prave, u pikselima. Stub je oko 0,1, a nogavica oko 0,4. */
  krivina: number;
}

/** Više od ovoga se ne traži: telefon toliko nagnut se vidi i golim okom. */
export const NAJVECI_NAGIB = 10;

const STEPEN = 180 / Math.PI;
/** Najslabija ivica, u nivoima sive po pikselu. */
const NAJSLABIJA_IVICA = 3;
/** Najkraća linija, u visinama slike. Prozor na zgradi preko puta igrališta je oko 0,025. */
const NAJKRACA = 0.02;
const NAJVECA_KRIVINA = 0.5;
/** Ivica stoji ako se piksel ne menja više od ovoga i od same jačine ivice. Šum noćnog snimka je oko 2. */
const MIRNO = 4;

/** Sabira slike jednog snimka u pozadinu. */
export function sabiracPozadine(sirina: number, visina: number) {
  const zbir = new Float32Array(sirina * visina);
  const kvadrati = new Float32Array(sirina * visina);
  let slika = 0;
  return {
    /** `rgba` su pikseli cele slike, kako ih daje platno. */
    dodaj(rgba: Uint8ClampedArray) {
      for (let i = 0, j = 0; i < zbir.length; i++, j += 4) {
        const v = 0.3 * rgba[j]! + 0.59 * rgba[j + 1]! + 0.11 * rgba[j + 2]!;
        zbir[i]! += v;
        kvadrati[i]! += v * v;
      }
      slika++;
    },
    pozadina: (): Pozadina => ({
      sirina,
      visina,
      siva: zbir.map((z) => z / slika),
      nemir: kvadrati.map((k, i) => Math.sqrt(Math.max(0, k / slika - (zbir[i]! / slika) ** 2))),
    }),
  };
}

/** Povezuje ivice nepokretnih stvari red po red i zadržava samo prave delove. */
export function uspravneLinije({ sirina: w, visina: h, siva: g, nemir }: Pozadina): Linija[] {
  const najkraca = NAJKRACA * h;
  const najstrmije = Math.tan((NAJVECI_NAGIB + 6) / STEPEN);
  const linije: Linija[] = [];

  /** Deli niz tačaka dok svaki deo nije prav. */
  const podeli = (xs: number[], ys: number[], od: number, doo: number) => {
    const n = doo - od;
    if (n < 8 || ys[doo - 1]! - ys[od]! < najkraca) return;
    let sx = 0;
    let sy = 0;
    for (let i = od; i < doo; i++) {
      sx += xs[i]!;
      sy += ys[i]!;
    }
    sx /= n;
    sy /= n;
    let sxy = 0;
    let syy = 0;
    for (let i = od; i < doo; i++) {
      sxy += (xs[i]! - sx) * (ys[i]! - sy);
      syy += (ys[i]! - sy) ** 2;
    }
    const nagib = sxy / syy;
    let zbir = 0;
    let najvece = 0;
    let gde = od;
    for (let i = od; i < doo; i++) {
      const e = Math.abs(xs[i]! - sx - nagib * (ys[i]! - sy));
      zbir += e * e;
      if (e > najvece) {
        najvece = e;
        gde = i;
      }
    }
    const krivina = Math.sqrt(zbir / n);
    if (krivina <= NAJVECA_KRIVINA && najvece < 4 * NAJVECA_KRIVINA) {
      const ugao = -Math.atan(nagib) * STEPEN;
      if (Math.abs(ugao) <= NAJVECI_NAGIB + 3) linije.push({ x: sx, duzina: ys[doo - 1]! - ys[od]!, ugao, krivina });
      return;
    }
    // Kad najviše odstupa sam kraj, tu nema šta da se odvoji, pa se deli na pola.
    const uSredini = gde - od > 0.05 * n && doo - gde > 0.05 * n;
    const rez = uSredini ? gde : (od + doo) >> 1;
    podeli(xs, ys, od, rez);
    podeli(xs, ys, rez, doo);
  };

  type Lanac = { znak: number; xs: number[]; ys: number[] };
  let aktivni: Lanac[] = [];
  const snaga = new Float32Array(w);
  const ivice = new Int32Array(w);
  const zavrsi = (l: Lanac) => podeli(l.xs, l.ys, 0, l.xs.length);

  for (let y = 1; y < h - 1; y++) {
    const r = y * w;
    for (let x = 1; x < w - 1; x++) {
      const i = r + x;
      snaga[x] = (g[i - w + 1]! + 2 * g[i + 1]! + g[i + w + 1]! - g[i - w - 1]! - 2 * g[i - 1]! - g[i + w - 1]!) / 8;
    }
    ivice.fill(-1);
    const xs: number[] = [];
    const znaci: number[] = [];
    for (let x = 2; x < w - 2; x++) {
      const s = Math.abs(snaga[x]!);
      const levo = Math.abs(snaga[x - 1]!);
      const desno = Math.abs(snaga[x + 1]!);
      if (s < NAJSLABIJA_IVICA || s < levo || s <= desno) continue;
      const i = r + x;
      const uspravno = (g[i + w - 1]! + 2 * g[i + w]! + g[i + w + 1]! - g[i - w - 1]! - 2 * g[i - w]! - g[i - w + 1]!) / 8;
      if (Math.abs(uspravno) > s * najstrmije + 1 || nemir[i]! > MIRNO + s) continue;
      ivice[x] = xs.length;
      // Vrh parabole kroz tri susedne vrednosti: mesto ivice tačnije od jednog piksela.
      xs.push(x + (levo - desno) / (2 * (levo - 2 * s + desno)));
      znaci.push(Math.sign(snaga[x]!));
    }

    const zauzeto = new Uint8Array(xs.length);
    const sledeci: Lanac[] = [];
    aktivni.sort((a, b) => b.xs.length - a.xs.length);
    for (const l of aktivni) {
      const k = l.xs.length - 1;
      const pre = k - 12;
      const smer = pre < 0 ? 0 : (l.xs[k]! - l.xs[pre]!) / (l.ys[k]! - l.ys[pre]!);
      const ocekivano = l.xs[k]! + smer * (y - l.ys[k]!);
      let naj = -1;
      let razlika = 1.25;
      for (let x = Math.max(0, Math.floor(ocekivano) - 2); x <= Math.min(w - 1, Math.ceil(ocekivano) + 2); x++) {
        const j = ivice[x]!;
        if (j < 0 || zauzeto[j] || znaci[j] !== l.znak) continue;
        const d = Math.abs(xs[j]! - ocekivano);
        if (d < razlika) {
          razlika = d;
          naj = j;
        }
      }
      if (naj >= 0) {
        zauzeto[naj] = 1;
        l.xs.push(xs[naj]!);
        l.ys.push(y);
        sledeci.push(l);
      } else if (y - l.ys[k]! <= 2) sledeci.push(l);
      else zavrsi(l);
    }
    for (let j = 0; j < xs.length; j++) if (!zauzeto[j]) sledeci.push({ znak: znaci[j]!, xs: [xs[j]!], ys: [y] });
    aktivni = sledeci;
  }
  aktivni.forEach(zavrsi);
  return linije;
}

/** Na koliko uskih kolona se deli slika. */
const KOLONA = 40;
/** Koliko linija sme da odstupi od zajedničkog nagiba, u stepenima. */
const ODSTUPANJE = 0.5;
/**
 * Kad je telefon nagnut i napred ili nazad, uspravne stvari se u slici razilaze: ugao se menja od levog do
 * desnog kraja. Uobičajeno i najviše, u stepenima od sredine do ivice slike.
 */
const SIRENJE = 1.9;
const NAJVECE_SIRENJE = 4.8;
/** Koliko brzo opada uticaj lošijih rešenja: sa ocenom manjom za desetinu utiče oko tri puta slabije. */
const OSTRINA = 12;

/**
 * Nagib oko koga se slaže najviše linija, na mestu `x` na slici, ili null kad nije sigurno.
 * Pojedinačna linija ume da vara: ograda se nakrivi, a drvo skoro nikad nije uspravno.
 */
export function nagibIzLinija(linije: Linija[], { sirina, visina }: Pick<Pozadina, 'sirina' | 'visina'>, x: number): number | null {
  // Stub ima dve ivice i često je isečen na više delova. Zato linije iz iste uske kolone dele jedan glas.
  const l = linije.map((q) => ({
    // Od −1 na levoj do 1 na desnoj ivici slike.
    m: (2 * q.x) / sirina - 1,
    ugao: q.ugao,
    duzina: q.duzina / visina,
    kolona: Math.floor((KOLONA * q.x) / sirina),
    tezina: (q.duzina / visina) * Math.exp(-((q.krivina / 0.3) ** 2)),
  }));
  const uKoloni = new Float64Array(KOLONA);
  for (const q of l) uKoloni[q.kolona]! += q.tezina;
  for (const q of l) q.tezina *= Math.sqrt(Math.min(uKoloni[q.kolona]!, 0.13)) / uKoloni[q.kolona]!;
  const ocena = (a: number, b: number) => {
    let z = 0;
    for (const q of l) {
      const e = (q.ugao - a - b * q.m) / ODSTUPANJE;
      if (e > -1 && e < 1) z += q.tezina * (1 - e * e) ** 2;
    }
    return z * Math.exp(-((b / SIRENJE) ** 2) / 8);
  };

  const probano: { a: number; b: number; ocena: number }[] = [];
  let naj = { a: 0, b: 0, ocena: 0 };
  for (let a = -NAJVECI_NAGIB; a <= NAJVECI_NAGIB; a += 0.1) {
    for (let b = -NAJVECE_SIRENJE; b <= NAJVECE_SIRENJE; b += 0.3) {
      const r = { a, b, ocena: ocena(a, b) };
      probano.push(r);
      if (r.ocena > naj.ocena) naj = r;
    }
  }

  // Sigurno je kad se slažu bar tri odvojene stvari, ili dve dugačke, a nijedan sasvim drugi nagib nije skoro jednako dobar.
  const saglasne = l.filter((q) => Math.abs(q.ugao - naj.a - naj.b * q.m) < ODSTUPANJE).sort((p, q) => p.m - q.m);
  let stvari = 0;
  let poslednja = -Infinity;
  for (const q of saglasne) {
    // Bliže od ovoga su dve ivice istog stuba.
    if (q.m - poslednja < 0.1) continue;
    poslednja = q.m;
    stvari++;
  }
  const ukupno = saglasne.reduce((z, q) => z + q.duzina, 0);
  if (!((stvari >= 3 && ukupno >= 0.1) || (stvari === 2 && ukupno >= 0.3))) return null;
  if (probano.some((r) => Math.abs(r.a - naj.a) >= 1.5 && r.ocena > 0.8 * naj.ocena)) return null;

  // Kad su dva bliska nagiba skoro jednako dobra, tačnija je sredina između njih.
  const m = (2 * x) / sirina - 1;
  let zbir = 0;
  let tezina = 0;
  for (const r of probano) {
    const t = Math.exp(OSTRINA * (r.ocena / naj.ocena - 1));
    zbir += t * (r.a + r.b * m);
    tezina += t;
  }
  return zbir / tezina;
}

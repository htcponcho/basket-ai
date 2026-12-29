/**
 * Pozadinski radnik: čita snimak i prepoznaje telo, da ekran ne stoji.
 * Uvozi se isključivo sa `?worker&inline`, jer samo tako nasleđuje blokadu spoljnih adresa.
 */
import { FilesetResolver, HandLandmarker, PoseLandmarker, type PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import {
  ALL_FORMATS, BlobSource, EncodedPacketSink, Input, type InputVideoTrack, type VideoSample, VideoSampleSink,
} from 'mediabunny';
import { type Dvojezicno, Greska, porukaGreske } from '../jezik.ts';
import { blokadaRadi, pratiBlokirano } from '../zastita/provera.ts';
import { brzinaKamere, opsezi, statistikaFrejmova, umanji, usporenje } from './frejmovi.ts';
import { kadarNastavka, kadarSuta, nadjiLet, pratiDalje, type SlikeSuta, uSnimku } from './lopta.ts';
import { nagibIzLinija, sabiracPozadine, uspravneLinije } from './nagib.ts';
import type { MerenjeObrade, Odgovor, OpisSnimka, Procesor, Zahtev } from './poruke.ts';
import { isecakSake, SAKA_POSLE_S, SAKA_PRE_S, upisiSaku } from './saka.ts';
import { nadjiSuteve, nadjiTrenutke, pogledUSutevima, pogodiRuku, type Sut } from './sutevi.ts';
import {
  BROJ_TACAKA, druga, GORNJI_DEO, imaTelo, type Let, medijana, najblizaSlika, PO_SACI, PO_SLICI, POLJA, type Pokret, type Saka,
  sekunda, type Strana, tacka, uzmi,
} from './tacke.ts';
import { type Osobine, osobine, osobineOko, osobineSuta, type Pogled, skeletMoguc } from './uglovi.ts';
import { popuniIzmedju, ublaziDeo } from './ublazavanje.ts';
import { vremeFajla, vremeSnimanja } from './vreme.ts';

/** Koliko slika u stvarnoj sekundi se gleda dok se traže šutevi. Na probnim snimcima ih nađe sve i sa pet. */
const PREGLED_FPS = 10;
/** Za sam šut toliko je dovoljno i lakat se između dve slike opruži najviše 7°. Brži snimci se preskaču. */
const MERENJE_FPS = 120;
/** Za okrenutost dlana se uzima srednja vrednost kroz 0,15–0,2 s, pa je dovoljno i upola manje slika. */
const SAKA_FPS = 60;
/** Za liniju leta do koša je dovoljno i toliko. */
const LET_FPS = 60;

/** Model iseca telo iz slike i smanjuje ga na 256×256, pa veća slika od ove samo troši vreme. */
const NAJDUZA_STRANA = 960;
/** Nagib telefona se vidi tek u oštroj slici: sa upola manjom greška je bila i preko pola stepena. */
const DUZA_STRANA_POZADINE = 1920;
/** Najviše toliko slika se sabira. Dovoljno je da igrač nestane iz pozadine. */
const SLIKA_POZADINE = 12;
/** Strana kvadrata koji dobija model šake. */
const PLATNO_SAKE = 384;

/**
 * Za model je svaka slika 10 s posle prethodne. Tako njegovo ugrađeno ublažavanje nema šta da ublaži:
 * ono kasni do 24 ms i pri izbačaju kvari ugao lakta i do 21°. Ublažavamo sami, vidi ublazavanje.ts.
 */
const KORAK_VREMENA_MS = 10_000;

const osnova = self.name; // Adresa aplikacije; blob radnik ne zna svoju.
const posalji = (o: Odgovor, prenos: Transferable[] = []) =>
  (self as unknown as Worker).postMessage(o, prenos);

async function otvori(snimak: File) {
  const ulaz = new Input({ source: new BlobSource(snimak), formats: ALL_FORMATS });
  if (!(await ulaz.canRead())) {
    throw new Greska('Ovaj fajl nije video, ili aplikacija ne ume da ga pročita.', 'This file is not a video, or the app cannot read it.');
  }
  const traka = await ulaz.getPrimaryVideoTrack();
  if (!traka) throw new Greska('U fajlu nema video snimka.', 'There is no video in this file.');
  return { ulaz, traka };
}

/** Vremena svih slika, poređana. Čita se samo spisak iz fajla, bez dekodiranja. */
async function procitajVremena(traka: InputVideoTrack): Promise<Float64Array> {
  const vremena: number[] = [];
  for await (const p of new EncodedPacketSink(traka).packets(undefined, undefined, { metadataOnly: true })) {
    vremena.push(p.timestamp);
  }
  return Float64Array.from(vremena).sort();
}

async function opisi(snimak: File): Promise<OpisSnimka> {
  const { ulaz, traka } = await otvori(snimak);
  try {
    const frejmovi = statistikaFrejmova([...(await procitajVremena(traka))]);
    if (!frejmovi) throw new Greska('Snimak ima manje od dve slike.', 'The clip has fewer than two frames.');
    const fpsKamere = brzinaKamere((await ulaz.getMetadataTags()).raw);
    return {
      kodek: await traka.getCodec(),
      kodekTacno: await traka.getCodecParameterString(),
      sirina: await traka.getDisplayWidth(),
      visina: await traka.getDisplayHeight(),
      rotacija: await traka.getRotation(),
      frejmovi,
      fpsKamere,
      usporenje: usporenje(frejmovi.fps, fpsKamere),
      mozeTacno: await traka.canDecode(),
      snimljeno: (await vremeSnimanja(snimak)) ?? vremeFajla(snimak),
    };
  } finally {
    ulaz.dispose();
  }
}

type Wasm = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;

/** Pravi model na grafičkom čipu, a ako to ne uspe na procesoru. */
async function napraviModel<M>(
  fajl: string, napravi: (wasm: Wasm, osnovno: { modelAssetPath: string; delegate: Procesor }) => Promise<M>,
): Promise<{ model: M; procesor: Procesor }> {
  const na = async (procesor: Procesor) => {
    // Razvojni server pravi radnika kao modul, a modul traži drugu verziju istog fajla.
    const wasm = await FilesetResolver.forVisionTasks(new URL('mediapipe', osnova).href, import.meta.env.DEV);
    // Modul se pod istom adresom učita samo jednom, a svakom modelu treba nov.
    if (import.meta.env.DEV) wasm.wasmLoaderPath += `?${performance.now()}`;
    return napravi(wasm, { modelAssetPath: new URL(`models/${fajl}`, osnova).href, delegate: procesor });
  };
  try {
    return { model: await na('GPU'), procesor: 'GPU' };
  } catch {
    // Na telefonu je oko tri puta sporije, ali radi.
    return { model: await na('CPU'), procesor: 'CPU' };
  }
}

/** Najviše `fps` slika u stvarnoj sekundi: svaka koja po redu se obrađuje. */
const korakZa = (opis: OpisSnimka, fps: number) => Math.max(1, Math.round((opis.frejmovi.fps * opis.usporenje) / fps));

/** Meri pomoćnu šaku oko svakog izbačaja i upisuje je u `p.saka`. */
async function izmeriSaku(
  slike: VideoSampleSink, opis: OpisSnimka, p: Pokret, sutevi: Sut[], ruka: Strana, o: Osobine,
): Promise<MerenjeObrade['saka']> {
  const pocetak = performance.now();
  const { vremena } = p;
  const strana = druga(ruka);
  const saka: Saka = {
    strana,
    tacke: new Float32Array(vremena.length * PO_SACI).fill(NaN),
    dlan: new Float32Array(vremena.length).fill(NaN),
  };
  const korak = korakZa(opis, SAKA_FPS);
  const delovi = sutevi.flatMap((s) => {
    const os = osobineSuta(p, s, o);
    const { izbacaj } = nadjiTrenutke(p, s, ruka, 'spreda', os);
    if (izbacaj === null) return [];
    const slikaNa = (pomak: number) => najblizaSlika(vremena, vremena[izbacaj]! + pomak * p.usporenje);
    return [{ od: Math.max(s.od, slikaNa(-SAKA_PRE_S)), doo: Math.min(s.doo, slikaNa(SAKA_POSLE_S)), trup: os.trup }];
  });
  const trazene = delovi.flatMap(({ od, doo }) => Array.from({ length: Math.floor((doo - od) / korak) + 1 }, (_, k) => od + k * korak));

  const { model } = await napraviModel('hand_landmarker.task', (wasm, baseOptions) =>
    HandLandmarker.createFromOptions(wasm, {
      baseOptions,
      runningMode: 'IMAGE',
      // Na lopti su obe šake.
      numHands: 2,
      minHandDetectionConfidence: 0.3,
      minHandPresenceConfidence: 0.3,
    }));
  try {
    const platno = new OffscreenCanvas(PLATNO_SAKE, PLATNO_SAKE);
    const crtez = platno.getContext('2d')!;
    let slika = 0;
    let nadjeno = 0;
    for await (const uzorak of slike.samplesAtTimestamps(trazene.map((i) => vremena[i]! + 1e-4))) {
      if (!uzorak) continue;
      const i = najblizaSlika(vremena, uzorak.timestamp);
      const { trup } = delovi.find((d) => i >= d.od && i <= d.doo) ?? o;
      const isecak = isecakSake(p.tacke, i, strana, trup);
      if (Number.isFinite(isecak.x)) {
        crtez.clearRect(0, 0, PLATNO_SAKE, PLATNO_SAKE);
        uzorak.draw(crtez, isecak.x, isecak.y, isecak.stranica, isecak.stranica, 0, 0, PLATNO_SAKE, PLATNO_SAKE);
        if (upisiSaku(saka, i, model.detect(platno), isecak, p.tacke, trup)) nadjeno++;
      }
      uzorak.close();
      if (++slika % 5 === 0) posalji({ vrsta: 'napredak', korak: 'saka', uradjeno: slika, ukupno: trazene.length });
    }
    for (const { od, doo } of delovi) popuniIzmedju(saka.tacke, PO_SACI, od, doo, korak);
    p.saka = saka;
    return { slika, nadjeno, ukupnoMs: performance.now() - pocetak };
  } finally {
    model.close();
  }
}

/** Traži let lopte posle svakog izbačaja i upisuje ga u `p.lopta`. */
async function pratiLoptu(
  slike: VideoSampleSink, opis: OpisSnimka, p: Pokret, sutevi: Sut[], ruka: Strana, o: Osobine,
): Promise<MerenjeObrade['lopta']> {
  const pocetak = performance.now();
  const korak = korakZa(opis, MERENJE_FPS);
  const kadrovi = sutevi.flatMap((s) => {
    const os = osobineSuta(p, s, o);
    const { izbacaj } = nadjiTrenutke(p, s, ruka, 'strana', os);
    const kadar = izbacaj === null ? null : kadarSuta(p, izbacaj, ruka, os, korak);
    return kadar ? [{ ...kadar, t: sekunda(p, izbacaj!) }] : [];
  });
  const ukupno = kadrovi.reduce((z, k) => z + k.slike.length, 0);
  const lopta: Let[] = [];
  let slika = 0;
  /** Slike od vrha do `visina`, umanjene za `razmera`, sa vremenom od trenutka `t`. */
  const procitaj = async (trazene: number[], visina: number, razmera: number, t: number): Promise<SlikeSuta> => {
    // Slika se umanjuje tačno za `razmera`, a poslednji red i kolona platna mogu da budu samo delom pokriveni.
    const [w, h] = [p.sirina * razmera, visina * razmera];
    const ulaz: SlikeSuta = { sirina: Math.ceil(w), visina: Math.ceil(h), vremena: [], rgba: [] };
    const crtez = new OffscreenCanvas(ulaz.sirina, ulaz.visina).getContext('2d', { willReadFrequently: true })!;
    for await (const uzorak of slike.samplesAtTimestamps(trazene.map((i) => p.vremena[i]! + 1e-4))) {
      if (!uzorak) continue;
      uzorak.draw(crtez, 0, 0, p.sirina, visina, 0, 0, w, h);
      ulaz.vremena.push(sekunda(p, najblizaSlika(p.vremena, uzorak.timestamp)) - t);
      ulaz.rgba.push(crtez.getImageData(0, 0, ulaz.sirina, ulaz.visina).data);
      uzorak.close();
      if (++slika % 5 === 0) posalji({ vrsta: 'napredak', korak: 'lopta', uradjeno: Math.min(slika, ukupno), ukupno });
    }
    return ulaz;
  };
  for (const { slike: trazene, visina, razmera, ruka: saka, t } of kadrovi) {
    const nadjen = nadjiLet(await procitaj(trazene, visina, razmera, t), saka);
    if (!nadjen) continue;
    const l = uSnimku(nadjen, razmera, t);
    const nastavak = kadarNastavka(p, l, korakZa(opis, LET_FPS));
    if (nastavak) l.dalje = pratiDalje(await procitaj(nastavak.slike, nastavak.visina, nastavak.razmera, 0), l, nastavak.razmera);
    lopta.push(l);
  }
  p.lopta = lopta;
  return { sutevi: sutevi.length, nadjeno: lopta.length, slika, ukupnoMs: performance.now() - pocetak };
}

async function obradi(
  snimak: File, opis: OpisSnimka, ceo: boolean, upisanaRuka: Strana | null, upisanPogled: Pogled | null,
): Promise<void> {
  const pocetakPripreme = performance.now();
  const { model, procesor } = await napraviModel('pose_landmarker_heavy.task', (wasm, baseOptions) =>
    PoseLandmarker.createFromOptions(wasm, { baseOptions, runningMode: 'VIDEO', numPoses: 1 }));
  const { ulaz, traka } = await otvori(snimak);
  try {
    const { sirina, visina } = opis;
    const [w, h] = umanji(sirina, visina, NAJDUZA_STRANA);
    const platno = new OffscreenCanvas(w, h);
    const crtez = platno.getContext('2d', { willReadFrequently: procesor === 'CPU' })!;
    const slike = new VideoSampleSink(traka);

    const vremena = await procitajVremena(traka);
    const n = vremena.length;
    const p: Pokret = { sirina, visina, vremena, usporenje: opis.usporenje, tacke: new Float32Array(n * PO_SLICI).fill(NaN) };

    /** Crta sliku na platno i vraća njen redni broj. */
    const nacrtaj = (uzorak: VideoSample): number => {
      uzorak.draw(crtez, 0, 0, w, h);
      const i = najblizaSlika(vremena, uzorak.timestamp);
      uzorak.close();
      return i;
    };
    /** Kad model nije dobio celu širinu slike, kaže se odakle počinje i koliko je širok deo koji je dobio. */
    const upisi = (u: Float32Array, i: number, nalaz: PoseLandmarkerResult, levo = 0, sirinaDela = sirina) => {
      const telo = nalaz.landmarks[0];
      u.fill(NaN, i * PO_SLICI, (i + 1) * PO_SLICI);
      for (let j = 0; telo && j < BROJ_TACAKA; j++) {
        const t = telo[j]!;
        u.set([levo + t.x * sirinaDela, t.y * visina, t.visibility], i * PO_SLICI + j * POLJA);
      }
    };
    let redni = 0;
    const prati = (i: number) => upisi(p.tacke, i, model.detectForVideo(platno, redni++ * KORAK_VREMENA_MS));

    const [pw, ph] = umanji(sirina, visina, DUZA_STRANA_POZADINE);
    const velika = new OffscreenCanvas(pw, ph).getContext('2d', { willReadFrequently: true })!;
    const pozadina = sabiracPozadine(pw, ph);

    // 1. Ceo snimak, ali retko: gde su šutevi, kakvo je telo i kako je telefon bio nagnut.
    const retko = Array.from(vremena).filter((_, i) => i % korakZa(opis, PREGLED_FPS) === 0);
    const korakPozadine = Math.ceil(retko.length / SLIKA_POZADINE);
    let pregledano = 0;
    let pripremaMs = 0;
    let pocetak = 0;
    // Mali pomak, da zaokruživanje vremena ne vrati prethodnu sliku.
    for await (const uzorak of slike.samplesAtTimestamps(retko.map((t) => t + 1e-4))) {
      if (uzorak) {
        if (pregledano % korakPozadine === 0) {
          uzorak.draw(velika, 0, 0, pw, ph);
          pozadina.dodaj(velika.getImageData(0, 0, pw, ph).data);
        }
        prati(nacrtaj(uzorak));
      }
      // Prva slika uključuje pokretanje modela, pa se broji kao priprema.
      if (pregledano === 0) {
        pocetak = performance.now();
        pripremaMs = pocetak - pocetakPripreme;
      }
      if (++pregledano % 5 === 0) posalji({ vrsta: 'napredak', korak: 'pregled', uradjeno: pregledano, ukupno: retko.length });
    }
    const pregledMs = performance.now() - pocetak;
    const o = osobine(p.tacke, n);
    if (!o) throw new Greska('Na snimku nije nađeno telo.', 'No body was found in the clip.');
    // Nagib se uzima na mestu gde je igrač, jer se od levog do desnog kraja slike malo menja.
    const mestoIgraca = medijana(Array.from({ length: n }, (_, i) => uzmi(p.tacke, i, tacka('kuk', 'leva')).x).filter(Number.isFinite));
    const slikaPozadine = pozadina.pozadina();
    o.nagib = nagibIzLinija(uspravneLinije(slikaPozadine), slikaPozadine, (mestoIgraca * pw) / sirina);
    const sutevi = ceo ? [] : nadjiSuteve(p, o);
    if (!ceo && !sutevi.length) return posalji({ vrsta: 'nemaSuteva' });
    Object.assign(o, pogledUSutevima(p, sutevi, o));

    // 2. Detaljno, ali samo šutevi. Dva bliska šuta se delimično poklapaju, pa se spajaju da se ništa ne radi dvaput.
    const korak = korakZa(opis, MERENJE_FPS);
    const delovi = ceo ? [[0, n - 1] as [number, number]] : opsezi(n, (i) => sutevi.some((s) => i >= s.od && i <= s.doo));
    const ukupno = delovi.reduce((z, [od, doo]) => z + Math.floor((doo - od) / korak) + 1, 0);
    let slika = 0;
    let saTelom = 0;
    pocetak = performance.now();
    for (const [od, doo] of delovi) {
      p.tacke.fill(NaN, od * PO_SLICI, (doo + 1) * PO_SLICI);
      for await (const uzorak of slike.samples(vremena[od]!, vremena[doo]! + 1e-4)) {
        const i = najblizaSlika(vremena, uzorak.timestamp);
        if (i < od || (i - od) % korak) {
          uzorak.close();
          continue;
        }
        prati(nacrtaj(uzorak));
        if (imaTelo(p.tacke, i)) saTelom++;
        if (++slika % 5 === 0) posalji({ vrsta: 'napredak', korak: 'skelet', uradjeno: slika, ukupno });
      }
    }
    const poSliciMs = (performance.now() - pocetak) / Math.max(1, slika);

    // 3. Kad jednom zameni loptu i glavu, model tu grešku prenosi sa slike na sliku.
    // Zato se na takvim mestima telo traži iznova na svakoj slici, što je sporije ali se ne prenosi.
    // Noge ostaju iz praćenja. Gornji deo koji ni tada nije moguć se briše, da ne pokvari susedne slike.
    const uDelu = (i: number) => delovi.some(([od, doo]) => i >= od && i <= doo);
    // Merilo se uzima pre nego što se išta obriše.
    const nejasne = Array.from({ length: n }, (_, i) => i)
      .filter((i) => imaTelo(p.tacke, i))
      .map((i) => ({ i, ovde: osobineOko(p, sekunda(p, i), o) }))
      .filter(({ i, ovde }) => !skeletMoguc(p.tacke, i, ovde));
    const nejasno = new Map(nejasne.filter(({ i }) => uDelu(i)).map(({ i, ovde }) => [i, ovde]));
    for (const { i } of nejasne) if (!nejasno.has(i)) p.tacke.fill(NaN, i * PO_SLICI, i * PO_SLICI + GORNJI_DEO);
    let nejasnih = 0;
    if (nejasno.size) {
      await model.setOptions({ runningMode: 'IMAGE' });
      // Bez praćenja model gleda celu sliku smanjenu na 224 piksela, a na vodoravnoj bi igrač tada bio presitan.
      // Zato dobija uspravan deo slike oko njega. Uspravan snimak je već takav.
      const sirinaDela = Math.min(sirina, (visina * 9) / 16);
      [platno.width, platno.height] = umanji(sirinaDela, visina, NAJDUZA_STRANA);
      const novo = new Float32Array(PO_SLICI);
      let k = 0;
      for await (const uzorak of slike.samplesAtTimestamps([...nejasno.keys()].map((i) => vremena[i]! + 1e-4))) {
        if (!uzorak) continue;
        const i = najblizaSlika(vremena, uzorak.timestamp);
        const kuk = uzmi(p.tacke, i, tacka('kuk', 'desna')).x;
        const levo = Math.min(sirina - sirinaDela, Math.max(0, kuk - sirinaDela / 2));
        uzorak.draw(crtez, levo, 0, sirinaDela, visina, 0, 0, platno.width, platno.height);
        uzorak.close();
        upisi(novo, 0, model.detect(platno), levo, sirinaDela);
        if (!skeletMoguc(novo, 0, nejasno.get(i) ?? o)) {
          novo.fill(NaN);
          nejasnih++;
        }
        p.tacke.set(novo.subarray(0, GORNJI_DEO), i * PO_SLICI);
        if (++k % 5 === 0) posalji({ vrsta: 'napredak', korak: 'provera', uradjeno: k, ukupno: nejasno.size });
      }
    }

    for (const [od, doo] of delovi) ublaziDeo(p, od, doo, korak);

    // 4. Spreda pomoćna šaka, a sa strane let lopte. Sa strane pomoćnu šaku zaklanja ruka kojom se šutira,
    // a spreda lopta ide pravo ka kameri ili od nje, pa se njen ugao ne vidi. Ako ovo ne uspe, ostalo i dalje važi.
    let saka: MerenjeObrade['saka'];
    let lopta: MerenjeObrade['lopta'];
    if (sutevi.length) {
      const ruka = upisanaRuka ?? pogodiRuku(p, sutevi, o);
      const uhvati = (greska: unknown) => ({ greska: porukaGreske(greska) });
      if ((upisanPogled ?? o.pogled) === 'spreda') saka = await izmeriSaku(slike, opis, p, sutevi, ruka, o).catch(uhvati);
      else lopta = await pratiLoptu(slike, opis, p, sutevi, ruka, o).catch(uhvati);
    }
    const merenje: MerenjeObrade = {
      procesor,
      pregledano,
      pregledMs,
      slika,
      saTelom,
      provereno: nejasno.size,
      nejasnih,
      pripremaMs,
      poSliciMs,
      saka,
      lopta,
      ukupnoMs: performance.now() - pocetakPripreme,
    };
    const prenos = [p.vremena.buffer, p.tacke.buffer, ...(p.saka ? [p.saka.tacke.buffer, p.saka.dlan.buffer] : [])];
    posalji({ vrsta: 'nalaz', nalaz: { pokret: p, osobine: o, sutevi }, merenje }, prenos);
  } finally {
    model.close();
    ulaz.dispose();
  }
}

pratiBlokirano((adresa) => posalji({ vrsta: 'blokirano', adresa }));

// Bez potvrđene blokade radnik ne prima snimak.
const zasticen = blokadaRadi();
zasticen.then((blokada) => posalji({ vrsta: 'spreman', blokada }));

const NIJE_USPELO: Record<Zahtev['vrsta'], Dvojezicno> = {
  opis: { sr: 'Snimak ne može da se pročita, možda je oštećen ili nije ceo', en: 'The clip cannot be read, it may be damaged or incomplete' },
  obrada: { sr: 'Obrada snimka nije uspela', en: 'Processing the clip failed' },
};

self.onmessage = async (e: MessageEvent<Zahtev>) => {
  const z = e.data;
  try {
    if (!(await zasticen)) {
      throw new Greska(
        'Blokada spoljnih adresa ne radi, pa se snimak ne otvara.',
        'Blocking of outside addresses does not work, so the clip is not opened.',
      );
    }
    if (z.vrsta === 'opis') posalji({ vrsta: 'opis', opis: await opisi(z.snimak) });
    else await obradi(z.snimak, z.opis, z.ceo, z.ruka, z.pogled);
  } catch (greska) {
    posalji({ vrsta: 'greska', poruka: porukaGreske(greska, NIJE_USPELO[z.vrsta]) });
  }
};

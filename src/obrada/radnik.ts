/**
 * Pozadinski radnik: čita snimak i prepoznaje telo, da ekran ne stoji.
 * Uvozi se isključivo sa `?worker&inline`, jer samo tako nasleđuje blokadu spoljnih adresa.
 */
import { FilesetResolver, PoseLandmarker, type PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import {
  ALL_FORMATS, BlobSource, EncodedPacketSink, Input, type InputVideoTrack, type VideoSample, VideoSampleSink,
} from 'mediabunny';
import { blokadaRadi, pratiBlokirano } from '../zastita/provera.ts';
import { brzinaKamere, opsezi, statistikaFrejmova, umanji, usporenje } from './frejmovi.ts';
import type { MerenjeObrade, Odgovor, OpisSnimka, Procesor, Zahtev } from './poruke.ts';
import { nadjiSuteve } from './sutevi.ts';
import { BROJ_TACAKA, GORNJI_DEO, imaTelo, najblizaSlika, PO_SLICI, POLJA, type Pokret } from './tacke.ts';
import { osobine, skeletMoguc } from './uglovi.ts';
import { ublaziDeo } from './ublazavanje.ts';

/** Koliko slika u stvarnoj sekundi se gleda dok se traže šutevi. Na probnim snimcima ih nađe sve i sa pet. */
const PREGLED_FPS = 10;
/** Za sam šut toliko je dovoljno i lakat se između dve slike opruži najviše 7°. Brži snimci se preskaču. */
const MERENJE_FPS = 120;

/** Model iseca telo iz slike i smanjuje ga na 256×256, pa veća slika od ove samo troši vreme. */
const NAJDUZA_STRANA = 960;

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
  const traka = await ulaz.getPrimaryVideoTrack();
  if (!traka) throw new Error('U fajlu nema video snimka.');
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
    if (!frejmovi) throw new Error('Snimak ima manje od dve slike.');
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
    };
  } finally {
    ulaz.dispose();
  }
}

async function napraviModel(): Promise<{ model: PoseLandmarker; procesor: Procesor }> {
  // Razvojni server pravi radnika kao modul, a modul traži drugu verziju istog fajla.
  const wasm = await FilesetResolver.forVisionTasks(new URL('mediapipe', osnova).href, import.meta.env.DEV);
  const napravi = (procesor: Procesor) =>
    PoseLandmarker.createFromOptions(wasm, {
      baseOptions: {
        modelAssetPath: new URL('models/pose_landmarker_heavy.task', osnova).href,
        delegate: procesor,
      },
      runningMode: 'VIDEO',
      numPoses: 1,
    });
  try {
    return { model: await napravi('GPU'), procesor: 'GPU' };
  } catch {
    // Na telefonu je oko tri puta sporije, ali radi.
    return { model: await napravi('CPU'), procesor: 'CPU' };
  }
}

/** Najviše `fps` slika u stvarnoj sekundi: svaka koja po redu se obrađuje. */
const korakZa = (opis: OpisSnimka, fps: number) => Math.max(1, Math.round((opis.frejmovi.fps * opis.usporenje) / fps));

async function obradi(snimak: File, opis: OpisSnimka, ceo: boolean): Promise<void> {
  const pocetakPripreme = performance.now();
  const { model, procesor } = await napraviModel();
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
    const upisi = (u: Float32Array, i: number, nalaz: PoseLandmarkerResult) => {
      const telo = nalaz.landmarks[0];
      u.fill(NaN, i * PO_SLICI, (i + 1) * PO_SLICI);
      for (let j = 0; telo && j < BROJ_TACAKA; j++) {
        const t = telo[j]!;
        u.set([t.x * sirina, t.y * visina, t.visibility], i * PO_SLICI + j * POLJA);
      }
    };
    let redni = 0;
    const prati = (i: number) => upisi(p.tacke, i, model.detectForVideo(platno, redni++ * KORAK_VREMENA_MS));

    // 1. Ceo snimak, ali retko: gde su šutevi i kakvo je telo.
    const retko = Array.from(vremena).filter((_, i) => i % korakZa(opis, PREGLED_FPS) === 0);
    let pregledano = 0;
    let pripremaMs = 0;
    let pocetak = 0;
    // Mali pomak, da zaokruživanje vremena ne vrati prethodnu sliku.
    for await (const uzorak of slike.samplesAtTimestamps(retko.map((t) => t + 1e-4))) {
      if (uzorak) prati(nacrtaj(uzorak));
      // Prva slika uključuje pokretanje modela, pa se broji kao priprema.
      if (pregledano === 0) {
        pocetak = performance.now();
        pripremaMs = pocetak - pocetakPripreme;
      }
      if (++pregledano % 5 === 0) posalji({ vrsta: 'napredak', korak: 'pregled', uradjeno: pregledano, ukupno: retko.length });
    }
    const pregledMs = performance.now() - pocetak;
    const o = osobine(p.tacke, n);
    if (!o) throw new Error('Na snimku nije nađeno telo.');
    const sutevi = ceo ? [] : nadjiSuteve(p, o);
    if (!ceo && !sutevi.length) return posalji({ vrsta: 'nemaSuteva' });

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
    const nejasno: number[] = [];
    for (let i = 0; i < n; i++) {
      if (!imaTelo(p.tacke, i) || skeletMoguc(p.tacke, i, o)) continue;
      if (uDelu(i)) nejasno.push(i);
      else p.tacke.fill(NaN, i * PO_SLICI, i * PO_SLICI + GORNJI_DEO);
    }
    let nejasnih = 0;
    if (nejasno.length) {
      await model.setOptions({ runningMode: 'IMAGE' });
      const novo = new Float32Array(PO_SLICI);
      let k = 0;
      for await (const uzorak of slike.samplesAtTimestamps(nejasno.map((i) => vremena[i]! + 1e-4))) {
        if (!uzorak) continue;
        const i = nacrtaj(uzorak);
        upisi(novo, 0, model.detect(platno));
        if (!skeletMoguc(novo, 0, o)) {
          novo.fill(NaN);
          nejasnih++;
        }
        p.tacke.set(novo.subarray(0, GORNJI_DEO), i * PO_SLICI);
        if (++k % 5 === 0) posalji({ vrsta: 'napredak', korak: 'provera', uradjeno: k, ukupno: nejasno.length });
      }
    }

    for (const [od, doo] of delovi) ublaziDeo(p, od, doo, korak);
    const merenje: MerenjeObrade = {
      procesor,
      pregledano,
      pregledMs,
      slika,
      saTelom,
      provereno: nejasno.length,
      nejasnih,
      pripremaMs,
      poSliciMs,
      ukupnoMs: performance.now() - pocetakPripreme,
    };
    posalji({ vrsta: 'nalaz', nalaz: { pokret: p, osobine: o, sutevi }, merenje }, [p.vremena.buffer, p.tacke.buffer]);
  } finally {
    model.close();
    ulaz.dispose();
  }
}

pratiBlokirano((adresa) => posalji({ vrsta: 'blokirano', adresa }));

// Bez potvrđene blokade radnik ne prima snimak.
const zasticen = blokadaRadi();
zasticen.then((blokada) => posalji({ vrsta: 'spreman', blokada }));

self.onmessage = async (e: MessageEvent<Zahtev>) => {
  const z = e.data;
  try {
    if (!(await zasticen)) throw new Error('Blokada spoljnih adresa ne radi, pa se snimak ne otvara.');
    if (z.vrsta === 'opis') posalji({ vrsta: 'opis', opis: await opisi(z.snimak) });
    else await obradi(z.snimak, z.opis, z.ceo);
  } catch (greska) {
    posalji({ vrsta: 'greska', poruka: greska instanceof Error ? greska.message : String(greska) });
  }
};

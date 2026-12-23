/**
 * Pozadinski radnik: čita snimak i prepoznaje telo, da ekran ne stoji.
 * Uvozi se isključivo sa `?worker&inline`, jer samo tako nasleđuje blokadu spoljnih adresa.
 */
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { ALL_FORMATS, BlobSource, EncodedPacketSink, Input, VideoSampleSink } from 'mediabunny';
import { blokadaRadi, pratiBlokirano } from '../zastita/provera.ts';
import { brzinaKamere, statistikaFrejmova, umanji, usporenje } from './frejmovi.ts';
import type { Odgovor, OpisSnimka, Procesor, Zahtev } from './poruke.ts';

/** Model iseca telo iz slike i smanjuje ga na 256×256, pa veća slika od ove samo troši vreme. */
const NAJDUZA_STRANA = 960;

const osnova = self.name; // Adresa aplikacije; blob radnik ne zna svoju.
const posalji = (o: Odgovor, prenos: Transferable[] = []) =>
  (self as unknown as Worker).postMessage(o, prenos);

async function otvori(snimak: File) {
  const ulaz = new Input({ source: new BlobSource(snimak), formats: ALL_FORMATS });
  const traka = await ulaz.getPrimaryVideoTrack();
  if (!traka) throw new Error('U fajlu nema video snimka.');
  return { ulaz, traka };
}

async function opisi(snimak: File): Promise<OpisSnimka> {
  const { ulaz, traka } = await otvori(snimak);
  try {
    const vremena: number[] = [];
    for await (const p of new EncodedPacketSink(traka).packets(undefined, undefined, { metadataOnly: true })) {
      vremena.push(p.timestamp);
    }
    const frejmovi = statistikaFrejmova(vremena);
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

async function napraviModel(procesor: Procesor): Promise<PoseLandmarker> {
  const wasm = await FilesetResolver.forVisionTasks(new URL('mediapipe', osnova).href);
  return PoseLandmarker.createFromOptions(wasm, {
    baseOptions: {
      modelAssetPath: new URL('models/pose_landmarker_full.task', osnova).href,
      delegate: procesor,
    },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
}

async function izmeri(snimak: File, procesor: Procesor, najvise: number): Promise<void> {
  const pocetakPripreme = performance.now();
  const model = await napraviModel(procesor);
  const { ulaz, traka } = await otvori(snimak);
  try {
    const [w, h] = umanji(await traka.getDisplayWidth(), await traka.getDisplayHeight(), NAJDUZA_STRANA);
    const platno = new OffscreenCanvas(w, h);
    const crtez = platno.getContext('2d', { willReadFrequently: procesor === 'CPU' })!;

    let n = 0;
    let saTelom = 0;
    let pripremaMs = 0;
    let pocetak = 0;
    let vreme = -1;
    const slikaNa = Math.floor(najvise / 2);

    for await (const uzorak of new VideoSampleSink(traka).samples()) {
      uzorak.draw(crtez, 0, 0, w, h);
      // Model traži da vreme uvek raste, i kad dve slike padnu u istu milisekundu.
      vreme = Math.max(vreme + 1, Math.round(uzorak.timestamp * 1000));
      uzorak.close();

      const nalaz = model.detectForVideo(platno, vreme);
      const tacke = nalaz.landmarks[0] ?? null;
      // Prva slika uključuje pokretanje modela, pa se broji kao priprema.
      if (n === 0) {
        pocetak = performance.now();
        pripremaMs = pocetak - pocetakPripreme;
      }
      if (tacke) saTelom++;
      n++;

      if (n === slikaNa) {
        const slika = await createImageBitmap(platno);
        posalji({ vrsta: 'slika', slika, tacke }, [slika]);
      }
      if (n % 10 === 0) posalji({ vrsta: 'napredak', procesor, uradjeno: n, ukupno: najvise });
      if (n >= najvise) break;
    }
    if (n < 2) throw new Error('Nije pročitano dovoljno slika za merenje.');

    const poSliciMs = (performance.now() - pocetak) / (n - 1);
    posalji({
      vrsta: 'rezultat',
      rezultat: { procesor, frejmova: n, saTelom, pripremaMs, poSliciMs },
    });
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
    else await izmeri(z.snimak, z.procesor, z.najviseFrejmova);
  } catch (greska) {
    posalji({
      vrsta: 'greska',
      procesor: z.vrsta === 'merenje' ? z.procesor : undefined,
      poruka: greska instanceof Error ? greska.message : String(greska),
    });
  }
};

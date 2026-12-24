/**
 * Pozadinski radnik: čita snimak i prepoznaje telo, da ekran ne stoji.
 * Uvozi se isključivo sa `?worker&inline`, jer samo tako nasleđuje blokadu spoljnih adresa.
 */
import { FilesetResolver, PoseLandmarker, type PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { ALL_FORMATS, BlobSource, EncodedPacketSink, Input, VideoSampleSink } from 'mediabunny';
import { blokadaRadi, pratiBlokirano } from '../zastita/provera.ts';
import { brzinaKamere, opsezi, statistikaFrejmova, umanji, usporenje } from './frejmovi.ts';
import type { Odgovor, OpisSnimka, Procesor, Zahtev } from './poruke.ts';
import { BROJ_TACAKA, GORNJI_DEO, imaTelo, najblizaSlika, PO_SLICI, POLJA, type Pokret } from './tacke.ts';
import { osobine, skeletMoguc } from './uglovi.ts';
import { ublazi } from './ublazavanje.ts';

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

async function obradi(snimak: File, opis: OpisSnimka): Promise<void> {
  const pocetakPripreme = performance.now();
  const { model, procesor } = await napraviModel();
  const { ulaz, traka } = await otvori(snimak);
  try {
    const { sirina, visina } = opis;
    const [w, h] = umanji(sirina, visina, NAJDUZA_STRANA);
    const platno = new OffscreenCanvas(w, h);
    const crtez = platno.getContext('2d', { willReadFrequently: procesor === 'CPU' })!;
    const slike = new VideoSampleSink(traka);

    const najvise = opis.frejmovi.broj;
    const vremena = new Float64Array(najvise);
    const tacke = new Float32Array(najvise * PO_SLICI).fill(NaN);
    const upisi = (u: Float32Array, i: number, nalaz: PoseLandmarkerResult) => {
      const telo = nalaz.landmarks[0];
      for (let j = 0; telo && j < BROJ_TACAKA; j++) {
        const t = telo[j]!;
        u.set([t.x * sirina, t.y * visina, t.visibility], i * PO_SLICI + j * POLJA);
      }
    };

    let n = 0;
    let pripremaMs = 0;
    let pocetak = 0;
    for await (const uzorak of slike.samples()) {
      if (n >= najvise) {
        uzorak.close();
        break;
      }
      uzorak.draw(crtez, 0, 0, w, h);
      vremena[n] = uzorak.timestamp;
      uzorak.close();
      upisi(tacke, n, model.detectForVideo(platno, n * KORAK_VREMENA_MS));
      // Prva slika uključuje pokretanje modela, pa se broji kao priprema.
      if (n === 0) {
        pocetak = performance.now();
        pripremaMs = pocetak - pocetakPripreme;
      }
      n++;
      if (n % 10 === 0) posalji({ vrsta: 'napredak', korak: 'skelet', uradjeno: n, ukupno: najvise });
    }
    if (n < 2) throw new Error('Iz snimka nije pročitano dovoljno slika.');
    const poSliciMs = (performance.now() - pocetak) / (n - 1);

    const p: Pokret = {
      sirina,
      visina,
      vremena: vremena.slice(0, n),
      usporenje: opis.usporenje,
      tacke: tacke.slice(0, n * PO_SLICI),
    };
    const o = osobine(p.tacke, n);
    if (!o) throw new Error('Na snimku nije nađeno telo.');
    const saTelom = p.vremena.reduce((z, _, i) => z + (imaTelo(p.tacke, i) ? 1 : 0), 0);

    // Kad jednom zameni loptu i glavu, model tu grešku prenosi sa slike na sliku.
    // Zato se na takvim mestima telo traži iznova na svakoj slici, što je sporije ali se ne prenosi.
    // Noge ostaju iz prvog prolaza. Gornji deo koji ni tada nije moguć se briše, da ne pokvari susedne slike.
    const nejasno = opsezi(n, (i) => imaTelo(p.tacke, i) && !skeletMoguc(p.tacke, i, o));
    const provereno = nejasno.reduce((z, [od, doo]) => z + doo - od + 1, 0);
    let nejasnih = 0;
    if (provereno) {
      await model.setOptions({ runningMode: 'IMAGE' });
      const novo = new Float32Array(PO_SLICI);
      let k = 0;
      for (const [od, doo] of nejasno) {
        for await (const uzorak of slike.samples(p.vremena[od]!, p.vremena[doo]! + 1e-4)) {
          uzorak.draw(crtez, 0, 0, w, h);
          const i = najblizaSlika(p.vremena, uzorak.timestamp);
          uzorak.close();
          upisi(novo.fill(NaN), 0, model.detect(platno));
          if (!skeletMoguc(novo, 0, o)) {
            novo.fill(NaN);
            nejasnih++;
          }
          p.tacke.set(novo.subarray(0, GORNJI_DEO), i * PO_SLICI);
          if (++k % 5 === 0) posalji({ vrsta: 'napredak', korak: 'provera', uradjeno: k, ukupno: provereno });
        }
      }
    }

    const merenje = {
      procesor,
      slika: n,
      saTelom,
      provereno,
      nejasnih,
      pripremaMs,
      poSliciMs,
      ukupnoMs: performance.now() - pocetakPripreme,
    };
    p.tacke = ublazi(p);
    posalji({ vrsta: 'pokret', pokret: p, merenje }, [p.vremena.buffer, p.tacke.buffer]);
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
    else await obradi(z.snimak, z.opis);
  } catch (greska) {
    posalji({ vrsta: 'greska', poruka: greska instanceof Error ? greska.message : String(greska) });
  }
};

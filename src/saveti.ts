/**
 * Jedan savet po treningu. Redosled je kod trenera uvek isti: prvo stav, pa završni pokret, a pomoćna ruka na kraju.
 * Vežbe su prepričane iz navedenih izvora, a pravila objašnjena u docs/struka.md, odeljak 4.
 */
import { broj } from './izvestaj.ts';
import type { Dokaz } from './izvori.ts';
import { type Dvojezicno, tr } from './jezik.ts';
import { type Ishod, type SacuvanSut, ucinak } from './podaci.ts';
import { barToliko } from './statistika.ts';
import { type Grupa, NAJMANJE_SUTEVA, type Ocena, oceniSve } from './trening.ts';
import { letLopte, raspon, velicina } from './obrada/sazetak.ts';

export interface Savet {
  id: string;
  naslov: Dvojezicno;
  /** Šta je izmereno i na koliko šuteva, već na izabranom jeziku. */
  vidjeno: string;
  zasto: Dvojezicno;
  vezba: Dvojezicno[];
  izvori: number[];
  dokaz: Dokaz;
}

export interface Vidjeno {
  grupe: Grupa[];
  ocene: Ocena[];
  promasaji: SacuvanSut[];
}

export const pogledaj = (grupe: Grupa[]): Vidjeno => ({
  grupe,
  ocene: grupe.flatMap(oceniSve),
  promasaji: grupe.flatMap((g) => g.sutevi.filter((s) => s.ishod !== null && s.ishod !== 'pogodak')),
});

interface Pravilo extends Omit<Savet, 'vidjeno'> {
  /** Od koliko godina se ovo ispravlja. Mlađima se samo pokaže. */
  odGodina?: number;
  /** Null kad ovo na treningu nije problem, ili ne može pouzdano da se vidi. */
  nadji: (v: Vidjeno) => string | null;
  /**
   * Kad ovo više nije viđeno kao problem: da li je zaista dobro, ili je samo na granici. Null kad na ovim šutevima
   * ne može da se proveri. Traži se više nego da se problem ne vidi, jer merenje i samo šeta.
   */
  dobro: (v: Vidjeno, ranije: string[]) => boolean | null;
  /** Na koje mere se odnosilo kad je viđeno. Potrebno je samo kad to nije uvek ista mera. */
  prati?: (v: Vidjeno) => string[];
  /** Gledaju se promašaji, pa je svejedno odakle je snimano. */
  poPromasajima?: boolean;
}

/** Prosek je sa prave strane granice orijentira, bez popusta za grešku merenja. */
const uOrijentiru = (mere: string[], strane: ('ispod' | 'iznad')[]) => ({ ocene }: Vidjeno): boolean | null => {
  const izmereno = ocene.flatMap(({ mera, nalaz, orijentir }) => (mere.includes(mera.id) && nalaz && orijentir?.zona ? [{ p: nalaz.prosek, zona: orijentir.zona }] : []));
  return izmereno.length
    ? izmereno.every(({ p, zona }) => (!strane.includes('ispod') || p >= zona[0]) && (!strane.includes('iznad') || p <= zona[1]))
    : null;
};

/** Takvih promašaja je najviše dva od pet, ili najviše jedan na bar deset upisanih šuteva. */
const retkoPromasuje = (vrste: Ishod[]) => ({ grupe, promasaji }: Vidjeno): boolean | null => {
  const poznati = promasaji.filter((s) => s.ishod !== 'promasaj');
  const k = poznati.filter((s) => vrste.includes(s.ishod!)).length;
  if (k <= 1 && poznati.length === promasaji.length && ucinak(grupe.flatMap((g) => g.sutevi)).upisano >= 10) return true;
  return poznati.length >= 5 ? k / poznati.length <= 0.4 : null;
};

/** Koliko je šuteva na kojima se ruka spustila pre nego što lopta stigne do koša. Null kad je izmereno premalo. */
function prekratko({ sutevi, udaljenost }: Grupa): { kratko: number; sve: number; treba: number } | null {
  const trajanja = sutevi.flatMap((s) => s.mere['ruka-gore'] ?? []);
  const treba = letLopte(udaljenost ?? 4.2);
  // Merenje je tačno na desetinku sekunde.
  return trajanja.length < NAJMANJE_SUTEVA ? null : { kratko: trajanja.filter((t) => t < treba - 0.1).length, sve: trajanja.length, treba };
}

/** Prosek je van orijentira više nego što merenje greši, i tako je na većini šuteva. */
function van(v: Vidjeno, id: string, gde: 'ispod' | 'iznad') {
  for (const { mera, nalaz, orijentir, vrednosti } of v.ocene) {
    if (mera.id !== id || nalaz?.polozaj !== gde) continue;
    const [od, doo] = orijentir!.zona!;
    const koliko = vrednosti.filter((x) => (gde === 'ispod' ? x < od : x > doo)).length;
    if (koliko / vrednosti.length < 0.6) continue;
    return { prosek: mera.ispis(nalaz.prosek), ugao: velicina(mera, nalaz.prosek), koliko: naSuteva(koliko, vrednosti.length) };
  }
  return null;
}

/** Na primer: na 4 od 5 šuteva. */
const naSuteva = (deo: number, sve: number) => tr(`na ${deo} od ${sve} šuteva`, `in ${deo} of ${sve} shots`);

/** Većina promašaja je iste vrste, i to više nego što bi bilo slučajno. */
function vecinaPromasaja(promasaji: SacuvanSut[], vrste: string[], slucajno: number): string | null {
  const poznati = promasaji.filter((s) => s.ishod !== 'promasaj');
  const k = poznati.filter((s) => vrste.includes(s.ishod!)).length;
  return poznati.length >= 5 && k / poznati.length >= 0.6 && barToliko(k, poznati.length, slucajno) < 0.05
    ? tr(`${k} od ${poznati.length} promašaja`, `${k} of ${poznati.length} misses`)
    : null;
}

const STAV: Pick<Pravilo, 'zasto' | 'vezba' | 'izvori' | 'dokaz'> = {
  zasto: {
    sr: 'Treneri prvo sređuju stav, jer se na njega oslanja sve ostalo.',
    en: 'Coaches fix the stance first, because everything else rests on it.',
  },
  vezba: [
    {
      sr: 'Stani na oko 1 m od koša. Stopala su u širini ramena, kolena malo savijena, težina na obe noge.',
      en: 'Stand about 1 m from the basket. Feet shoulder-width apart, knees slightly bent, weight on both feet.',
    },
    {
      sr: 'Posle svakog šuta zastani i proveri da li stojiš mirno.',
      en: 'After every shot, hold still and check that you are standing steady.',
    },
    { sr: 'Kad pogodiš tri puta, pređi na sledeće mesto oko koša.', en: 'After three makes, move to the next spot around the basket.' },
  ],
  izvori: [8, 10],
  dokaz: 'treneri',
};

const IZBLIZA_SA_TRI_MESTA: Dvojezicno = {
  sr: 'Šutiraj sa 1 do 1,5 m od koša, po 20 puta sa tri mesta.',
  en: 'Shoot from 1 to 1.5 m away, 20 times from each of three spots.',
};
const JEDNOM_PA_OBE: Dvojezicno = {
  sr: 'Smenjuj pet šuteva jednom rukom i pet sa obe.',
  en: 'Alternate five one-handed shots with five using both hands.',
};
const SPREDA_TACNO = () =>
  tr('Važi samo ako je telefon stajao tačno ispred.', 'This holds only if the phone stood directly in front.');

export const PRAVILA: Pravilo[] = [
  {
    ...STAV,
    id: 'stav-uzak',
    dobro: uOrijentiru(['stav'], ['ispod']),
    naslov: { sr: 'Stopala malo šire', en: 'Feet a little wider' },
    nadji: (v) => {
      const n = van(v, 'stav', 'ispod');
      return n && tr(
        `Stopala su uža od ramena: u proseku ${n.prosek} širine ramena, ${n.koliko}.`,
        `The feet are narrower than the shoulders: ${n.prosek} of shoulder width on average, ${n.koliko}.`,
      );
    },
  },
  {
    ...STAV,
    id: 'stav-sirok',
    dobro: uOrijentiru(['stav'], ['iznad']),
    naslov: { sr: 'Stopala malo bliže', en: 'Feet a little closer' },
    nadji: (v) => {
      const n = van(v, 'stav', 'iznad');
      return n && tr(
        `Stopala su šira od ramena: u proseku ${n.prosek} širine ramena, ${n.koliko}.`,
        `The feet are wider than the shoulders: ${n.prosek} of shoulder width on average, ${n.koliko}.`,
      );
    },
  },
  {
    id: 'trup',
    dobro: uOrijentiru(['trup-izbacaj'], ['ispod', 'iznad']),
    naslov: { sr: 'Diži se pravo naviše', en: 'Rise straight up' },
    zasto: {
      sr: 'U istraživanju slobodnih bacanja su bolji šuteri pri izbačaju bili uspravniji. Treneri kažu da se telo naginje kad stopala nisu poravnata ili se pomoćna ruka spusti prerano.',
      en: 'In a study of free throws, better shooters were more upright at release. Coaches say the body leans when the feet are not lined up or the guide hand drops too early.',
    },
    vezba: [
      { sr: 'Pre šuta poravnaj stopala ka košu.', en: 'Before the shot, line up your feet with the basket.' },
      {
        sr: 'Kreni izbliza, sa 1 do 1,5 m, i diži se pravo naviše, bez naginjanja.',
        en: 'Start close, from 1 to 1.5 m, and rise straight up without leaning.',
      },
      { sr: 'Pomoćnu ruku ne spuštaj pre izbačaja.', en: 'Do not drop your guide hand before release.' },
    ],
    izvori: [4, 9, 25],
    dokaz: 'srednje',
    nadji: (v) => {
      const n = van(v, 'trup-izbacaj', 'ispod') ?? van(v, 'trup-izbacaj', 'iznad');
      return n && tr(
        `Trup je pri izbačaju u proseku ${n.prosek}, a van uspravnog je ${n.koliko}.`,
        `At release the trunk leans ${n.prosek} on average, and it is not upright ${n.koliko}.`,
      );
    },
  },
  {
    id: 'doskok',
    dobro: uOrijentiru(['doskok', 'doskok-u-stranu'], ['ispod', 'iznad']),
    naslov: { sr: 'Skoči pravo naviše i doskoči na isto mesto', en: 'Jump straight up and land in the same spot' },
    zasto: {
      sr: 'Treneri po doskoku procenjuju ravnotežu, a na nju se oslanja ceo šut. Izdaleka telo sme malo napred, ali ne nazad ni u stranu.',
      en: 'Coaches judge balance by the landing, and the whole shot rests on balance. From long range the body may go a little forward, but not backward or sideways.',
    },
    vezba: [
      {
        sr: 'Šutiraj deset puta izbliza. Posle svakog šuta ostani na mestu doskoka i pogledaj koliko je daleko od mesta odraza.',
        en: 'Take ten close shots. After each one stay where you landed and look how far it is from where you took off.',
      },
      {
        sr: 'Udaljavaj se malo po malo. Čim telo počne da beži, vrati se bliže.',
        en: 'Move back little by little. As soon as your body starts to drift, come closer again.',
      },
      {
        sr: 'Posle driblinga prvo uhvati loptu ispred kolena noge na strani šuterske ruke, pa tek onda skoči pravo naviše.',
        en: 'After a dribble, first pick the ball up in front of the knee on your shooting-hand side, and only then jump straight up.',
      },
    ],
    izvori: [8, 33, 34, 35],
    dokaz: 'treneri',
    nadji: (v) => {
      const n = van(v, 'doskok', 'ispod') ?? van(v, 'doskok', 'iznad') ?? van(v, 'doskok-u-stranu', 'ispod') ?? van(v, 'doskok-u-stranu', 'iznad');
      return n && tr(
        `Mesto doskoka je u proseku ${n.prosek} od mesta odraza, a van orijentira je ${n.koliko}.`,
        `Compared with takeoff, the landing is ${n.prosek} on average, and it is outside the reference ${n.koliko}.`,
      );
    },
  },
  {
    id: 'kasno',
    dobro: uOrijentiru(['izbacaj-skok'], ['iznad']),
    naslov: { sr: 'Izbaci loptu na vrhu skoka ili malo pre njega', en: 'Release the ball at the top of the jump or just before it' },
    zasto: {
      sr: 'Treneri kažu da je to važnije što se šutira sa veće udaljenosti, jer tada skok pomaže da lopta stigne do koša. Kad telo već pada, sva snaga mora da dođe iz ruke.',
      en: 'Coaches say this matters more the farther away you shoot, because the jump then helps the ball reach the basket. When the body is already coming down, all the power has to come from the arm.',
    },
    vezba: [
      {
        sr: 'Kreni sasvim blizu koša, na korak od njega, i misli samo na trenutak kad lopta napušta šaku.',
        en: 'Start very close, one step from the basket, and think only about the moment the ball leaves your hand.',
      },
      {
        sr: 'Udaljavaj se malo po malo. Kad se pokret pokvari, vrati se bliže.',
        en: 'Move back little by little. When your form breaks down, come closer again.',
      },
    ],
    izvori: [33],
    dokaz: 'treneri',
    nadji: (v) => {
      const n = van(v, 'izbacaj-skok', 'iznad');
      return n && tr(
        `Lopta napušta šaku kad telo već pada, u proseku ${n.prosek}, i tako je ${n.koliko}.`,
        `The ball leaves the hand when the body is already coming down, ${n.prosek} on average, ${n.koliko}.`,
      );
    },
  },
  {
    id: 'ruka-gore',
    dobro: ({ grupe }) => {
      const r = grupe.flatMap((g) => prekratko(g) ?? []);
      return r.length ? r.every(({ kratko, sve }) => kratko / sve <= 0.2) : null;
    },
    naslov: { sr: 'Ruka ostaje gore dok lopta ne stigne do koša', en: 'Hold your follow-through until the ball reaches the basket' },
    zasto: {
      sr: 'Treneri posle stava prvo traže miran završni pokret. Kad se ruka odmah spusti, pokret često nije završen.',
      en: 'After the stance, the first thing coaches want is a steady follow-through. When the hand drops right away, the motion is often not finished.',
    },
    vezba: [
      {
        sr: 'Počni trening sa 30 do 50 šuteva izbliza, i misli samo na ovo.',
        en: 'Start the session with 30 to 50 close shots and think only about this.',
      },
      { sr: 'Posle svakog šuta zadrži ruku gore i polako izbroj do dva.', en: 'After every shot keep your hand up and slowly count to two.' },
      { sr: 'Na kraju pokreta prsti gledaju nadole, ka košu.', en: 'At the end of the motion the fingers point down, toward the basket.' },
    ],
    izvori: [8, 10, 17],
    dokaz: 'treneri',
    nadji: ({ grupe }) => {
      for (const g of grupe) {
        const r = prekratko(g);
        if (!r || r.kratko / r.sve < 0.6) continue;
        const { kratko, sve, treba } = r;
        return tr(
          `Na ${kratko} od ${sve} šuteva ruka se spustila pre nego što lopta stigne do koša, a za to joj treba oko ${broj(treba, 1)} s.`,
          `In ${kratko} of ${sve} shots the hand came down before the ball reached the basket, which takes about ${broj(treba, 1)} s.`,
        );
      }
      return null;
    },
  },
  {
    id: 'lakat-posle',
    dobro: uOrijentiru(['lakat-posle'], ['ispod']),
    naslov: { sr: 'Ispruži ruku do kraja', en: 'Straighten your arm all the way' },
    zasto: {
      sr: 'Nedovršen pokret je po trenerima čest uzrok kratkih šuteva. U istraživanju je ruka pri izbačaju bila ispružena oko 160° i kod boljih i kod slabijih šutera.',
      en: 'Coaches say an unfinished motion is a common cause of short shots. In one study the elbow was at about 160° at release in both better and weaker shooters.',
    },
    vezba: [
      {
        sr: 'Izbliza guraj loptu prvo naviše, pa ka košu, i ispruži lakat do kraja.',
        en: 'From close range push the ball up first, then toward the basket, and extend your elbow fully.',
      },
      { sr: 'Zadrži ruku gore i polako izbroj do dva.', en: 'Keep your hand up and slowly count to two.' },
      { sr: 'Ako za to nema dovoljno snage, priđi bliže košu.', en: 'If you are not strong enough for that, move closer to the basket.' },
    ],
    izvori: [4, 8, 9, 17],
    dokaz: 'slabo',
    nadji: (v) => {
      const n = van(v, 'lakat-posle', 'ispod');
      return n && tr(
        `Lakat se posle izbačaja ispruži samo do ${n.prosek}, ${n.koliko} manje od 160°.`,
        `After release the elbow straightens only to ${n.prosek}, and to less than 160° ${n.koliko}.`,
      );
    },
  },
  {
    id: 'ravan',
    dobro: uOrijentiru(['ugao-lopte'], ['ispod']),
    naslov: { sr: 'Podigni luk lopte', en: 'Put more arc on your shot' },
    zasto: {
      sr: 'Ravna lopta ima manji otvor obruča kroz koji može da prođe. Treneri kažu da je šut ravan kad je zglob šake ukočen ili kad se lopta gura ka košu umesto naviše.',
      en: 'A flat shot sees a smaller opening of the rim. Coaches say a shot is flat when the wrist is stiff, or when the ball is pushed toward the basket instead of up.',
    },
    vezba: [
      {
        sr: 'Zglob šake savij unazad dok se na njemu ne pojave bore, a lakat drži ispod lopte.',
        en: 'Bend your wrist back until it wrinkles, and keep your elbow under the ball.',
      },
      {
        sr: 'Misli: prvo gore, pa ka košu. Na kraju pokreta lakat je u visini obrva. Ako je ostao u visini grudi, šut je bio ravan.',
        en: 'Think: up first, then toward the basket. At the end of the motion your elbow is at eyebrow height. If it stayed at chest height, the shot was flat.',
      },
      {
        sr: 'Čistih pogodaka, bez obruča: 10 sa 1 m, 7 sa 1,5 m, 5 sa 2 m, pa 5 sa slobodnih bacanja.',
        en: 'Clean makes that do not touch the rim: 10 from 1 m, 7 from 1.5 m, 5 from 2 m, then 5 from the free-throw line.',
      },
    ],
    izvori: [18, 9, 20],
    dokaz: 'treneri',
    nadji: (v) => {
      const n = van(v, 'ugao-lopte', 'ispod');
      return n && tr(
        `Lopta izlazi iz šake ravno, u proseku pod ${n.prosek}. Ispod orijentira je ${n.koliko}.`,
        `The ball leaves the hand flat, at ${n.prosek} on average. It is below the reference ${n.koliko}.`,
      );
    },
  },
  {
    id: 'kratki',
    poPromasajima: true,
    dobro: retkoPromasuje(['kratak']),
    naslov: { sr: 'Promašaji su kratki: priđi bliže i uzmi snagu iz nogu', en: 'Your misses are short: move closer and use your legs' },
    zasto: {
      sr: 'Kratki šutevi po trenerima dolaze od slabog rada nogu, nedovršenog pokreta ili neujednačenog ritma. Kod mlađih je to često samo manjak snage.',
      en: 'Coaches say short shots come from weak use of the legs, an unfinished motion or an uneven rhythm. In younger players it is often just a lack of strength.',
    },
    vezba: [
      { sr: 'Priđi toliko da lopta stiže do koša bez naprezanja.', en: 'Move close enough for the ball to reach the basket without straining.' },
      { sr: 'Spusti se malo dublje u kolenima i ispruži ruku do kraja.', en: 'Bend your knees a little deeper and straighten your arm all the way.' },
      { sr: 'Ako i dalje fali, gađaj zadnji deo obruča.', en: 'If you are still short, aim for the back of the rim.' },
    ],
    izvori: [8, 9],
    dokaz: 'treneri',
    nadji: ({ promasaji }) => {
      const n = vecinaPromasaja(promasaji, ['kratak'], 0.25);
      return n && tr(`Kratko je bilo ${n}.`, `${n} were short.`);
    },
  },
  {
    id: 'u-stranu',
    poPromasajima: true,
    dobro: retkoPromasuje(['levo', 'desno']),
    naslov: { sr: 'Promašaji idu u stranu: prvo stopala, pa lakat', en: 'Your misses go left or right: feet first, then the elbow' },
    zasto: {
      sr: 'Treneri kažu da lopta ide u stranu kad stopala nisu okrenuta ka košu ili lakat beži od tela.',
      en: 'Coaches say the ball goes to the side when the feet do not point to the basket or the elbow flares out.',
    },
    vezba: [
      { sr: 'Pre šuta proveri da li su stopala okrenuta ka košu.', en: 'Before the shot, check that your feet point to the basket.' },
      { sr: 'Lakat drži ispod lopte, iznad palca na nozi.', en: 'Keep your elbow under the ball, above your big toe.' },
      {
        sr: 'Desetak minuta šutiraj jednom rukom, sa oko 1 m od koša.',
        en: 'Shoot with one hand for about ten minutes, from about 1 m away.',
      },
    ],
    izvori: [8, 9],
    dokaz: 'treneri',
    nadji: ({ promasaji }) => {
      const n = vecinaPromasaja(promasaji, ['levo', 'desno'], 0.5);
      return n && tr(`U stranu je otišlo ${n}.`, `${n} went left or right.`);
    },
  },
  {
    id: 'glava',
    dobro: uOrijentiru(['glava-dizanje'], ['ispod']),
    naslov: { sr: 'Pogled na obruč pre nego što lopta krene gore', en: 'Eyes on the rim before the ball starts up' },
    zasto: {
      sr: 'Vrhunski igrači su više pogađali kad su ranije i duže gledali u obruč. Kamera vidi samo glavu, ne i oči.',
      en: 'Elite players made more shots when they looked at the rim earlier and longer. The camera sees only the head, not the eyes.',
    },
    vezba: [
      { sr: 'Pre šuta izaberi jedno mesto na obruču.', en: 'Before the shot, pick one spot on the rim.' },
      {
        sr: 'Gledaj ga dok lopta ne prođe kroz koš i ne pomeraj bradu.',
        en: 'Look at it until the ball goes through the basket, and do not move your chin.',
      },
      { sr: 'Neka neko gleda tvoju glavu i kaže ti kad se pomeri.', en: 'Have someone watch your head and tell you when it moves.' },
    ],
    izvori: [9, 10, 16],
    dokaz: 'srednje',
    nadji: (v) => {
      const n = van(v, 'glava-dizanje', 'ispod');
      return n && tr(
        `Kad lopta krene gore, glava je okrenuta nadole, u proseku ${n.ugao}, i tako je ${n.koliko}.`,
        `When the ball starts up, the head points down, by ${n.ugao} on average, ${n.koliko}.`,
      );
    },
  },
  {
    id: 'pomocna',
    dobro: uOrijentiru(['pomocna-dlan-posle'], ['iznad']),
    naslov: { sr: 'Pomoćna ruka samo pridržava loptu', en: 'The guide hand only steadies the ball' },
    zasto: {
      sr: 'Treneri kažu: kad se dlan pomoćne ruke posle izbačaja okrene ka košu, palac je verovatno gurnuo loptu. Zbog toga lopta skreće levo ili desno.',
      en: 'Coaches say: when the guide-hand palm turns toward the basket after release, the thumb has probably pushed the ball. That makes the ball drift left or right.',
    },
    vezba: [
      {
        sr: 'Stavi novčić između palca i kažiprsta pomoćne ruke. Ako pri šutu ispadne, palac je gurnuo loptu.',
        en: 'Hold a coin between the thumb and index finger of your guide hand. If it falls out during the shot, the thumb pushed the ball.',
      },
      IZBLIZA_SA_TRI_MESTA,
      JEDNOM_PA_OBE,
    ],
    izvori: [9, 22, 25],
    dokaz: 'treneri',
    odGodina: 14,
    nadji: (v) => {
      const n = van(v, 'pomocna-dlan-posle', 'iznad');
      return n && `${tr(
        `Dlan pomoćne ruke se posle izbačaja okrene ka košu, u proseku ${n.ugao}. Više od 30° je ${n.koliko}.`,
        `After release the guide-hand palm turns toward the basket, by ${n.ugao} on average. It is more than 30° ${n.koliko}.`,
      )} ${SPREDA_TACNO()}`;
    },
  },
  {
    id: 'pomocna-mesto',
    dobro: uOrijentiru(['pomocna-na-lopti'], ['ispod']),
    naslov: { sr: 'Pomoćna šaka sa strane lopte', en: 'Guide hand on the side of the ball' },
    zasto: {
      sr: 'Treneri traže da pomoćna šaka stoji sa strane lopte i samo je pridržava. Koliko to menja šut, ne kaže nijedan izvor.',
      en: 'Coaches want the guide hand on the side of the ball, only steadying it. None of the sources says how much this changes the shot.',
    },
    vezba: [
      {
        sr: 'Pre šuta proveri da li je pomoćna šaka tačno sa strane lopte, sa prstima naviše.',
        en: 'Before the shot, check that your guide hand is exactly on the side of the ball, with the fingers up.',
      },
      IZBLIZA_SA_TRI_MESTA,
      JEDNOM_PA_OBE,
    ],
    izvori: [18, 25, 26],
    dokaz: 'treneri',
    odGodina: 14,
    nadji: (v) => {
      const n = van(v, 'pomocna-na-lopti', 'ispod');
      return n && `${tr(
        `Pred izbačaj je pomoćna šaka ispred lopte, u proseku ${n.ugao}. Više od 30° je ${n.koliko}.`,
        `Just before release the guide hand is in front of the ball, by ${n.ugao} on average. It is more than 30° ${n.koliko}.`,
      )} ${SPREDA_TACNO()}`;
    },
  },
  {
    id: 'isto',
    prati: ({ ocene }) => najnejednakije(ocene).map((o) => o.mera.id),
    dobro: ({ ocene }, ranije) =>
      (ranije.every((id) => ocene.some((o) => o.mera.id === id && o.nalaz)) ? najnejednakije(ocene).length === 0 : null),
    naslov: { sr: 'Neka svaki šut bude isti', en: 'Make every shot the same' },
    zasto: {
      sr: 'U istraživanju su bolje pogađali igrači kojima brzina lopte manje varira. Za uglove tela nemamo tako dobar dokaz, ali treneri traže istu pripremu za svaki šut.',
      en: 'In one study, players whose ball speed varied less shot better. For body angles we do not have evidence that good, but coaches want the same preparation for every shot.',
    },
    vezba: [
      {
        sr: 'Šutiraj izbliza u serijama po 10, sa istog mesta i sa istom pripremom.',
        en: 'Shoot from close range in sets of 10, from the same spot and with the same preparation.',
      },
      {
        sr: 'Korak dalje napravi tek kad uđe 8 od 10 i pokret ostane isti.',
        en: 'Take a step back only when 8 of 10 go in and your form stays the same.',
      },
    ],
    izvori: [2, 9, 17, 18],
    dokaz: 'srednje',
    nadji: ({ ocene }) => {
      const [o] = najnejednakije(ocene);
      if (!o) return null;
      const [naziv, od, n] = [tr(o.mera.naziv), raspon(o.mera, o.vrednosti), o.vrednosti.length];
      return tr(`Najviše se razlikuje „${naziv}“: ${od}, na ${n} šuteva.`, `What differs most is “${naziv}”: ${od}, over ${n} shots.`);
    },
  },
];

/** Mere koje se od šuta do šuta razlikuju više nego što merenje samo šeta, od najveće razlike. */
export const najnejednakije = (ocene: Ocena[]): Ocena[] =>
  ocene.filter((o) => o.nalaz && o.nalaz.nejednako > 0).sort((a, b) => b.nalaz!.nejednako - a.nalaz!.nejednako);

export interface ZaTrening {
  savet: Savet | null;
  /** Ostalo što je viđeno, za neki sledeći trening. Kad se zbog uzrasta ne ispravlja, piše zašto. */
  kasnije: (Savet & { odlozeno?: string })[];
  /** Zašto nema saveta. */
  nema: string | null;
}

/** Zašto se ovo u tom uzrastu ne ispravlja, ili null. */
export function odlozeno(odGodina: number | undefined, uzrast: number | null): string | null {
  if (odGodina === undefined || (uzrast !== null && uzrast >= odGodina)) return null;
  return uzrast === null
    ? tr(
      `Ovo se ispravlja tek od ${odGodina}. godine, a mesec i godina rođenja nisu upisani.`,
      `This is corrected only from the age of ${odGodina}, and the month and year of birth have not been entered.`,
    )
    : tr(
      `Ovo se ispravlja tek od ${odGodina}. godine. Mlađima pomoćna ruka daje snagu koju još nemaju.`,
      `This is corrected only from the age of ${odGodina}. For younger players the guide hand adds strength they do not have yet.`,
    );
}

/** Uzrast je null kad mesec i godina rođenja nisu upisani. Tada se pomoćna ruka ne ispravlja, za slučaj da je dete. */
export function savetZa(grupe: Grupa[], uzrast: number | null): ZaTrening {
  const najvise = Math.max(0, ...grupe.map((g) => g.sutevi.length));
  if (najvise < NAJMANJE_SUTEVA) {
    return {
      savet: null, kasnije: [],
      nema: tr(
        `Za savet treba bar ${NAJMANJE_SUTEVA} šuteva snimljenih sa istog mesta. Na ovom treningu ih je najviše ${najvise}.`,
        `A tip needs at least ${NAJMANJE_SUTEVA} shots filmed from the same spot. This session has ${najvise} at most.`,
      ),
    };
  }
  const v = pogledaj(grupe);
  let savet: Savet | null = null;
  const kasnije: ZaTrening['kasnije'] = [];
  for (const { nadji, odGodina, id, naslov, zasto: razlog, vezba, izvori, dokaz } of PRAVILA) {
    const vidjeno = nadji(v);
    if (!vidjeno) continue;
    const p = { id, naslov, zasto: razlog, vezba, izvori, dokaz };
    const zasto = odlozeno(odGodina, uzrast);
    if (!savet && !zasto) savet = { ...p, vidjeno };
    else kasnije.push({ ...p, vidjeno, ...(zasto && { odlozeno: zasto }) });
  }
  return {
    savet,
    kasnije,
    nema: savet ? null : tr(
      'Na ovom treningu ništa ne odstupa toliko da bi se pouzdano videlo. Nastavi isto i snimi još šuteva.',
      'Nothing in this session is off by enough to be seen reliably. Keep going the same way and film more shots.',
    ),
  };
}

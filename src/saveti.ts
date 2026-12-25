/**
 * Jedan savet po treningu. Redosled je kod trenera uvek isti: prvo stav, pa završni pokret, a pomoćna ruka na kraju.
 * Vežbe su prepričane iz navedenih izvora, a pravila objašnjena u docs/struka.md, odeljak 4.
 */
import { broj } from './izvestaj.ts';
import type { Dokaz } from './izvori.ts';
import type { SacuvanSut } from './podaci.ts';
import { barToliko } from './statistika.ts';
import { type Grupa, NAJMANJE_SUTEVA, type Ocena, oceniSve } from './trening.ts';
import { letLopte, raspon, velicina } from './obrada/sazetak.ts';

export interface Savet {
  id: string;
  naslov: string;
  /** Šta je izmereno i na koliko šuteva. */
  vidjeno: string;
  zasto: string;
  vezba: string[];
  izvori: number[];
  dokaz: Dokaz;
}

interface Vidjeno {
  grupe: Grupa[];
  ocene: Ocena[];
  promasaji: SacuvanSut[];
}

interface Pravilo extends Omit<Savet, 'vidjeno'> {
  /** Od koliko godina se ovo ispravlja. Mlađima se samo pokaže. */
  odGodina?: number;
  /** Null kad ovo na treningu nije problem, ili ne može pouzdano da se vidi. */
  nadji: (v: Vidjeno) => string | null;
}

/** Prosek je van orijentira više nego što merenje greši, i tako je na većini šuteva. */
function van(v: Vidjeno, id: string, gde: 'ispod' | 'iznad') {
  for (const { mera, nalaz, orijentir, vrednosti } of v.ocene) {
    if (mera.id !== id || nalaz?.polozaj !== gde) continue;
    const [od, doo] = orijentir!.zona!;
    const koliko = vrednosti.filter((x) => (gde === 'ispod' ? x < od : x > doo)).length;
    if (koliko / vrednosti.length >= 0.6) return { prosek: mera.ispis(nalaz.prosek), ugao: velicina(mera, nalaz.prosek), koliko: `na ${koliko} od ${vrednosti.length} šuteva` };
  }
  return null;
}

/** Većina promašaja je iste vrste, i to više nego što bi bilo slučajno. */
function vecinaPromasaja(promasaji: SacuvanSut[], vrste: string[], slucajno: number): string | null {
  const poznati = promasaji.filter((s) => s.ishod !== 'promasaj');
  const k = poznati.filter((s) => vrste.includes(s.ishod!)).length;
  return poznati.length >= 5 && k / poznati.length >= 0.6 && barToliko(k, poznati.length, slucajno) < 0.05
    ? `${k} od ${poznati.length} promašaja`
    : null;
}

const STAV = {
  zasto: 'Treneri prvo sređuju stav, jer se na njega oslanja sve ostalo.',
  vezba: [
    'Stani na oko 1 m od koša. Stopala su u širini ramena, kolena malo savijena, težina na obe noge.',
    'Posle svakog šuta zastani i proveri da li stojiš mirno.',
    'Kad pogodiš tri puta, pređi na sledeće mesto oko koša.',
  ],
  izvori: [8, 10],
  dokaz: 'treneri',
} as const;

export const PRAVILA: Pravilo[] = [
  {
    ...STAV,
    id: 'stav-uzak',
    naslov: 'Stopala malo šire',
    vezba: [...STAV.vezba],
    izvori: [...STAV.izvori],
    nadji: (v) => {
      const n = van(v, 'stav', 'ispod');
      return n && `Stopala su uža od ramena: u proseku ${n.prosek} širine ramena, ${n.koliko}.`;
    },
  },
  {
    ...STAV,
    id: 'stav-sirok',
    naslov: 'Stopala malo bliže',
    vezba: [...STAV.vezba],
    izvori: [...STAV.izvori],
    nadji: (v) => {
      const n = van(v, 'stav', 'iznad');
      return n && `Stopala su šira od ramena: u proseku ${n.prosek} širine ramena, ${n.koliko}.`;
    },
  },
  {
    id: 'trup',
    naslov: 'Diži se pravo naviše',
    zasto: 'U istraživanju slobodnih bacanja su bolji šuteri pri izbačaju bili uspravniji. Treneri kažu da se telo naginje kad stopala nisu poravnata ili se pomoćna ruka spusti prerano.',
    vezba: [
      'Pre šuta poravnaj stopala ka košu.',
      'Kreni izbliza, sa 1 do 1,5 m, i diži se pravo naviše, bez naginjanja.',
      'Pomoćnu ruku ne spuštaj pre izbačaja.',
    ],
    izvori: [4, 9, 25],
    dokaz: 'srednje',
    nadji: (v) => {
      const n = van(v, 'trup-izbacaj', 'ispod') ?? van(v, 'trup-izbacaj', 'iznad');
      return n && `Trup je pri izbačaju u proseku ${n.prosek}, a van uspravnog je ${n.koliko}.`;
    },
  },
  {
    id: 'doskok',
    naslov: 'Skoči pravo naviše i doskoči na isto mesto',
    zasto: 'Treneri po doskoku procenjuju ravnotežu, a na nju se oslanja ceo šut. Izdaleka telo sme malo napred, ali ne nazad ni u stranu.',
    vezba: [
      'Šutiraj deset puta izbliza. Posle svakog šuta ostani na mestu doskoka i pogledaj koliko je daleko od mesta odraza.',
      'Udaljavaj se malo po malo. Čim telo počne da beži, vrati se bliže.',
      'Posle driblinga prvo uhvati loptu ispred kolena noge na strani šuterske ruke, pa tek onda skoči pravo naviše.',
    ],
    izvori: [8, 33, 34, 35],
    dokaz: 'treneri',
    nadji: (v) => {
      const n = van(v, 'doskok', 'ispod') ?? van(v, 'doskok', 'iznad') ?? van(v, 'doskok-u-stranu', 'ispod') ?? van(v, 'doskok-u-stranu', 'iznad');
      return n && `Mesto doskoka je u proseku ${n.prosek} od mesta odraza, a van orijentira je ${n.koliko}.`;
    },
  },
  {
    id: 'kasno',
    naslov: 'Izbaci loptu na vrhu skoka ili malo pre njega',
    zasto: 'Treneri kažu da je to važnije što se šutira sa veće udaljenosti, jer tada skok pomaže da lopta stigne do koša. Kad telo već pada, sva snaga mora da dođe iz ruke.',
    vezba: [
      'Kreni sasvim blizu koša, na korak od njega, i misli samo na trenutak kad lopta napušta šaku.',
      'Udaljavaj se malo po malo. Kad se pokret pokvari, vrati se bliže.',
    ],
    izvori: [33],
    dokaz: 'treneri',
    nadji: (v) => {
      const n = van(v, 'izbacaj-skok', 'iznad');
      return n && `Lopta napušta šaku kad telo već pada, u proseku ${n.prosek}, i tako je ${n.koliko}.`;
    },
  },
  {
    id: 'ruka-gore',
    naslov: 'Ruka ostaje gore dok lopta ne stigne do koša',
    zasto: 'Treneri posle stava prvo traže miran završni pokret. Kad se ruka odmah spusti, pokret često nije završen.',
    vezba: [
      'Počni trening sa 30 do 50 šuteva izbliza, i misli samo na ovo.',
      'Posle svakog šuta zadrži ruku gore i polako izbroj do dva.',
      'Na kraju pokreta prsti gledaju nadole, ka košu.',
    ],
    izvori: [8, 10, 17],
    dokaz: 'treneri',
    nadji: ({ grupe }) => {
      for (const { sutevi, udaljenost } of grupe) {
        const trajanja = sutevi.flatMap((s) => s.mere['ruka-gore'] ?? []);
        const treba = letLopte(udaljenost ?? 4.2);
        // Merenje je tačno na desetinku sekunde.
        const kratko = trajanja.filter((t) => t < treba - 0.1);
        if (trajanja.length < NAJMANJE_SUTEVA || kratko.length / trajanja.length < 0.6) continue;
        return `Na ${kratko.length} od ${trajanja.length} šuteva ruka se spustila pre nego što lopta stigne do koša, a za to joj treba oko ${broj(treba, 1)} s.`;
      }
      return null;
    },
  },
  {
    id: 'lakat-posle',
    naslov: 'Ispruži ruku do kraja',
    zasto: 'Nedovršen pokret je po trenerima čest uzrok kratkih šuteva. U istraživanju je ruka pri izbačaju bila ispružena oko 160° i kod boljih i kod slabijih šutera.',
    vezba: [
      'Izbliza guraj loptu prvo naviše, pa ka košu, i ispruži lakat do kraja.',
      'Zadrži ruku gore i polako izbroj do dva.',
      'Ako za to nema dovoljno snage, priđi bliže košu.',
    ],
    izvori: [4, 8, 9, 17],
    dokaz: 'slabo',
    nadji: (v) => {
      const n = van(v, 'lakat-posle', 'ispod');
      return n && `Lakat se posle izbačaja ispruži samo do ${n.prosek}, ${n.koliko} manje od 160°.`;
    },
  },
  {
    id: 'ravan',
    naslov: 'Podigni luk lopte',
    zasto: 'Ravna lopta ima manji otvor obruča kroz koji može da prođe. Treneri kažu da je šut ravan kad je zglob šake ukočen ili kad se lopta gura ka košu umesto naviše.',
    vezba: [
      'Zglob šake savij unazad dok se na njemu ne pojave bore, a lakat drži ispod lopte.',
      'Misli: prvo gore, pa ka košu. Na kraju pokreta lakat je u visini obrva. Ako je ostao u visini grudi, šut je bio ravan.',
      'Čistih pogodaka, bez obruča: 10 sa 1 m, 7 sa 1,5 m, 5 sa 2 m, pa 5 sa slobodnih bacanja.',
    ],
    izvori: [18, 9, 20],
    dokaz: 'treneri',
    nadji: (v) => {
      const n = van(v, 'ugao-lopte', 'ispod');
      return n && `Lopta izlazi iz šake ravno, u proseku pod ${n.prosek}. Ispod orijentira je ${n.koliko}.`;
    },
  },
  {
    id: 'kratki',
    naslov: 'Promašaji su kratki: priđi bliže i uzmi snagu iz nogu',
    zasto: 'Kratki šutevi po trenerima dolaze od slabog rada nogu, nedovršenog pokreta ili neujednačenog ritma. Kod mlađih je to često samo manjak snage.',
    vezba: [
      'Priđi toliko da lopta stiže do koša bez naprezanja.',
      'Spusti se malo dublje u kolenima i ispruži ruku do kraja.',
      'Ako i dalje fali, gađaj zadnji deo obruča.',
    ],
    izvori: [8, 9],
    dokaz: 'treneri',
    nadji: ({ promasaji }) => {
      const n = vecinaPromasaja(promasaji, ['kratak'], 0.25);
      return n && `Kratko je bilo ${n}.`;
    },
  },
  {
    id: 'u-stranu',
    naslov: 'Promašaji idu u stranu: prvo stopala, pa lakat',
    zasto: 'Treneri kažu da lopta ide u stranu kad stopala nisu okrenuta ka košu ili lakat beži od tela.',
    vezba: [
      'Pre šuta proveri da li su stopala okrenuta ka košu.',
      'Lakat drži ispod lopte, iznad palca na nozi.',
      'Desetak minuta šutiraj jednom rukom, sa oko 1 m od koša.',
    ],
    izvori: [8, 9],
    dokaz: 'treneri',
    nadji: ({ promasaji }) => {
      const n = vecinaPromasaja(promasaji, ['levo', 'desno'], 0.5);
      return n && `U stranu je otišlo ${n}.`;
    },
  },
  {
    id: 'glava',
    naslov: 'Pogled na obruč pre nego što lopta krene gore',
    zasto: 'Vrhunski igrači su više pogađali kad su ranije i duže gledali u obruč. Kamera vidi samo glavu, ne i oči.',
    vezba: [
      'Pre šuta izaberi jedno mesto na obruču.',
      'Gledaj ga dok lopta ne prođe kroz koš i ne pomeraj bradu.',
      'Neka neko gleda tvoju glavu i kaže ti kad se pomeri.',
    ],
    izvori: [9, 10, 16],
    dokaz: 'srednje',
    nadji: (v) => {
      const n = van(v, 'glava-dizanje', 'ispod');
      return n && `Kad lopta krene gore, glava je okrenuta nadole, u proseku ${n.ugao}, i tako je ${n.koliko}.`;
    },
  },
  {
    id: 'pomocna',
    naslov: 'Pomoćna ruka samo pridržava loptu',
    zasto: 'Treneri kažu: kad se dlan pomoćne ruke posle izbačaja okrene ka košu, palac je verovatno gurnuo loptu. Zbog toga lopta skreće levo ili desno.',
    vezba: [
      'Stavi novčić između palca i kažiprsta pomoćne ruke. Ako pri šutu ispadne, palac je gurnuo loptu.',
      'Šutiraj sa 1 do 1,5 m od koša, po 20 puta sa tri mesta.',
      'Smenjuj pet šuteva jednom rukom i pet sa obe.',
    ],
    izvori: [9, 22, 25],
    dokaz: 'treneri',
    odGodina: 14,
    nadji: (v) => {
      const n = van(v, 'pomocna-dlan-posle', 'iznad');
      return n && `Dlan pomoćne ruke se posle izbačaja okrene ka košu, u proseku ${n.ugao}. Više od 30° je ${n.koliko}. Važi samo ako je telefon stajao tačno ispred.`;
    },
  },
  {
    id: 'pomocna-mesto',
    naslov: 'Pomoćna šaka sa strane lopte',
    zasto: 'Treneri traže da pomoćna šaka stoji sa strane lopte i samo je pridržava. Koliko to menja šut, ne kaže nijedan izvor.',
    vezba: [
      'Pre šuta proveri da li je pomoćna šaka tačno sa strane lopte, sa prstima naviše.',
      'Šutiraj sa 1 do 1,5 m od koša, po 20 puta sa tri mesta.',
      'Smenjuj pet šuteva jednom rukom i pet sa obe.',
    ],
    izvori: [18, 25, 26],
    dokaz: 'treneri',
    odGodina: 14,
    nadji: (v) => {
      const n = van(v, 'pomocna-na-lopti', 'ispod');
      return n && `Pred izbačaj je pomoćna šaka ispred lopte, u proseku ${n.ugao}. Više od 30° je ${n.koliko}. Važi samo ako je telefon stajao tačno ispred.`;
    },
  },
  {
    id: 'isto',
    naslov: 'Neka svaki šut bude isti',
    zasto: 'U istraživanju su bolje pogađali igrači kojima brzina lopte manje varira. Za uglove tela nemamo tako dobar dokaz, ali treneri traže istu pripremu za svaki šut.',
    vezba: [
      'Šutiraj izbliza u serijama po 10, sa istog mesta i sa istom pripremom.',
      'Korak dalje napravi tek kad uđe 8 od 10 i pokret ostane isti.',
    ],
    izvori: [2, 9, 17, 18],
    dokaz: 'srednje',
    nadji: ({ ocene }) => {
      const [o] = najnejednakije(ocene);
      return o ? `Najviše se razlikuje „${o.mera.naziv}“: ${raspon(o.mera, o.vrednosti)}, na ${o.vrednosti.length} šuteva.` : null;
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

/** Uzrast je null kad godina rođenja nije upisana. Tada se pomoćna ruka ne ispravlja, za slučaj da je dete. */
export function savetZa(grupe: Grupa[], uzrast: number | null): ZaTrening {
  const najvise = Math.max(0, ...grupe.map((g) => g.sutevi.length));
  if (najvise < NAJMANJE_SUTEVA) {
    return {
      savet: null, kasnije: [],
      nema: `Za savet treba bar ${NAJMANJE_SUTEVA} šuteva snimljenih sa istog mesta. Na ovom treningu ih je najviše ${najvise}.`,
    };
  }
  const v: Vidjeno = {
    grupe,
    ocene: grupe.flatMap(oceniSve),
    promasaji: grupe.flatMap((g) => g.sutevi.filter((s) => s.ishod !== null && s.ishod !== 'pogodak')),
  };
  let savet: Savet | null = null;
  const kasnije: ZaTrening['kasnije'] = [];
  for (const { nadji, odGodina, ...p } of PRAVILA) {
    const vidjeno = nadji(v);
    if (!vidjeno) continue;
    const rano = odGodina !== undefined && (uzrast === null || uzrast < odGodina);
    if (!savet && !rano) savet = { ...p, vidjeno };
    else {
      kasnije.push({
        ...p,
        vidjeno,
        ...(rano && {
          odlozeno: uzrast === null
            ? `Ovo se ispravlja tek od ${odGodina}. godine, a godina rođenja nije upisana.`
            : `Ovo se ispravlja tek od ${odGodina}. godine. Mlađima pomoćna ruka daje snagu koju još nemaju.`,
        }),
      });
    }
  }
  return {
    savet,
    kasnije,
    nema: savet ? null : 'Na ovom treningu ništa ne odstupa toliko da bi se pouzdano videlo. Nastavi isto i snimi još šuteva.',
  };
}

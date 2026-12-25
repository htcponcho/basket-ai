import { type ReactNode, useState } from 'react';
import { broj, SUT, uzBroj } from './izvestaj.ts';
import { Ikona } from './Ikona.tsx';
import { type Dvojezicno, promeniJezik, tr } from './jezik.ts';
import type { Vrsta } from './obrada/skok.ts';
import {
  type Analiza, dan, type Igrac, imeIgraca, type Ishod, ISHODI, odVrste, pravi, type SacuvanSut, SLOBODNA_BACANJA, UDALJENOSTI, VRSTE,
} from './podaci.ts';
import { nazad, zameniAdresu } from './strana.ts';
import { useJezik } from './useJezik.ts';

/** Klizač za jezik, gore desno na svakom ekranu. */
export function PrekidacJezika() {
  const engleski = useJezik() === 'en';
  return (
    <button
      type="button"
      className="jezik"
      role="switch"
      aria-checked={engleski}
      aria-label="English"
      lang="en"
      onClick={() => promeniJezik(engleski ? 'sr' : 'en')}
    >
      <span>SRB</span>
      <span>ENG</span>
    </button>
  );
}

/** Natpis na samom telefonu, koji na iPhone-u nije na srpskom. */
export const Natpis = ({ tekst }: { tekst: string }) => <b lang="en">{tekst}</b>;

export function Zaglavlje({ naslov, ispod }: { naslov: string; ispod?: ReactNode }) {
  return (
    <header className="zaglavlje">
      <button type="button" className="okruglo" onClick={nazad} aria-label={tr('Nazad', 'Back')}><Ikona ime="nazad" /></button>
      <h1>{naslov}</h1>
      <PrekidacJezika />
      {ispod && <p className="tiho">{ispod}</p>}
    </header>
  );
}

export function Izbor<V extends string | number>({ naziv, vrednost, ponuda, promeni, poSadrzaju }: {
  naziv: string;
  /** Null dok ništa nije izabrano. */
  vrednost: V | null;
  ponuda: [V, ReactNode][];
  promeni: (v: V) => void;
  /** Širina prema natpisu, a ne svi jednako. */
  poSadrzaju?: boolean;
}) {
  return (
    <fieldset className={`izbor ${poSadrzaju ? 'po-sadrzaju' : ''}`}>
      <legend>{naziv}</legend>
      {ponuda.map(([v, tekst]) => (
        <label key={v}>
          <input type="radio" name={naziv} checked={v === vrednost} onChange={() => promeni(v)} />
          <span>{tekst}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Tabela naziva kao ponuda za izbor. */
export const ponuda = <K extends string>(nazivi: Record<K, Dvojezicno>): [K, string][] =>
  (Object.keys(nazivi) as K[]).map((k) => [k, tr(nazivi[k])]);

/** Po čemu se vrste razlikuju, kratko. */
const OPISI_VRSTA: Record<Vrsta, Dvojezicno> = {
  mesto: { sr: 'bez skoka, i slobodna bacanja', en: 'without a jump, free throws too' },
  skok: { sr: 'u skoku, sa mesta', en: 'jumping, from a standstill' },
  kretanje: { sr: 'posle driblinga ili trčanja', en: 'after a dribble or a run' },
};

export function IzborVrste({ vrednost, promeni }: { vrednost: Vrsta | null; promeni: (v: Vrsta) => void }) {
  return (
    <Izbor
      naziv={tr('Vrsta šuta', 'Shot type')}
      vrednost={vrednost}
      ponuda={ponuda(VRSTE).map(([v, naziv]) => [v, <>{naziv}<small>{tr(OPISI_VRSTA[v])}</small></>])}
      promeni={promeni}
    />
  );
}

/**
 * Gledanje podataka po vrsti šuta, i uz svaku koliko šuteva ima. Izbor je u adresi, pa ostaje i kad se sa sledećeg
 * ekrana vrati nazad.
 */
export function Kategorije({ na, izabrana, analize, vrste, sve }: {
  /** Adresa ekrana bez vrste. */
  na: string;
  izabrana: Vrsta | null;
  analize: Analiza[];
  /** Kad se ne nude sve tri. */
  vrste?: Vrsta[];
  /** Da li mogu da se gledaju i sve zajedno. */
  sve?: boolean;
}) {
  const suteva = (v: Vrsta | null) => <small>{uzBroj(odVrste(analize, v).flatMap(pravi).length, SUT)}</small>;
  return (
    <Izbor<Vrsta | 'sve'>
      naziv={tr('Vrsta šuta', 'Shot type')}
      vrednost={izabrana ?? 'sve'}
      ponuda={[
        ...(sve ? [['sve', <>{tr('Sve', 'All')}{suteva(null)}</>] satisfies ['sve', ReactNode]] : []),
        ...ponuda(VRSTE).filter(([v]) => !vrste || vrste.includes(v)).map(([v, naziv]): [Vrsta, ReactNode] => [v, <>{naziv}{suteva(v)}</>]),
      ]}
      promeni={(v) => zameniAdresu(v === 'sve' ? na : `${na}/${v}`)}
      poSadrzaju
    />
  );
}

/** Svi šutevi sa snimka, i uz svaki kako se završio. */
export function IzborSuta({ sutevi, izabran, promeni }: {
  sutevi: Pick<SacuvanSut, 'nijeSut' | 'ishod'>[];
  izabran: number;
  promeni: (k: number) => void;
}) {
  const kraj = ({ nijeSut, ishod }: Pick<SacuvanSut, 'nijeSut' | 'ishod'>) => {
    if (nijeSut) return tr('nije šut', 'not a shot');
    if (ishod === null) return '–';
    return ishod === 'promasaj' ? tr('promašaj', 'miss') : tr(ISHODI[ishod]).toLowerCase();
  };
  return (
    <Izbor
      naziv={tr('Šut', 'Shot')}
      vrednost={izabran}
      ponuda={sutevi.map((s, k) => [
        k,
        <>
          {k + 1}
          <small className={s.ishod === 'pogodak' && !s.nijeSut ? 'dobro' : ''}>{kraj(s)}</small>
        </>,
      ])}
      promeni={promeni}
    />
  );
}

/** Još jedan dodir na izabrano briše izbor. */
export function IzborIshoda({ redni, ishod, promeni }: { redni: number; ishod: Ishod | null; promeni: (i: Ishod | null) => void }) {
  const pitanje = tr(`Kako se završio šut ${redni}`, `How did shot ${redni} end`);
  return (
    <div className="ishodi" role="group" aria-label={pitanje}>
      <p className="tiho">
        {pitanje}? {tr('Levo i desno gledaj sa mesta igrača.', 'Left and right are as the player sees them.')}
      </p>
      {ponuda(ISHODI).map(([i, naziv]) => (
        <button key={i} type="button" className="plocica" aria-pressed={i === ishod} onClick={() => promeni(i === ishod ? null : i)}>
          {naziv}
        </button>
      ))}
    </div>
  );
}

export function Polje({ naziv, children }: { naziv: string; children: ReactNode }) {
  return (
    <label className="polje">
      <span>{naziv}</span>
      {children}
    </label>
  );
}

const LINIJE: Record<number, Dvojezicno> = {
  [SLOBODNA_BACANJA]: { sr: ' (slobodna bacanja)', en: ' (free throws)' },
  6.75: { sr: ' (trojka)', en: ' (three-pointer)' },
};

export function IzborUdaljenosti({ vrednost, promeni }: { vrednost: number | null; promeni: (v: number | null) => void }) {
  return (
    <Polje naziv={tr('Udaljenost, od tačke ispod obruča', 'Distance, from the point below the rim')}>
      <select value={vrednost ?? ''} onChange={(e) => promeni(e.target.value ? Number(e.target.value) : null)}>
        <option value="">{tr('Nije upisano', 'Not entered')}</option>
        {/* Iz kopije može da dođe i broj koji se ovde ne nudi. */}
        {[...new Set([...UDALJENOSTI, ...(vrednost === null ? [] : [vrednost])])].sort((a, b) => a - b).map((u) => (
          <option key={u} value={u}>{metara(u)}{LINIJE[u] && tr(LINIJE[u])}</option>
        ))}
      </select>
    </Polje>
  );
}

const metara = (u: number) => `${broj(u, u % 1 ? (u * 10) % 1 ? 2 : 1 : 0)} m`;
const saUdaljenosti = (u: number) => tr(`sa ${metara(u)}`, `from ${metara(u)}`);

/** Na primer: sa 3 m. Šut iz mesta sa linije za slobodna bacanja je slobodno bacanje, pa to i piše. */
export const odakle = (u: number, vrsta: Vrsta): string =>
  saUdaljenosti(u) + (vrsta === 'mesto' && u === SLOBODNA_BACANJA ? tr(LINIJE[u]!) : '');

/** Podaci o snimku koje samo korisnik zna. */
export function OSnimku({ igraci, igrac, vrsta, vidjena, udaljenost, napomena, promeni }: {
  igraci: Igrac[];
  igrac: string;
  vrsta: Vrsta;
  /** Vrsta šuta koja se vidi na snimku, dok je snimak tu. */
  vidjena?: Vrsta | null;
  udaljenost: number | null;
  napomena: string;
  promeni: (p: { igrac?: string; vrsta?: Vrsta; udaljenost?: number | null; napomena?: string }) => void;
}) {
  return (
    <>
      {igraci.length > 1 && (
        <Polje naziv={tr('Igrač', 'Player')}>
          <select value={igrac} onChange={(e) => promeni({ igrac: e.target.value })}>
            {igraci.map((i) => <option key={i.id} value={i.id}>{imeIgraca(i)}</option>)}
          </select>
        </Polje>
      )}
      <IzborVrste vrednost={vrsta} promeni={(v) => promeni({ vrsta: v })} />
      {vidjena && vidjena !== vrsta && (
        <p role="status">
          <strong>
            {tr(
              `Izabrano je „${VRSTE[vrsta].sr}“, a snimak više liči na „${VRSTE[vidjena].sr}“.`,
              `You chose “${VRSTE[vrsta].en}”, but the clip looks more like “${VRSTE[vidjena].en}”.`,
            )}
          </strong>{' '}
          {tr('Proveri da li je vrsta dobra.', 'Check that the type is right.')}
        </p>
      )}
      <IzborUdaljenosti vrednost={udaljenost} promeni={(u) => promeni({ udaljenost: u })} />
      <Polje naziv={tr('Napomena', 'Note')}>
        <textarea rows={2} maxLength={500} value={napomena} onChange={(e) => promeni({ napomena: e.target.value })} />
      </Polje>
    </>
  );
}

export const NIJE_SUT = () => tr('Ovo je označeno da nije šut, pa se ne računa.', 'This is marked as not a shot, so it does not count.');
export const jesteIliNije = (nijeSut: boolean) =>
  nijeSut ? tr('Ipak jeste šut', 'It is a shot after all') : tr('Ovo nije šut', 'This is not a shot');

/** Kuda se odavde ide dalje: na savet za ceo trening i na poređenje dva šuta. */
export function Dalje({ id, snimljeno, redni }: { id: string; snimljeno: number; redni: number }) {
  return (
    <>
      <a className="dugme" href={`#/trening/${dan(snimljeno)}`}>{tr('Savet za ovaj trening', 'Tip for this session')}</a>
      <a className="dugme sporedno" href={`#/uporedi/${id}/${redni}`}>
        {tr(`Uporedi šut ${redni} sa drugim`, `Compare shot ${redni} with another`)}
      </a>
    </>
  );
}

/** Dugme koje pre brisanja još jednom pita. */
export function Potvrda({ tekst, pitanje, potvrdi, radi }: { tekst: string; pitanje: string; potvrdi: string; radi: () => void }) {
  const [pita, setPita] = useState(false);
  if (!pita) return <button type="button" className="sporedno opasno" onClick={() => setPita(true)}>{tekst}</button>;
  return (
    <div className="potvrda" role="group" aria-label={tekst}>
      <p>{pitanje}</p>
      <button type="button" className="sporedno" autoFocus onClick={() => setPita(false)}>{tr('Odustani', 'Cancel')}</button>
      <button type="button" className="opasno" onClick={() => { setPita(false); radi(); }}>{potvrdi}</button>
    </div>
  );
}

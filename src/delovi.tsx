import { type ReactNode, useState } from 'react';
import { broj } from './izvestaj.ts';
import { Ikona } from './Ikona.tsx';
import type { Vrsta } from './obrada/skok.ts';
import { type Igrac, type Ishod, ISHODI, type SacuvanSut, UDALJENOSTI, VRSTE } from './podaci.ts';
import { nazad } from './strana.ts';

export function Zaglavlje({ naslov, ispod }: { naslov: string; ispod?: ReactNode }) {
  return (
    <header className="zaglavlje">
      <button type="button" className="okruglo" onClick={nazad} aria-label="Nazad"><Ikona ime="nazad" /></button>
      <h1>{naslov}</h1>
      {ispod && <p className="tiho">{ispod}</p>}
    </header>
  );
}

export function Izbor<V extends string | number>({ naziv, vrednost, ponuda, promeni }: {
  naziv: string;
  vrednost: V;
  ponuda: [V, ReactNode][];
  promeni: (v: V) => void;
}) {
  return (
    <fieldset className="izbor">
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

/** Svi šutevi sa snimka, i uz svaki kako se završio. */
export function IzborSuta({ sutevi, izabran, promeni }: {
  sutevi: Pick<SacuvanSut, 'nijeSut' | 'ishod'>[];
  izabran: number;
  promeni: (k: number) => void;
}) {
  return (
    <Izbor
      naziv="Šut"
      vrednost={izabran}
      ponuda={sutevi.map(({ nijeSut, ishod }, k) => [
        k,
        <>
          {k + 1}
          <small className={ishod === 'pogodak' && !nijeSut ? 'dobro' : ''}>
            {nijeSut ? 'nije šut' : ishod === null ? '–' : ishod === 'promasaj' ? 'promašaj' : ISHODI[ishod].toLowerCase()}
          </small>
        </>,
      ])}
      promeni={promeni}
    />
  );
}

/** Još jedan dodir na izabrano briše izbor. */
export function IzborIshoda({ redni, ishod, promeni }: { redni: number; ishod: Ishod | null; promeni: (i: Ishod | null) => void }) {
  return (
    <div className="ishodi" role="group" aria-label={`Kako se završio šut ${redni}`}>
      <p className="tiho">Kako se završio šut {redni}? Levo i desno gledaj sa mesta igrača.</p>
      {(Object.keys(ISHODI) as Ishod[]).map((i) => (
        <button key={i} type="button" className="plocica" aria-pressed={i === ishod} onClick={() => promeni(i === ishod ? null : i)}>
          {ISHODI[i]}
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

export function IzborUdaljenosti({ vrednost, promeni }: { vrednost: number | null; promeni: (v: number | null) => void }) {
  const opis: Record<number, string> = { 4.2: ' (slobodna bacanja)', 6.75: ' (trojka)' };
  return (
    <Polje naziv="Udaljenost, od tačke ispod obruča">
      <select value={vrednost ?? ''} onChange={(e) => promeni(e.target.value ? Number(e.target.value) : null)}>
        <option value="">Nije upisano</option>
        {/* Iz kopije može da dođe i broj koji se ovde ne nudi. */}
        {[...new Set([...UDALJENOSTI, ...(vrednost === null ? [] : [vrednost])])].sort((a, b) => a - b).map((u) => (
          <option key={u} value={u}>{metara(u)}{opis[u]}</option>
        ))}
      </select>
    </Polje>
  );
}

export const metara = (u: number) => `${broj(u, u % 1 ? (u * 10) % 1 ? 2 : 1 : 0)} m`;

/** Podaci o snimku koje samo korisnik zna. */
export function OSnimku({ igraci, igrac, vrsta, udaljenost, napomena, promeni }: {
  igraci: Igrac[];
  igrac: string;
  vrsta: Vrsta;
  udaljenost: number | null;
  napomena: string;
  promeni: (p: { igrac?: string; vrsta?: Vrsta; udaljenost?: number | null; napomena?: string }) => void;
}) {
  return (
    <>
      {igraci.length > 1 && (
        <Polje naziv="Igrač">
          <select value={igrac} onChange={(e) => promeni({ igrac: e.target.value })}>
            {igraci.map((i) => <option key={i.id} value={i.id}>{i.ime}</option>)}
          </select>
        </Polje>
      )}
      <Izbor naziv="Vrsta šuta" vrednost={vrsta} ponuda={Object.entries(VRSTE) as [Vrsta, string][]} promeni={(v) => promeni({ vrsta: v })} />
      <p className="tiho">
        Prepoznato je iz snimka. Skok šut je kad lopta napusti šaku dok su stopala u vazduhu, a iz kretanja kad igrač do mesta
        sa koga šutira dođe driblingom, trčanjem ili korakom.
      </p>
      <IzborUdaljenosti vrednost={udaljenost} promeni={(u) => promeni({ udaljenost: u })} />
      <Polje naziv="Napomena">
        <textarea rows={2} maxLength={500} value={napomena} onChange={(e) => promeni({ napomena: e.target.value })} />
      </Polje>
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
      <button type="button" className="sporedno" autoFocus onClick={() => setPita(false)}>Odustani</button>
      <button type="button" className="opasno" onClick={() => { setPita(false); radi(); }}>{potvrdi}</button>
    </div>
  );
}

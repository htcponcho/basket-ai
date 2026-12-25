import { useState } from 'react';
import { Polje, Potvrda, Zaglavlje } from '../delovi.tsx';
import { SNIMAK, uzBroj } from '../izvestaj.ts';
import type { Strana } from '../obrada/tacke.ts';
import { type Igrac, uzrast } from '../podaci.ts';
import type { Skladiste } from '../usePodaci.ts';

function Izmena({ igrac, sacuvaj, odustani }: { igrac: Igrac; sacuvaj: (i: Igrac) => void; odustani: () => void }) {
  const [ime, setIme] = useState(igrac.ime);
  const [rodjen, setRodjen] = useState(igrac.rodjen === null ? '' : String(igrac.rodjen));
  const [ruka, setRuka] = useState<Strana | ''>(igrac.ruka ?? '');
  const ovaGodina = new Date().getFullYear();
  const godina = Number(rodjen);
  const dobraGodina = rodjen === '' || (Number.isInteger(godina) && godina >= ovaGodina - 100 && godina <= ovaGodina - 3);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ime.trim() || !dobraGodina) return;
        sacuvaj({ ...igrac, ime: ime.trim(), rodjen: rodjen === '' ? null : godina, ruka: ruka || null, izmenjeno: Date.now() });
      }}
    >
      <Polje naziv="Ime ili nadimak">
        <input value={ime} maxLength={40} required autoComplete="off" onChange={(e) => setIme(e.target.value)} />
      </Polje>
      <Polje naziv="Godina rođenja">
        <input value={rodjen} inputMode="numeric" maxLength={4} placeholder="nije upisano" onChange={(e) => setRodjen(e.target.value.trim())} />
      </Polje>
      {!dobraGodina && <p className="greska" role="alert">Upiši godinu sa četiri cifre, ili ostavi prazno.</p>}
      <p className="tiho">Od uzrasta zavise saveti. Podaci ostaju samo na ovom telefonu.</p>
      <Polje naziv="Šutira">
        <select value={ruka} onChange={(e) => setRuka(e.target.value as Strana | '')}>
          <option value="">Prepoznaj iz snimka</option>
          <option value="desna">Desnom rukom</option>
          <option value="leva">Levom rukom</option>
        </select>
      </Polje>
      <button type="submit">Sačuvaj</button>
      <button type="button" className="sporedno" onClick={odustani}>Odustani</button>
    </form>
  );
}

export function Igraci({ skladiste }: { skladiste: Skladiste }) {
  const { podaci, aktivan } = skladiste;
  /** Igrač koji se menja. Novi još nije na spisku. */
  const [menja, setMenja] = useState<Igrac | null>(null);
  const { igraci, analize } = podaci!;
  const snimaka = (i: Igrac) => analize.filter((a) => a.igrac === i.id).length;
  const sacuvaj = (i: Igrac) => {
    skladiste.upisi({ igraci: [i] });
    if (!igraci.some((x) => x.id === i.id)) skladiste.izaberiIgraca(i.id);
    setMenja(null);
  };
  const forma = menja && <Izmena key={menja.id} igrac={menja} sacuvaj={sacuvaj} odustani={() => setMenja(null)} />;
  return (
    <>
      <Zaglavlje naslov="Igrači" ispod="Novi snimci se upisuju aktivnom igraču." />
      {igraci.map((i) => {
        const godina = uzrast(i, Date.now());
        const n = snimaka(i);
        return (
          <section key={i.id}>
            <label className="osoba">
              <input type="radio" name="igrac" checked={i.id === aktivan.id} onChange={() => skladiste.izaberiIgraca(i.id)} />
              <span>
                <strong>{i.ime}</strong>
                <span className="tiho">
                  {[godina !== null && uzBroj(godina, ['godina', 'godine', 'godina']), i.ruka && `šutira ${i.ruka === 'desna' ? 'desnom' : 'levom'}`,
                    uzBroj(n, SNIMAK)].filter(Boolean).join(', ')}
                </span>
              </span>
              {i.id === aktivan.id && <span className="znacka">Aktivan</span>}
            </label>
            {menja?.id === i.id ? forma : (
              <button type="button" className="sporedno" onClick={() => setMenja(i)}>Izmeni</button>
            )}
            {menja?.id === i.id && igraci.length > 1 && (
              <Potvrda
                tekst="Obriši igrača"
                pitanje={`Briše se ${i.ime}${n ? ` i ${uzBroj(n, SNIMAK)} iz istorije` : ''}. Ovo može da se vrati samo iz rezervne kopije.`}
                potvrdi="Obriši"
                radi={() => {
                  skladiste.obrisiIgraca(i.id);
                  setMenja(null);
                }}
              />
            )}
          </section>
        );
      })}
      {menja && !igraci.some((i) => i.id === menja.id) ? (
        <section><h2>Novi igrač</h2>{forma}</section>
      ) : (
        <button
          type="button"
          onClick={() => setMenja({ id: crypto.randomUUID(), ime: '', rodjen: null, ruka: null, izmenjeno: 0 })}
        >
          Dodaj igrača
        </button>
      )}
    </>
  );
}

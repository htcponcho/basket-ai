import { useState } from 'react';
import { odakle, Zaglavlje } from '../delovi.tsx';
import { kratakDatum, sati } from '../izvestaj.ts';
import { tr } from '../jezik.ts';
import { Kretnje } from '../Kretnje.tsx';
import type { Kretnja } from '../obrada/kretnja.ts';
import { mereZa } from '../obrada/sazetak.ts';
import { type Analiza, type Ishod, ISHODI, type SacuvanSut, VRSTE, vrstaSuta } from '../podaci.ts';
import type { Skladiste } from '../usePodaci.ts';

interface Kandidat {
  kljuc: string;
  analiza: Analiza;
  redni: number;
  sut: SacuvanSut & { kretnja: Kretnja };
}

const sutevi = (a: Analiza): Kandidat[] =>
  a.sutevi.flatMap((s, k) => (s.nijeSut || !s.kretnja ? [] : [{ kljuc: `${a.id}/${k}`, analiza: a, redni: k + 1, sut: { ...s, kretnja: s.kretnja } }]));

function IzborJednog({ slovo, kandidati, vrednost, promeni }: {
  slovo: 'A' | 'B';
  kandidati: Kandidat[];
  vrednost: string;
  promeni: (kljuc: string) => void;
}) {
  const analize = [...new Set(kandidati.map((k) => k.analiza))];
  const { analiza, sut } = kandidati.find((k) => k.kljuc === vrednost)!;
  const mesto = (a: Analiza) =>
    `${kratakDatum(a.snimljeno)}, ${tr(VRSTE[vrstaSuta(a)]).toLowerCase()}${a.udaljenost === null ? '' : `, ${odakle(a.udaljenost, vrstaSuta(a))}`}`;
  const kraj = (i: Ishod) => tr(ISHODI[i]).toLowerCase();
  return (
    <label className="polje">
      <span><i className={`uzorak uzorak-${slovo}`} /> {tr('Šut', 'Shot')} {slovo}</span>
      <select value={vrednost} onChange={(e) => promeni(e.target.value)}>
        {analize.map((a) => (
          <optgroup key={a.id} label={mesto(a)}>
            {kandidati.filter((k) => k.analiza === a).map((k) => (
              <option key={k.kljuc} value={k.kljuc}>
                {sati(a.snimljeno)}, {tr('šut', 'shot')} {k.redni}{k.sut.ishod && ` (${kraj(k.sut.ishod)})`}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <small className="tiho">{mesto(analiza)}{sut.ishod && `, ${kraj(sut.ishod)}`}</small>
    </label>
  );
}

/** Ovoliko puta više od samog šetanja merenja dva šuta treba da se razlikuju, da bi to bilo sigurno u 99 od 100 slučajeva. */
const SIGURNO = 2.58 * Math.SQRT2;

/** Dva šuta jedan preko drugog i njihovi brojevi uporedo. */
export function Uporedi({ id, redni, skladiste: { podaci } }: { id: string; redni: string | undefined; skladiste: Skladiste }) {
  const polazna = podaci!.analize.find((a) => a.id === id);
  const kandidati = polazna
    ? podaci!.analize
      .filter((a) => a.igrac === polazna.igrac && a.pogled === polazna.pogled && a.ruka === polazna.ruka && a.metoda === polazna.metoda
        && (a.pogled === 'spreda' || a.smer === polazna.smer))
      .sort((a, b) => b.snimljeno - a.snimljeno)
      .flatMap(sutevi)
    : [];
  const [izbor, setIzbor] = useState<[string, string] | null>(() => {
    const ovde = polazna ? sutevi(polazna) : [];
    const a = ovde.find((k) => String(k.redni) === redni) ?? ovde[0];
    if (!a) return null;
    // Najzanimljivije je uporediti pogodak i promašaj, a kad to nije upisano, prvi sledeći šut.
    const ostali = [...ovde, ...kandidati].filter((k) => k.kljuc !== a.kljuc);
    const drugaciji = ostali.find((k) => k.sut.ishod && a.sut.ishod && (k.sut.ishod === 'pogodak') !== (a.sut.ishod === 'pogodak'));
    const b = drugaciji ?? ovde.find((k) => k.redni > a.redni) ?? ostali[0];
    return b ? [a.kljuc, b.kljuc] : null;
  });
  const [a, b] = (izbor ?? []).map((k) => kandidati.find((x) => x.kljuc === k));
  const naslov = tr('Uporedi dva šuta', 'Compare two shots');
  if (!izbor || !a || !b) {
    return (
      <>
        <Zaglavlje naslov={naslov} />
        <p>{tr('Za poređenje trebaju bar dva šuta snimljena sa iste strane.', 'A comparison needs at least two shots filmed from the same side.')}</p>
      </>
    );
  }
  // Kad je bar jedan sa skokom, prikazuje se i skok, a onom drugom tu stoji crtica.
  const vrsta = [a, b].map((k) => vrstaSuta(k.analiza)).find((v) => v !== 'mesto') ?? 'mesto';
  return (
    <>
      <Zaglavlje
        naslov={naslov}
        ispod={tr('Poravnati su na trenutak izbačaja i na mesto stopala.', 'They are lined up at the moment of release and at the feet.')}
      />
      <div className="par">
        <IzborJednog slovo="A" kandidati={kandidati} vrednost={a.kljuc} promeni={(k) => setIzbor([k, b.kljuc])} />
        <IzborJednog slovo="B" kandidati={kandidati} vrednost={b.kljuc} promeni={(k) => setIzbor([a.kljuc, k])} />
      </div>
      <Kretnje sutevi={[a, b].map((k) => ({ kretnja: k.sut.kretnja, ruka: k.analiza.ruka, pogled: k.analiza.pogled }))} />
      <section>
        <table className="poredjenje">
          <thead><tr><th>{tr('Mera', 'Measure')}</th><th><i className="uzorak uzorak-A" /> A</th><th><i className="uzorak uzorak-B" /> B</th></tr></thead>
          <tbody>
            {mereZa(a.analiza.pogled, vrsta).map((m) => {
              const [x, y] = [a, b].map((k) => k.sut.mere[m.id]);
              const razlikuje = x !== undefined && y !== undefined && Math.abs(x - y) > SIGURNO * m.sum;
              return (
                <tr key={m.id} className={razlikuje ? 'razlikuje' : ''}>
                  <th scope="row">{tr(m.naziv)}{razlikuje && <small>{tr('razlikuje se', 'different')}</small>}</th>
                  <td>{x === undefined ? '–' : m.ispis(x)}</td>
                  <td>{y === undefined ? '–' : m.ispis(y)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="tiho">
          {tr(
            '„Razlikuje se“ piše samo kad je razlika veća od one koju bi samo merenje moglo da napravi. Dva šuta ne kažu zašto je jedan pogodak, a drugi promašaj. Za to treba mnogo više šuteva.',
            'It says “different” only when the difference is larger than the measurement alone could make. Two shots do not tell why one is a make and the other a miss. That takes many more shots.',
          )}
        </p>
      </section>
    </>
  );
}

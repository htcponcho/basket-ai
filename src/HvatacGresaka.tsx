import { Component, type ReactNode, useState } from 'react';
import { procitajSve } from './baza.ts';
import { type Dvojezicno, porukaGreske, tr } from './jezik.ts';
import { izvezi } from './kopija.ts';

/** Namerno bez ostalih delova aplikacije, jer se ne zna koji od njih ne radi. */
export function Pad({ greska, adresa }: { greska: Dvojezicno; adresa: string }) {
  const [poruka, setPoruka] = useState<(() => string) | null>(null);
  const izBaze = () => procitajSve().then(izvezi).catch((e: unknown) => () => tr(porukaGreske(e))).then((p) => setPoruka(() => p));
  return (
    <section role="alert">
      <h1>{tr('Ovaj ekran ne može da se prikaže', 'This screen cannot be shown')}</h1>
      <p>
        {tr(
          'Podaci na uređaju nisu obrisani. Probaj ponovo, a za svaki slučaj napravi i rezervnu kopiju.',
          'The data on this device has not been deleted. Try again, and make a backup just in case.',
        )}
      </p>
      {adresa && <a className="dugme" href="#/">{tr('Na početnu', 'Home')}</a>}
      <button type="button" className={adresa && 'sporedno'} onClick={() => location.reload()}>{tr('Učitaj ponovo', 'Reload')}</button>
      {/* Kad ne radi ni strana za kopiju, kopija se pravi pravo iz baze. */}
      {adresa === 'kopija'
        ? <button type="button" className="sporedno" onClick={izBaze}>{tr('Napravi kopiju', 'Make a backup')}</button>
        : <a className="dugme sporedno" href="#/kopija">{tr('Rezervna kopija', 'Backup')}</a>}
      {poruka && <p>{poruka()}</p>}
      <p className="tiho">{tr('Razlog', 'Reason')}: {tr(greska)}</p>
    </section>
  );
}

interface Stanje {
  adresa: string;
  greska: Dvojezicno | null;
}

/**
 * Kad crtanje jednog dela padne, React bi sklonio celu aplikaciju i ostala bi bela strana, svaki put iznova.
 * Ovako se umesto tog dela vidi `Pad`, a sa sledeće adrese se kreće iz početka.
 */
export class HvatacGresaka extends Component<{ adresa: string; children: ReactNode }, Stanje> {
  override state: Stanje = { adresa: this.props.adresa, greska: null };

  static getDerivedStateFromError(e: unknown): Partial<Stanje> {
    return { greska: porukaGreske(e) };
  }

  static getDerivedStateFromProps({ adresa }: { adresa: string }, s: Stanje): Stanje | null {
    return adresa === s.adresa ? null : { adresa, greska: null };
  }

  override render() {
    const { greska, adresa } = this.state;
    return greska ? <Pad greska={greska} adresa={adresa} /> : this.props.children;
  }
}

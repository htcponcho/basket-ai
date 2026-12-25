import { useEffect, useState } from 'react';
import * as baza from './baza.ts';
import type { Analiza, Igrac, Podaci } from './podaci.ts';

/** Igrač koji postoji od prvog otvaranja. Nikad nije menjan, pa kopija uvek ima prednost nad njim. */
const PRVI: Igrac = { id: 'prvi', ime: 'Moj igrač', rodjen: null, ruka: null, izmenjeno: 0 };
const KLJUC = 'igrac';

function dopuni<T extends { id: string }>(stari: T[], novi: T[] = []): T[] {
  const po = new Map(novi.map((x) => [x.id, x]));
  return [...stari.map((x) => po.get(x.id) ?? x), ...novi.filter((x) => !stari.some((y) => y.id === x.id))];
}

/** Svi sačuvani podaci. Promena se odmah vidi na ekranu, a upis u bazu ide za njom. */
export function usePodaci() {
  const [podaci, setPodaci] = useState<Podaci | null>(null);
  const [greska, setGreska] = useState<string | null>(null);
  const [izabran, setIzabran] = useState(() => localStorage.getItem(KLJUC));

  const javiGresku = (e: unknown) =>
    setGreska(`Podaci ne mogu da se sačuvaju na ovom telefonu: ${e instanceof Error ? e.message : String(e)}`);

  useEffect(() => {
    let ziv = true;
    const procitaj = async () => {
      const p = await baza.procitajSve();
      if (p.igraci.length) return p;
      await baza.upisi({ igraci: [PRVI] });
      return { ...p, igraci: [PRVI] };
    };
    procitaj().then(
      (p) => ziv && setPodaci(p),
      (e: unknown) => {
        if (!ziv) return;
        setPodaci({ igraci: [PRVI], analize: [] });
        javiGresku(e);
      },
    );
    return () => {
      ziv = false;
    };
  }, []);

  function promeni(nova: (p: Podaci) => Podaci, upis: () => Promise<unknown>) {
    setPodaci((p) => p && nova(p));
    upis().then(() => setGreska(null), javiGresku);
  }

  function upisi(novo: Partial<Podaci>) {
    // Bez ovoga pregledač sme sam da obriše podatke kad telefonu ponestane mesta.
    if (novo.analize?.length) navigator.storage?.persist?.().catch(() => undefined);
    promeni(
      (p) => ({ igraci: dopuni(p.igraci, novo.igraci), analize: dopuni(p.analize, novo.analize) }),
      () => baza.upisi(novo),
    );
  }

  const igraci = podaci?.igraci ?? [];
  return {
    podaci,
    greska,
    aktivan: igraci.find((i) => i.id === izabran) ?? igraci[0] ?? PRVI,
    izaberiIgraca(id: string) {
      localStorage.setItem(KLJUC, id);
      setIzabran(id);
    },
    upisi,
    sacuvajAnalizu: (a: Analiza) => upisi({ analize: [a] }),
    obrisiAnalizu: (id: string) =>
      promeni((p) => ({ ...p, analize: p.analize.filter((a) => a.id !== id) }), () => baza.obrisi({ analize: [id] })),
    /** Zajedno sa igračem se brišu i sve njegove analize. */
    obrisiIgraca(id: string) {
      const njegove = podaci!.analize.filter((a) => a.igrac === id).map((a) => a.id);
      promeni(
        (p) => ({ igraci: p.igraci.filter((i) => i.id !== id), analize: p.analize.filter((a) => a.igrac !== id) }),
        () => baza.obrisi({ igraci: [id], analize: njegove }),
      );
    },
    obrisiSve: () =>
      promeni(() => ({ igraci: [PRVI], analize: [] }), () => baza.obrisiSve().then(() => baza.upisi({ igraci: [PRVI] }))),
  };
}

export type Skladiste = ReturnType<typeof usePodaci>;

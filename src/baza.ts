/** Podaci u bazi pregledača (IndexedDB), samo na ovom telefonu. */
import { Greska } from './jezik.ts';
import { type Analiza, bezSameGodine, type Igrac, type Podaci } from './podaci.ts';

const IME = 'basket-ai';

let otvorena: Promise<IDBDatabase> | null = null;

function baza(): Promise<IDBDatabase> {
  otvorena ??= new Promise<IDBDatabase>((resi, odbij) => {
    const z = indexedDB.open(IME, 1);
    z.onupgradeneeded = () => {
      z.result.createObjectStore('igraci', { keyPath: 'id' });
      z.result.createObjectStore('analize', { keyPath: 'id' });
    };
    z.onsuccess = () => {
      // Kad druga kartica traži noviju verziju baze, ova ne sme da je drži.
      z.result.onversionchange = () => z.result.close();
      resi(z.result);
    };
    z.onerror = () => odbij(z.error);
  }).catch((e: unknown) => {
    otvorena = null;
    throw e;
  });
  return otvorena;
}

async function promeni(radi: (igraci: IDBObjectStore, analize: IDBObjectStore) => void): Promise<void> {
  const t = (await baza()).transaction(['igraci', 'analize'], 'readwrite');
  // Sve ili ništa: ako jedan upis ne uspe, ne ostaje nijedan.
  const kraj = new Promise<void>((resi, odbij) => {
    t.oncomplete = () => resi();
    t.onabort = () => odbij(t.error ?? new Greska('Upis je prekinut.', 'Saving was interrupted.'));
  });
  radi(t.objectStore('igraci'), t.objectStore('analize'));
  return kraj;
}

export async function procitajSve(): Promise<Podaci> {
  const t = (await baza()).transaction(['igraci', 'analize'], 'readonly');
  const svi = <T>(ime: string) =>
    new Promise<T[]>((resi, odbij) => {
      const z = t.objectStore(ime).getAll() as IDBRequest<T[]>;
      z.onsuccess = () => resi(z.result);
      z.onerror = () => odbij(z.error);
    });
  const [igraci, analize] = await Promise.all([svi<Igrac>('igraci'), svi<Analiza>('analize')]);
  return { igraci: igraci.map(bezSameGodine), analize };
}

export const upisi = (p: Partial<Podaci>) =>
  promeni((igraci, analize) => {
    p.igraci?.forEach((i) => igraci.put(i));
    p.analize?.forEach((a) => analize.put(a));
  });

export const obrisi = (p: { igraci?: string[]; analize?: string[] }) =>
  promeni((igraci, analize) => {
    p.igraci?.forEach((id) => igraci.delete(id));
    p.analize?.forEach((id) => analize.delete(id));
  });

export const obrisiSve = () =>
  promeni((igraci, analize) => {
    igraci.clear();
    analize.clear();
  });

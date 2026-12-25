/** Sekunde od početka 1904, odakle mp4 broji vreme, do početka 1970. */
const OD_1904 = 2_082_844_800;
const MOOV = 0x6d6f6f76;
const MVHD = 0x6d766864;

/** Posle ovoga je sigurno pokvaren zapis. Još mnogo veći broj ne može ni da se ispiše kao datum. */
export const NAJKASNIJE = Date.UTC(2100, 0);

/** Vreme samog fajla, za snimak u kome ne piše kad je nastao. */
export const vremeFajla = ({ lastModified }: Pick<File, 'lastModified'>): number => Math.min(Math.max(lastModified, 0), NAJKASNIJE);

/**
 * Kada je snimak nastao, u milisekundama od 1970, iz zaglavlja mp4 fajla. Null kad tamo ne piše.
 * Vreme samog fajla nije pouzdano, jer se menja kad se snimak kopira ili podeli.
 */
export async function vremeSnimanja(snimak: Blob): Promise<number | null> {
  const procitaj = async (od: number, bajtova: number) => new DataView(await snimak.slice(od, od + bajtova).arrayBuffer());
  for (let mesto = 0; mesto + 16 <= snimak.size; ) {
    const z = await procitaj(mesto, 16);
    const duga = z.getUint32(0) === 1;
    const duzina = duga ? Number(z.getBigUint64(8)) : z.getUint32(0) || snimak.size - mesto;
    if (duzina < 8) return null;
    if (z.getUint32(4) === MOOV) {
      const m = await procitaj(mesto + (duga ? 16 : 8), 24);
      if (m.byteLength < 24 || m.getUint32(4) !== MVHD) return null;
      const sekundi = m.getUint8(8) === 1 ? Number(m.getBigUint64(12)) : m.getUint32(12);
      const vreme = (sekundi - OD_1904) * 1000;
      // Neki programi tu upišu nulu, a neki mesno vreme umesto svetskog, pa sme da bude i do dana unapred.
      return vreme > Date.UTC(2010) && vreme < Date.now() + 86_400_000 ? vreme : null;
    }
    mesto += duzina;
  }
  return null;
}

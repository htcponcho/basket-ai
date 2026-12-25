import { describe, expect, it } from 'vitest';
import { vremeSnimanja } from './vreme.ts';

const u32 = (v: number) => [v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const slova = (s: string) => [...s].map((c) => c.charCodeAt(0));
const kutija = (vrsta: string, sadrzaj: number[]) => [...u32(sadrzaj.length + 8), ...slova(vrsta), ...sadrzaj];
const fajl = (...delovi: number[][]) => new Blob([Uint8Array.from(delovi.flat())]);

const KAD = Date.UTC(2026, 11, 24, 17, 4, 46);
const OD_1904 = KAD / 1000 + 2_082_844_800;

describe('vreme snimanja', () => {
  it('čita se iz zaglavlja i kad je na kraju fajla', async () => {
    const moov = kutija('moov', kutija('mvhd', [0, 0, 0, 0, ...u32(OD_1904), ...Array<number>(20).fill(0)]));
    expect(await vremeSnimanja(fajl(kutija('ftyp', slova('isom')), kutija('mdat', Array<number>(50).fill(7)), moov))).toBe(KAD);
  });

  it('radi i sa dugačkim zapisom vremena', async () => {
    const moov = kutija('moov', kutija('mvhd', [1, 0, 0, 0, ...u32(0), ...u32(OD_1904), ...Array<number>(20).fill(0)]));
    expect(await vremeSnimanja(fajl(kutija('ftyp', []), moov))).toBe(KAD);
  });

  it('null kad ne piše ili fajl nije mp4', async () => {
    const prazno = kutija('moov', kutija('mvhd', Array<number>(30).fill(0)));
    expect(await vremeSnimanja(fajl(prazno))).toBeNull();
    expect(await vremeSnimanja(fajl(slova('ovo nije snimak nego običan tekst')))).toBeNull();
    expect(await vremeSnimanja(new Blob([]))).toBeNull();
  });
});

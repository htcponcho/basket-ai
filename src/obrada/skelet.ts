import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

/** Parovi tačaka tela (MediaPipe numeracija) koje spajamo linijom. Lice i prsti nam ne trebaju. */
const VEZE: [number, number][] = [
  [11, 12], [11, 23], [12, 24], [23, 24],
  [11, 13], [13, 15], [12, 14], [14, 16],
  [23, 25], [25, 27], [27, 31], [24, 26], [26, 28], [28, 32],
];

/** Ispod ovoga model sam kaže da tačku ne vidi dobro, pa se ne crta. */
export const NAJMANJA_VIDLJIVOST = 0.5;

export function nacrtajSkelet(c: CanvasRenderingContext2D, tacke: NormalizedLandmark[]): void {
  const { width: w, height: h } = c.canvas;
  const vidljiva = (i: number) => (tacke[i]?.visibility ?? 0) >= NAJMANJA_VIDLJIVOST;
  c.lineWidth = Math.max(2, h / 250);
  c.strokeStyle = '#00e5a8';
  c.fillStyle = '#ffffff';
  for (const [a, b] of VEZE) {
    if (!vidljiva(a) || !vidljiva(b)) continue;
    c.beginPath();
    c.moveTo(tacke[a]!.x * w, tacke[a]!.y * h);
    c.lineTo(tacke[b]!.x * w, tacke[b]!.y * h);
    c.stroke();
  }
  for (const i of new Set(VEZE.flat())) {
    if (!vidljiva(i)) continue;
    c.beginPath();
    c.arc(tacke[i]!.x * w, tacke[i]!.y * h, c.lineWidth * 1.3, 0, 2 * Math.PI);
    c.fill();
  }
}

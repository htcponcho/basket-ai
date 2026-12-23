// Kopira MediaPipe wasm iz node_modules u public/, da se ne učitava sa Google adrese.
import { copyFileSync, mkdirSync } from 'node:fs';

const izvor = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url);
const cilj = new URL('../public/mediapipe/', import.meta.url);

mkdirSync(cilj, { recursive: true });
for (const fajl of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  copyFileSync(new URL(fajl, izvor), new URL(fajl, cilj));
}
console.log('MediaPipe wasm kopiran u public/mediapipe');

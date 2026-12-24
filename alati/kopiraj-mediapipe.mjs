// Kopira MediaPipe wasm iz node_modules u public/, da se ne učitava sa Google adrese.
// Razvojnom serveru (`razvoj`) treba i verzija za module; u objavljenu aplikaciju ne ide.
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';

const izvor = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url);
const cilj = new URL('../public/mediapipe/', import.meta.url);

const imena = ['vision_wasm_internal'];
if (process.argv.includes('razvoj')) imena.push('vision_wasm_module_internal');

rmSync(cilj, { recursive: true, force: true });
mkdirSync(cilj, { recursive: true });
for (const ime of imena) {
  for (const kraj of ['.js', '.wasm']) copyFileSync(new URL(ime + kraj, izvor), new URL(ime + kraj, cilj));
}
console.log(`MediaPipe wasm kopiran u public/mediapipe: ${imena.join(', ')}`);

// A page that times BLAKE3 in the browser: prism-code's JavaScript against BLAKE3's crate as WebAssembly with SIMD.
// Bundled by tool/hash/bench.mjs into one page with no policy, so WebAssembly may run.
import { kappa as kappaJs } from '../node_modules/prism-code/src/blake3.mjs';
import { openHasher } from '../viewer/hasher.mjs';
import { PIECE, pieceValueBytes } from '../viewer/pieces.mjs';

const out = document.getElementById('out');
const say = (text) => { out.textContent += `${text}\n`; };
const hasher = await openHasher();
say(`engine: ${hasher.engine} (${hasher.why})`);
const bytes = new Uint8Array(64 * PIECE);
for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 31) & 255;
const results = {};
const time = (name, fn) => {
  fn();
  let best = Infinity;
  for (let i = 0; i < 3; i++) { const t = performance.now(); fn(); best = Math.min(best, performance.now() - t); }
  results[name] = Math.round(64 / best * 1000);
  say(`${name.padEnd(24)} ${best.toFixed(0).padStart(5)} ms for 64 MiB  ${results[name]} MB/s`);
};
time('JavaScript, whole', () => kappaJs(bytes));
time('JavaScript, pieces', () => { for (let i = 0; i < 64; i++) pieceValueBytes(bytes.subarray(i * PIECE, (i + 1) * PIECE), i); });
time('WebAssembly, whole', () => hasher.kappa(bytes));
time('WebAssembly, pieces', () => { for (let i = 0; i < 64; i++) hasher.piece(bytes.subarray(i * PIECE, (i + 1) * PIECE), i); });
say(`same label: ${kappaJs(bytes) === hasher.kappa(bytes)}`);
globalThis.__bench = { engine: hasher.engine, results };

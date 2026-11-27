// The hasher the page uses: BLAKE3's own crate as WebAssembly with SIMD where it may run, JavaScript where it may not.
//
// No browser has BLAKE3 built in: Web Crypto offers only the SHA family. The fastest way a page can hash BLAKE3 is
// WebAssembly, and holospace's frame allows it ('wasm-unsafe-eval'). A page whose policy does not allow it, such as one
// `prism-code run` serves, uses the JavaScript functions instead: the answers are the same, only the time differs.
//
// Before the module is used: its bytes must be the ones its pin names (hash-wasm.mjs, LABEL), and its answers must
// equal the JavaScript ones on a known input, whole and per piece. Otherwise JavaScript is used, and `why` says why.
import { kappa as kappaJs } from '../node_modules/prism-code/src/blake3.mjs';
import { BASE64, LABEL } from './hash-wasm.mjs';
import { PIECE, pieceValueBytes } from './pieces.mjs';

const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const fromBase64 = (text) => { const raw = atob(text); const out = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out; };

const javascript = (why) => Object.freeze({ engine: 'js', why, kappa: kappaJs, piece: pieceValueBytes });

/** The hasher: `{ engine, why, kappa(bytes) → label, piece(bytes, index) → 32 bytes }`. Never rejects. */
export async function openHasher() {
  let module;
  try {
    const bytes = fromBase64(BASE64);
    if (kappaJs(bytes) !== LABEL) return javascript('the module is not the bytes its pin names');
    module = (await WebAssembly.instantiate(bytes, {})).instance.exports;
  } catch (error) {
    return javascript(`WebAssembly is not available here: ${String(error?.message ?? error).slice(0, 80)}`);
  }
  const window = () => new Uint8Array(module.memory.buffer, module.window(), PIECE);
  const answer = () => new Uint8Array(module.memory.buffer, module.answer(), 32).slice();
  const piece = (bytes, index) => {
    window().set(bytes);
    module.piece(bytes.length, BigInt(index));
    return answer();
  };
  const kappa = (bytes) => {
    module.whole_reset();
    for (let at = 0; at < bytes.length; at += PIECE) {
      const part = bytes.subarray(at, Math.min(at + PIECE, bytes.length));
      window().set(part);
      module.whole_update(part.length);
    }
    if (bytes.length === 0) module.whole_update(0);
    module.whole_finish();
    return `blake3:${hex(answer())}`;
  };
  // The known answer: a whole hash across three windows, and a full and a partial piece at a position past the first.
  const probe = new Uint8Array(2 * PIECE + 4099);
  for (let i = 0; i < probe.length; i++) probe[i] = (i * 151 + 7) & 255;
  const full = probe.subarray(PIECE, 2 * PIECE);
  const tail = probe.subarray(2 * PIECE);
  if (kappa(probe) !== kappaJs(probe) || !same(piece(full, 1), pieceValueBytes(full, 1)) || !same(piece(tail, 2), pieceValueBytes(tail, 2))) return javascript('the module did not give the known answer');
  return Object.freeze({ engine: 'wasm', why: 'BLAKE3 crate 1.8.8, wasm32 SIMD', kappa, piece });
}

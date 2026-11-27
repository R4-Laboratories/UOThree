// BLAKE3 piece tables: check a large object 1 MiB at a time, against its ordinary label, as it arrives.
//
// BLAKE3 is a tree. Every 1 MiB piece (1,024 chunks of 1 KiB, starting on a 1 MiB boundary) is one subtree, and its
// chaining value depends only on its own bytes and its position. A piece table is those values, 32 bytes each. The
// root BLAKE3 builds from them is the root of the whole object, so a table is checked against the object's plain
// label, with no other trust; then each piece is checked against its entry the moment it is whole. This is the
// construction of Hologram's piece table (hologram-space/src/piece.rs: PIECE_LEN = 1 << 20, verify_root,
// verify_piece), written here for a browser page. Written from the BLAKE3 specification; test/pieces.test.mjs holds it
// to prism-code's BLAKE3 on every size class.

export const PIECE = 1 << 20;
const CHUNK = 1024;
const CHUNKS_PER_PIECE = PIECE / CHUNK;
const CHUNK_START = 1;
const CHUNK_END = 2;
const PARENT = 4;
const ROOT = 8;
const IV = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
const PERMUTATION = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];
// Which message word each round reads, all seven rounds written out.
const SCHEDULE = (() => {
  const rows = [[...Array(16).keys()]];
  for (let r = 1; r < 7; r++) rows.push(PERMUTATION.map((from) => rows[r - 1][from]));
  return Uint8Array.from(rows.flat());
})();

/**
 * The compression function: the first eight words of its output, written to `out`. The sixteen state words are
 * locals, not an array: an engine keeps them in registers, which is most of the speed.
 */
function compress(cv, m, counter, blockLen, flags, out) {
  let a0 = cv[0] | 0, a1 = cv[1] | 0, a2 = cv[2] | 0, a3 = cv[3] | 0;
  let b0 = cv[4] | 0, b1 = cv[5] | 0, b2 = cv[6] | 0, b3 = cv[7] | 0;
  let c0 = IV[0] | 0, c1 = IV[1] | 0, c2 = IV[2] | 0, c3 = IV[3] | 0;
  let d0 = counter | 0, d1 = Math.floor(counter / 4294967296) | 0, d2 = blockLen | 0, d3 = flags | 0;
  for (let r = 0; r < 112; r += 16) {
    // Columns: (a0 b0 c0 d0) (a1 b1 c1 d1) (a2 b2 c2 d2) (a3 b3 c3 d3).
    a0 = (a0 + b0 + m[SCHEDULE[r]]) | 0; d0 ^= a0; d0 = (d0 >>> 16) | (d0 << 16); c0 = (c0 + d0) | 0; b0 ^= c0; b0 = (b0 >>> 12) | (b0 << 20);
    a0 = (a0 + b0 + m[SCHEDULE[r + 1]]) | 0; d0 ^= a0; d0 = (d0 >>> 8) | (d0 << 24); c0 = (c0 + d0) | 0; b0 ^= c0; b0 = (b0 >>> 7) | (b0 << 25);
    a1 = (a1 + b1 + m[SCHEDULE[r + 2]]) | 0; d1 ^= a1; d1 = (d1 >>> 16) | (d1 << 16); c1 = (c1 + d1) | 0; b1 ^= c1; b1 = (b1 >>> 12) | (b1 << 20);
    a1 = (a1 + b1 + m[SCHEDULE[r + 3]]) | 0; d1 ^= a1; d1 = (d1 >>> 8) | (d1 << 24); c1 = (c1 + d1) | 0; b1 ^= c1; b1 = (b1 >>> 7) | (b1 << 25);
    a2 = (a2 + b2 + m[SCHEDULE[r + 4]]) | 0; d2 ^= a2; d2 = (d2 >>> 16) | (d2 << 16); c2 = (c2 + d2) | 0; b2 ^= c2; b2 = (b2 >>> 12) | (b2 << 20);
    a2 = (a2 + b2 + m[SCHEDULE[r + 5]]) | 0; d2 ^= a2; d2 = (d2 >>> 8) | (d2 << 24); c2 = (c2 + d2) | 0; b2 ^= c2; b2 = (b2 >>> 7) | (b2 << 25);
    a3 = (a3 + b3 + m[SCHEDULE[r + 6]]) | 0; d3 ^= a3; d3 = (d3 >>> 16) | (d3 << 16); c3 = (c3 + d3) | 0; b3 ^= c3; b3 = (b3 >>> 12) | (b3 << 20);
    a3 = (a3 + b3 + m[SCHEDULE[r + 7]]) | 0; d3 ^= a3; d3 = (d3 >>> 8) | (d3 << 24); c3 = (c3 + d3) | 0; b3 ^= c3; b3 = (b3 >>> 7) | (b3 << 25);
    // Diagonals: (a0 b1 c2 d3) (a1 b2 c3 d0) (a2 b3 c0 d1) (a3 b0 c1 d2).
    a0 = (a0 + b1 + m[SCHEDULE[r + 8]]) | 0; d3 ^= a0; d3 = (d3 >>> 16) | (d3 << 16); c2 = (c2 + d3) | 0; b1 ^= c2; b1 = (b1 >>> 12) | (b1 << 20);
    a0 = (a0 + b1 + m[SCHEDULE[r + 9]]) | 0; d3 ^= a0; d3 = (d3 >>> 8) | (d3 << 24); c2 = (c2 + d3) | 0; b1 ^= c2; b1 = (b1 >>> 7) | (b1 << 25);
    a1 = (a1 + b2 + m[SCHEDULE[r + 10]]) | 0; d0 ^= a1; d0 = (d0 >>> 16) | (d0 << 16); c3 = (c3 + d0) | 0; b2 ^= c3; b2 = (b2 >>> 12) | (b2 << 20);
    a1 = (a1 + b2 + m[SCHEDULE[r + 11]]) | 0; d0 ^= a1; d0 = (d0 >>> 8) | (d0 << 24); c3 = (c3 + d0) | 0; b2 ^= c3; b2 = (b2 >>> 7) | (b2 << 25);
    a2 = (a2 + b3 + m[SCHEDULE[r + 12]]) | 0; d1 ^= a2; d1 = (d1 >>> 16) | (d1 << 16); c0 = (c0 + d1) | 0; b3 ^= c0; b3 = (b3 >>> 12) | (b3 << 20);
    a2 = (a2 + b3 + m[SCHEDULE[r + 13]]) | 0; d1 ^= a2; d1 = (d1 >>> 8) | (d1 << 24); c0 = (c0 + d1) | 0; b3 ^= c0; b3 = (b3 >>> 7) | (b3 << 25);
    a3 = (a3 + b0 + m[SCHEDULE[r + 14]]) | 0; d2 ^= a3; d2 = (d2 >>> 16) | (d2 << 16); c1 = (c1 + d2) | 0; b0 ^= c1; b0 = (b0 >>> 12) | (b0 << 20);
    a3 = (a3 + b0 + m[SCHEDULE[r + 15]]) | 0; d2 ^= a3; d2 = (d2 >>> 8) | (d2 << 24); c1 = (c1 + d2) | 0; b0 ^= c1; b0 = (b0 >>> 7) | (b0 << 25);
  }
  out[0] = a0 ^ c0; out[1] = a1 ^ c1; out[2] = a2 ^ c2; out[3] = a3 ^ c3;
  out[4] = b0 ^ d0; out[5] = b1 ^ d1; out[6] = b2 ^ d2; out[7] = b3 ^ d3;
  return out;
}

const block = new Uint32Array(16);
const padded = new Uint8Array(64);
/** The chaining value of one chunk (at most 1 KiB), number `counter` in the object, into `cv`. Never the root. */
function chunkValue(bytes, start, end, counter, cv) {
  cv.set(IV);
  const blocks = Math.max(1, Math.ceil((end - start) / 64));
  for (let b = 0; b < blocks; b++) {
    const from = start + b * 64;
    const length = Math.min(64, end - from);
    let source = bytes;
    let at = from;
    if (length < 64) { padded.fill(0); padded.set(bytes.subarray(from, from + length)); source = padded; at = 0; }
    for (let i = 0, o = at; i < 16; i++, o += 4) block[i] = source[o] | (source[o + 1] << 8) | (source[o + 2] << 16) | (source[o + 3] << 24);
    const flags = (b === 0 ? CHUNK_START : 0) | (b === blocks - 1 ? CHUNK_END : 0);
    compress(cv, block, counter, length, flags, cv);
  }
  return cv;
}

const pair = new Uint32Array(16);
/** A parent of two chaining values; with `root`, the root's first 32 bytes as eight words. */
function parent(left, right, root) {
  pair.set(left, 0);
  pair.set(right, 8);
  return compress(IV, pair, 0, 64, PARENT | (root ? ROOT : 0), new Uint32Array(8));
}

/** BLAKE3's tree over a row of subtree values: the left side takes the largest power of two less than the count. */
function tree(values, from, count, root) {
  if (count === 1) return values[from];
  let left = 1;
  while (left * 2 < count) left *= 2;
  return parent(tree(values, from, left, false), tree(values, from + left, count - left, false), root);
}

/** The chaining value of piece number `index`, from its bytes (1 MiB, or less for the last piece). */
export function pieceValue(bytes, index) {
  const chunks = [];
  for (let c = 0, at = 0; at < bytes.length || c === 0; c++, at += CHUNK) chunks.push(chunkValue(bytes, at, Math.min(at + CHUNK, bytes.length), index * CHUNKS_PER_PIECE + c, new Uint32Array(8)));
  return tree(chunks, 0, chunks.length, false);
}

const toBytes = (words) => { const out = new Uint8Array(32); for (let i = 0; i < 8; i++) { out[i * 4] = words[i]; out[i * 4 + 1] = words[i] >>> 8; out[i * 4 + 2] = words[i] >>> 16; out[i * 4 + 3] = words[i] >>> 24; } return out; };
const toWords = (bytes, at) => { const w = new Uint32Array(8); for (let i = 0; i < 8; i++) w[i] = bytes[at + i * 4] | (bytes[at + i * 4 + 1] << 8) | (bytes[at + i * 4 + 2] << 16) | (bytes[at + i * 4 + 3] << 24); return w; };
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** How many pieces an object of `size` bytes has. An object of one piece needs no table: its label checks it whole. */
export const piecesOf = (size) => Math.max(1, Math.ceil(size / PIECE));

/** The piece table of an object of more than one piece: 32 bytes per piece. */
export function tableOf(bytes, piece = (part, index) => toBytes(pieceValue(part, index))) {
  const count = piecesOf(bytes.length);
  if (count < 2) throw new Error('an object of one piece has no table: check it whole');
  const table = new Uint8Array(32 * count);
  for (let i = 0; i < count; i++) table.set(piece(bytes.subarray(i * PIECE, Math.min((i + 1) * PIECE, bytes.length)), i), i * 32);
  return table;
}

/** The label a table's root gives: equal to the object's plain BLAKE3 label exactly when the table is the object's. */
export function labelOfTable(table) {
  if (table.length % 32 !== 0 || table.length < 64) throw new Error('a table is two or more 32-byte values');
  const values = Array.from({ length: table.length / 32 }, (_, i) => toWords(table, i * 32));
  return `blake3:${hex(toBytes(tree(values, 0, values.length, true)))}`;
}

/** A piece's chaining value as 32 bytes: the form a table holds, and the form the WebAssembly hasher answers. */
export const pieceValueBytes = (bytes, index) => toBytes(pieceValue(bytes, index));

/**
 * Whether `bytes` are piece `index` of the object whose checked table is `table`. `piece` computes a piece's value;
 * by default this module's, or the WebAssembly hasher's (hasher.mjs), which gives the same bytes faster.
 */
export function pieceMatches(table, index, bytes, piece = pieceValueBytes) {
  const got = piece(bytes, index);
  for (let i = 0; i < 32; i++) if (table[index * 32 + i] !== got[i]) return false;
  return true;
}

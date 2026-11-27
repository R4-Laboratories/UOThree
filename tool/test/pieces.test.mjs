// Piece tables, held to prism-code's own BLAKE3: a table's root is the object's plain label, on every size class.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kappa } from 'prism-code';
import { PIECE, labelOfTable, pieceMatches, piecesOf, tableOf } from '../viewer/pieces.mjs';

let seed = 0x1234567;
const bytesOf = (n) => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; b[i] = seed; } return b; };

const SIZES = [PIECE + 1, PIECE + 1023, PIECE + 1024, PIECE + 1025, 2 * PIECE, 2 * PIECE + 64, 3 * PIECE - 1, 3 * PIECE, 4 * PIECE + 7, 5 * PIECE + 3 * 1024 + 63, 8 * PIECE, 9 * PIECE + 1];

test('a table\'s root is the object\'s plain BLAKE3 label, for every size from just over one piece to nine', () => {
  for (const size of SIZES) {
    const bytes = bytesOf(size);
    assert.equal(labelOfTable(tableOf(bytes)), kappa(bytes), `${size} bytes`);
  }
});

test('each piece matches its entry, and a piece with one byte changed, or in the wrong place, does not', () => {
  const bytes = bytesOf(3 * PIECE + 4097);
  const table = tableOf(bytes);
  for (let i = 0; i < piecesOf(bytes.length); i++) assert.ok(pieceMatches(table, i, bytes.subarray(i * PIECE, Math.min((i + 1) * PIECE, bytes.length))), `piece ${i}`);
  const changed = bytes.slice(PIECE, 2 * PIECE);
  changed[777] ^= 1;
  assert.ok(!pieceMatches(table, 1, changed));
  assert.ok(!pieceMatches(table, 2, bytes.subarray(PIECE, 2 * PIECE)), 'the same bytes in another place are another piece');
});

test('a table changed in one byte gives another label, so it is refused before any piece is read', () => {
  const bytes = bytesOf(2 * PIECE + 5);
  const table = tableOf(bytes);
  table[40] ^= 1;
  assert.notEqual(labelOfTable(table), kappa(bytes));
});

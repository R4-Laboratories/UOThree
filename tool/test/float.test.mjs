// The whole-number float arithmetic in float/float.js, held to the machine's own doubles.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../float/float.js';

const view = new DataView(new ArrayBuffer(8));
const bits = (n) => { view.setFloat64(0, n); return view.getBigUint64(0); };
const num = (b) => { view.setBigUint64(0, b); return view.getFloat64(0); };

let seed = 0x9e3779b9;
const next = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
const SPECIAL = [0, -0, 1, -1, 2, 0.5, 0.1, 0.2, 0.3, 1 / 3, Math.PI, 1e308, -1e308, Number.MAX_VALUE, -Number.MAX_VALUE, Number.MIN_VALUE, -Number.MIN_VALUE, 2.2250738585072014e-308, 2.225073858507201e-308, 4.4501477170144023e-308, Infinity, -Infinity, NaN, 9007199254740992, 9007199254740993, 1e-320, 1.5, 2.5, 3.5, 4503599627370496.5, 1e21, 1e-7];
const sample = () => {
  const pick = next() % 8;
  if (pick === 0) return SPECIAL[next() % SPECIAL.length];
  if (pick === 1) return (next() % 2001) - 1000;
  if (pick === 2) return ((next() % 200001) - 100000) / 1000;
  if (pick === 3) return num((BigInt(next() % 4) << 52n) | (BigInt(next()) << 20n) | BigInt(next() % (1 << 20)));
  if (pick === 4) return num((BigInt(2044 + (next() % 3)) << 52n) | (BigInt(next()) << 20n) | BigInt(next() % (1 << 20)) | (BigInt(next() % 2) << 63n));
  return num((BigInt(next()) << 32n) | BigInt(next()));
};
const same = (got, want, label) => { if (!Object.is(num(got), want)) assert.fail(`${label}: got ${num(got)}, the machine says ${want}`); };

const BINARY = { bitsAdd: (a, b) => a + b, bitsSub: (a, b) => a - b, bitsMul: (a, b) => a * b, bitsDiv: (a, b) => a / b, bitsMin: Math.min, bitsMax: Math.max };
const UNARY = { bitsSqrt: Math.sqrt, bitsNeg: (a) => -a, bitsAbs: Math.abs, bitsFloor: Math.floor };
const COMPARE = { bitsLt: (a, b) => a < b, bitsLe: (a, b) => a <= b, bitsEq: (a, b) => a === b };
const ROUNDS = 40000;

for (const [name, native] of Object.entries(BINARY)) {
  test(`${name} gives the machine's double on ${ROUNDS} pairs, every special value against every other included`, () => {
    for (const a of SPECIAL) for (const b of SPECIAL) same(F[name](bits(a), bits(b)), native(a, b), `${name}(${a}, ${b})`);
    for (let i = 0; i < ROUNDS; i++) { const a = sample(); const b = sample(); same(F[name](bits(a), bits(b)), native(a, b), `${name}(${a}, ${b})`); }
  });
}
for (const [name, native] of Object.entries(UNARY)) {
  test(`${name} gives the machine's double on ${ROUNDS} values`, () => {
    for (const a of SPECIAL) same(F[name](bits(a)), native(a), `${name}(${a})`);
    for (let i = 0; i < ROUNDS; i++) { const a = sample(); same(F[name](bits(a)), native(a), `${name}(${a})`); }
  });
}
for (const [name, native] of Object.entries(COMPARE)) {
  test(`${name} answers as the machine does on ${ROUNDS} pairs`, () => {
    for (const a of SPECIAL) for (const b of SPECIAL) assert.equal(F[name](bits(a), bits(b)), native(a, b), `${name}(${a}, ${b})`);
    for (let i = 0; i < ROUNDS; i++) { const a = sample(); const b = next() % 4 === 0 ? a : sample(); assert.equal(F[name](bits(a), bits(b)), native(a, b), `${name}(${a}, ${b})`); }
  });
}

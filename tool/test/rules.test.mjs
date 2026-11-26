// The laws of rule translation, held to a real rules file with whole-number and floating-point rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Refusal } from '../src/canon.mjs';
import { REASONS, emitFloat, emitRules, frontier, generateJs, liftSource, needsFloat, parseRules } from '../src/rules.mjs';

const source = readFileSync(new URL('../fixtures/game-rules.js', import.meta.url), 'utf8');
const lifted = liftSource(source, 'game-rules.js');
const lex = emitRules(lifted);
const js = generateJs(lifted);
const plain = (rules) => JSON.stringify({ functions: rules.functions, asserts: rules.asserts }, (_, v) => (typeof v === 'bigint' ? `${v}n` : v));
const WHOLE = ['pointsFor', 'addScore', 'livesAfterHit', 'isGameOver', 'levelFor', 'cellIndex', 'nextWave', 'averageScore', 'waveBonus'];
const FLOAT = ['moveSpeed', 'distance', 'stepToward', 'clampToArena', 'inRange', 'cellOf', 'lerp'];

test('what lifts, and what is carried with its reason', () => {
  assert.deepEqual(lifted.functions.map((f) => f.name), [...WHOLE, ...FLOAT]);
  assert.equal(lifted.asserts.length, 16);
  const reasons = Object.fromEntries(lifted.carried.map((c) => [c.key.split('#')[1].replace(/@\d+/, ''), c.reason]));
  assert.deepEqual(reasons, {
    ImportDeclaration: 'top-level', MAX_SCORE: 'top-level', heading: 'transcendental', mix: 'untyped', damage: 'signed', countdown: 'mutation',
    factorial: 'recursion', bossScore: 'calls-carried', placeEnemy: 'effect', spin: 'top-level', Arena: 'top-level', assert: 'calls-carried',
  });
  for (const c of lifted.carried) assert.ok(REASONS.includes(c.reason), c.reason);
});

test('types are found from use: a bigint is a Nat, a number an F64, a boolean a Bool', () => {
  const sig = (name) => { const f = lifted.functions.find((x) => x.name === name); return `${f.params.map((p) => p.type).join(',')}->${f.result}`; };
  assert.equal(sig('livesAfterHit'), 'Nat,Bool->Nat');
  assert.equal(sig('isGameOver'), 'Nat,Nat->Bool');
  assert.equal(sig('moveSpeed'), 'F64->F64');
  assert.equal(sig('inRange'), 'F64,F64,F64,F64,F64->Bool');
  assert.equal(sig('waveBonus'), 'Nat->Nat');
  assert.equal(lifted.functions.find((f) => f.name === 'waveBonus').recursive, 'fuel');
  assert.ok(needsFloat(lifted));
});

test('LexLean side: the module reads back to the same rules and writes back to the same module', () => {
  const read = parseRules(lex);
  assert.equal(plain(read), plain(lifted));
  assert.equal(emitRules(read), lex);
  assert.match(lex, /\\importmodule\{Float\}/);
});

test('JavaScript side: the generated module lifts back to the same rules, and generating again changes nothing', () => {
  const again = liftSource(js, 'rules.mjs');
  assert.deepEqual(again.carried, []);
  assert.equal(plain(again), plain(lifted));
  assert.equal(emitRules(again), lex);
  assert.equal(generateJs(again), js);
  assert.equal(generateJs(parseRules(lex)), js);
});

test('number literals keep their exact bits: negative zero, infinities, NaN, and the smallest double', () => {
  const text = 'export function f(x) {\n  return x === -0 ? -Infinity : x === Infinity ? NaN : x === 5e-324 ? -2.5 : 1e21;\n}\n';
  const rules = liftSource(text);
  const back = generateJs(parseRules(emitRules(rules)));
  for (const literal of ['-0', '-Infinity', 'Infinity', 'NaN', '5e-324', '-2.5', '1e+21']) assert.ok(back.includes(literal), literal);
  assert.equal(plain(liftSource(back)), plain(rules));
});

test('a rules module that is not the canonical text is refused', () => {
  assert.throws(() => parseRules(lex.replace('(score + ', '(score  + ')), (e) => e instanceof Refusal && e.code === 'lex.noncanonical');
  assert.throws(() => parseRules(lex.replace('proof: decide{}', 'proof: simplify{}')), (e) => e instanceof Refusal && e.code === 'lex.noncanonical');
});

test('cross-check: the original functions and the ones generated from the model agree on 32,000 inputs', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'uothree-'));
  writeFileSync(join(dir, 'original.mjs'), source.replace("import * as THREE from 'three';", 'const THREE = { Group: class {} };').replace('console.assert(heading(0, 1) === 0);', ''));
  writeFileSync(join(dir, 'generated.mjs'), js);
  const original = await import(pathToFileURL(join(dir, 'original.mjs')).href);
  const generated = await import(pathToFileURL(join(dir, 'generated.mjs')).href);
  let seed = 0x2545f491;
  const next = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
  const value = (type, name) => {
    if (type === 'Bool') return next() % 2 === 0;
    if (type === 'F64') return [0, -0, 1, -1, 0.1, 2.5, 1e308, -1e308, 5e-324, Infinity, -Infinity, NaN, (next() - 2 ** 31) / 1000, next() / 7][next() % 14];
    return name === 'fuel' ? BigInt(next() % 200) : [0n, 1n, 2n, 4n, 5n, 63n, 64n, 999n, 1000n, 999999n, BigInt(next()), BigInt(next()) * BigInt(next())][next() % 12];
  };
  let calls = 0;
  for (const fn of lifted.functions) {
    for (let i = 0; i < 2000; i++) {
      const args = fn.params.map((p) => value(p.type, p.name));
      assert.ok(Object.is(generated[fn.name](...args), original[fn.name](...args)), `${fn.name}(${args.join(', ')})`);
      calls += 1;
    }
  }
  assert.equal(calls, 32000);
});

test('the float model lifts whole from float/float.js, with a typed face over it', () => {
  const { lifted: model, text } = emitFloat(readFileSync(new URL('../float/float.js', import.meta.url), 'utf8'));
  assert.equal(model.functions.length, 32);
  assert.equal(model.asserts.length, 9);
  assert.equal(model.functions.filter((f) => f.recursive).map((f) => f.name).join(), 'power,lengthStep,rootStep');
  for (const name of ['fadd', 'fsub', 'fmul', 'fdiv', 'fmin', 'fmax', 'fneg', 'fabs', 'fsqrt', 'ffloor', 'flt', 'fle', 'feq']) assert.ok(text.includes(`name: ${name},`), name);
});

test('the frontier register counts what lifted and lists each carried thing once', () => {
  const text = frontier('game-rules.js', lifted);
  assert.match(text, /functions = 23\nlifted = 16\ncarried = 7\nassertions = 16\n/);
  assert.equal(text.match(/\[\[lifted\]\]/g).length, 16);
  assert.equal(text.match(/\[\[carried\]\]/g).length, lifted.carried.length);
});

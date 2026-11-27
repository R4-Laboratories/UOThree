#!/usr/bin/env node
// Build the WebAssembly hasher and write it into tool/viewer/hash-wasm.mjs, as base64 under its BLAKE3 label.
//
//   node tool/hash/build.mjs
//
// The page holds the module to that label before it compiles it, so the bytes it runs are the bytes built here.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { kappa } from 'prism-code';

const here = (name) => fileURLToPath(new URL(name, import.meta.url));
const rustc = execFileSync('rustc', ['--version'], { encoding: 'utf8' }).trim();
execFileSync('cargo', ['build', '--release', '--locked', '--target', 'wasm32-unknown-unknown'], { cwd: here('.'), stdio: 'inherit', env: { ...process.env, RUSTFLAGS: '-C target-feature=+simd128' } });
const bytes = readFileSync(here('target/wasm32-unknown-unknown/release/uothree_hash.wasm'));
writeFileSync(here('../viewer/hash-wasm.mjs'), [
  '// Written by tool/hash/build.mjs from tool/hash/src/lib.rs; do not edit. The WebAssembly hasher, as base64.',
  `// Built with ${rustc}, RUSTFLAGS="-C target-feature=+simd128", cargo build --release --locked --target wasm32-unknown-unknown.`,
  `export const LABEL = ${JSON.stringify(kappa(bytes))};`,
  `export const SIZE = ${bytes.length};`,
  `export const BASE64 = ${JSON.stringify(bytes.toString('base64'))};`,
  '',
].join('\n'));
console.log(`wrote tool/viewer/hash-wasm.mjs: ${bytes.length} bytes, ${kappa(bytes)}`);

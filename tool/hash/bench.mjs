#!/usr/bin/env node
// Serve a page that times BLAKE3 in this browser: JavaScript against WebAssembly with SIMD.
//
//   node tool/hash/bench.mjs [port]      then open http://127.0.0.1:<port>/
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const port = Number(process.argv[2] ?? 4570);
const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('bench.src.js', import.meta.url))], bundle: true, format: 'esm', minify: true, write: false });
const page = `<!doctype html><meta charset="utf-8"><title>BLAKE3 in this browser</title><pre id="out" style="font:13px monospace"></pre><script type="module">${outputFiles[0].text}</script>`;
createServer((request, response) => { response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); response.end(page); })
  .listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));

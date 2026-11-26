# UOThree

Canonical translation between Three.js and LexLean, in both directions.

A Three.js scene, and the rules a Three.js app keeps beside it, become a
LexLean model that Lean's kernel proves. The model becomes Three.js again,
exactly. What cannot be translated is listed with its reason, never guessed.

It is to Three.js what [UORust](https://github.com/UOR-Foundation/UORust) is
to Rust. The project is itself a Prism app, started with
`npx prism-code@latest init`.

> **Important limit:** UOThree does not prove a Three.js app correct. It
> proves the model it writes, and tests that the model matches the source.
> The translator is JavaScript and is tested, not proved. Rendering is not
> modelled.

## Try it

```sh
cd tool && npm install && cd ..

# a scene: Three.js -> LexLean -> Three.js
node tool/cli.mjs project tool/fixtures/demo.mjs --into .
node tool/cli.mjs generate . --out scene.json

# rules: JavaScript -> LexLean -> JavaScript
node tool/cli.mjs project-rules tool/fixtures/game-rules.js --into .
node tool/cli.mjs generate-rules . --out rules.mjs

# prove it
npx prism-code lock && npx prism-code build && npx prism-code verify
```

## What is translated

| Part | Three.js side | LexLean side | Guarantee |
| --- | --- | --- | --- |
| Scene | Everything `scene.toJSON()` writes | A table of nodes and a table of entries addressed by content | Exact round trip, tested; well-formedness proved |
| Vertex buffers | Arrays of more than 32 numbers | A BLAKE3 label and a count; bytes in a file named by the label | Bytes that are not the label's are refused |
| Whole-number rules | Functions over `bigint` | Definitions over `Nat` | Each `console.assert` proved as a theorem |
| Number rules | Functions over `number` | Definitions over an exact IEEE 754 model | The same; the model agrees with the machine on 520,000 tested cases |
| Everything else | Shaders, objects, loops, callbacks, trigonometry | Nothing | Listed in `frontier.toml` with a reason |

## Where things are

- [tool/README.md](tool/README.md): the commands, the laws and how each is
  held, the refusals, the limits.
- [docs/UOTHREE-SPEC.md](docs/UOTHREE-SPEC.md): the design, and what of it
  is built.
- `tool/src/`: the translator. `tool/float/float.js`: the float model.
- `app/src/`: the LexLean modules the fixtures project to.
- `model/ids.toml`, `features/suites/`: the registered claims and scenarios.
- `frontier.toml`: what lifted from the rules fixture, and what is carried.

## Checks

```sh
cd tool && npm test          # 36 tests
npx prism-code verify        # 29 theorems, Lean's kernel
```

## License

MIT OR Apache-2.0.

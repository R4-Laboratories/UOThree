# UOThree specification, draft 1

Status: draft for review, 2026-11-26. Nothing in it is built. Each claim is
marked measured, read (from source), or assumed.

## 0. What is built (2026-11-26)

The scene translation of sections 5 and 12 exists in `uothree/tool`, with
three differences from the text below:

- The transform is the 16-entry matrix `toJSON` writes, not position,
  rotation and scale. The matrix round-trips bit for bit.
- Geometries, materials and every other field are held in one generic table
  of entries, not in a record per type. So every type `toJSON` writes is
  carried, with no route written per type.
- Infinity is admitted, because Three.js writes it. Only NaN is refused.

Not built: routes for behaviour (section 8), the frontier register
(section 7), the asset lock (section 10), the corpus run (section 13).

## 1. Requirement

Every official Three.js example builds into a holo with one command and runs
in holospace. Each holo states what was lifted to its LexLean model and
proved, what is carried unproved under a label, and why each carried part did
not lift. The lifted share of an app may only grow.

Not required, and not claimed: that any example is written wholly in LexLean,
or that rendering is proved correct.

## 2. Terms

- Lifted: expressed in the LexLean model.
- Proved: a theorem Lean's kernel checked.
- Carried: page code in the holo, pinned by BLAKE3 label, outside every proof.
- Frontier: the register of lifted and carried parts.
- Canonical form: the one byte sequence a scene has.

## 3. The three parts of an app

| Part | Where it lives | Guarantee |
| --- | --- | --- |
| Scene: objects, transforms, hierarchy, cameras, lights, standard materials, asset references | Model records | Exact round trip; structural theorems proved |
| Rules: pure numeric and logical functions | Model definitions | What their theorems state; translator trusted and cross-tested |
| Carried: shaders, callbacks, loaders, DOM and device code | Holo view | Bytes pinned; nothing proved |

Three levels follow. Level 0: all carried. Level 1: scene lifted. Level 2:
some rules lifted. Every app is at level 0 the moment it builds.

## 4. Commands

```
npx prism-code@latest init my-game
npx uothree project <three-app-dir> --into my-game
npx prism-code build
npx prism-code run
```

| Verb | What it does |
| --- | --- |
| `uothree project <src> --into <prism-app>` | Bundle the page, lift the scene and the liftable rules, write the model, the asset lock and the frontier |
| `uothree check <src> --against <prism-app>` | Project again in memory and compare every file byte for byte; exit 1 on drift (as `uorust check` does, read: `crates/uorust/src/lib.rs:262-278`) |
| `uothree generate <app.holo> --out <dir>` | Write a Three.js scene builder and typed rule functions from the model |
| `uothree corpus <three-repo>` | Run `project`, `build` and a render test over every example; write the corpus table of section 13 |

`project` followed by `build` is the whole author path. No verb fetches
anything; sources and assets are local.

## 5. Canonical scene form

The scene is lifted from `scene.toJSON()` (read: `src/core/Object3D.js:1315-1610`)
and from glTF files.

Numbers. Every float is stored as its IEEE 754 binary64 bit pattern, a Nat
below 2^64. This is exact: no grid and no rounding. NaN is refused. The sign
of zero is kept.

Transforms. An object with `matrixAutoUpdate` true stores position,
quaternion and scale (10 numbers). An object with it false stores the 16
matrix entries. Reason: `ObjectLoader` decomposes the matrix into position,
quaternion and scale (read: `ObjectLoader.js:1150-1162`), so a stored matrix
would not come back bit for bit.

Identity. Each object has a stable identifier in `userData.prism.id`. Three's
random uuid (read: `MathUtils.js:17-24`) is not carried; the generator derives
the uuid from the identifier. glTF `extras` carry the identifier through
export and load (read: `GLTFLoader.js:4514`, `GLTFExporter.js:2517`).

Order. Children keep array order. Object keys are written in RFC 8785 order.

Records (LexLean 1.2 forms; field types are Nat, Bool, Bytes, Option, List):

```
structure{name: Node, type_parameters: [], parameters: [], fields: [
  {name: id, type: Nat}, {name: kind, type: Nat}, {name: parent, type: Nat},
  {name: autoUpdate, type: Bool}, {name: transform, type: (List Nat)},
  {name: geometry, type: Nat}, {name: material, type: Nat},
  {name: layers, type: Nat}, {name: flags, type: Nat}]}
```

`parent` is the parent's index plus one, and zero for a root. `kind` is one
Nat constant per type `ObjectLoader` reads: the 23 listed at
`ObjectLoader.js:852-1134`. `Geometry`, `Material`, `Asset` and `Scene`
records follow the same pattern. A parametric geometry stores its parameters.
A buffer geometry stores an asset reference and its declared bounds.

Theorems every lifted scene carries:

| Name | Statement |
| --- | --- |
| `ids_unique` | No two nodes share an identifier |
| `hierarchy_acyclic` | Every non-root node's parent index is below its own |
| `references_resolve` | Every geometry, material and asset index is in range |
| `numbers_finite` | No stored number is NaN or infinite |
| `within_bounds` | Node, triangle and byte counts are within the declared limits |

Each is a closed check, proved by `decide`. Assumed: `decide` stays fast on
scenes of thousands of nodes. If not, the scene is checked in chunks.

## 6. Routes

Schema copied from UORust (read: `model/routes.toml:119-131`): `id`,
`three_fact`, `prism_record`, `facet`, `note`.

| Id | Three.js fact | Model record | Facet |
| --- | --- | --- | --- |
| UT-R01 | Object3D of a known type | `Scene.Node` | scene |
| UT-R02 | Parent and child link | `Node.parent` | scene |
| UT-R03 | Transform | `Node.transform` | scene |
| UT-R04 | Perspective or orthographic camera | `Scene.Camera` | scene |
| UT-R05 | Light of a serialized type | `Scene.Light` | scene |
| UT-R06 | Parametric geometry | `Scene.Geometry` | scene |
| UT-R07 | Buffer geometry | `Scene.Asset` with bounds | assets |
| UT-R08 | Material of a loader-known type, not shader | `Scene.Material` | scene |
| UT-R09 | Texture or image file | `Scene.Asset` | assets |
| UT-R10 | glTF file | `Scene.Asset`, plus its nodes by UT-R01 | assets |
| UT-R11 | Animation clip tracks | `Scene.Clip` | scene |
| UT-R12 | Pure numeric function | `LexLean.definition` | rules |
| UT-R13 | Enumerated state with transitions | Nat constants and a step definition | rules |
| UT-R14 | Test assertion on a lifted function | `theorem`, proof `decide` | rules |
| UT-R15 | Raycast pick bound to a handler | Intent of the tick protocol | rules |
| UT-R16 | npm package and version | Supply record | release |
| UT-R17 | Licence of each carried or locked file | Supply record | release |

A fact with no route is carried, never guessed. An unknown object type is a
refusal, because `ObjectLoader` would silently load it as a plain `Object3D`
(read: `ObjectLoader.js:1140-1142`).

## 7. Frontier register

`frontier.toml`, schema after UORust's (read: `frontier.toml:491-496`):

```
[lift]
objects = 412
objects_lifted = 412
functions = 96
functions_lifted = 11
carried_bytes = 734112

[[lifted]]
key = "game/score.ts#addPoints"
definition = "Rules::addPoints"

[[carried]]
key = "game/water.ts#waterShader"
label = "blake3:…"
reason = "shader"
detail = "GLSL fragment source"
```

Reasons, closed list: `shader`, `callback`, `dom`, `device`, `network`,
`time`, `random`, `transcendental`, `mutation`, `dynamic-type`, `foreign`
(a library with no model), `wasm`.

Ratchet: a key once lifted may not return to carried. `uothree check` fails
if it does.

## 8. Lifting rules (level 2)

Admitted source: a function whose parameters and result are numbers or
booleans, using `+ - * /`, `Math.sqrt`, comparisons, `if`, local `const` and
`let`, and loops with a constant bound.

Translation: a JavaScript number becomes a binary64 bit pattern, and each
operation a call to a float module in LexLean. A value typed or proved to be
an integer becomes a Nat or Int. A local reassignment becomes a `let` chain. A
bounded loop becomes a recursion on fuel.

Refused, and so carried: `Math.sin`, `cos`, `pow` and the like (browsers may
differ in the last digit), closures over mutable state, object mutation, and
anything touching the DOM or the GPU.

The float module. Assumed: Verdant's `ScalarF64` (read: `app/src`, tensor
scope) can be imported as a locked package. If not, UOThree ships its own.
Until one exists, level 2 lifts integer and boolean functions only.

Trust. The translator is trusted, not proved, as in UORust. The cross-check
is differential: for each lifted function, the original and the function
generated from the model run on the same vectors, and any difference is
recorded as a `divergence` on its row.

How a lifted rule runs. A discrete action (a click, a move, a score change)
goes through `dispatch`. A per-frame function is called as JavaScript
generated from the model, because a model call cost 2.6 ms in the served page
(measured, echo model). Both come from the one model.

## 9. Tick and intent protocol

For lifted rules only. One request, one answer, both text:

```
request:  <intent> <arguments>\n<state>
answer:   ok\n<next state>          or one refusal sentence
```

The app keeps no state: it travels in the request (read:
`references/lexlean-1.2.md:25`). The model declares the request and response
maximums. Every refusal has a row in `model/ids.toml` with its exact text, and
a rejecting acceptance vector.

## 10. Holo layout

- View: `index.html`, one engine script, one app script, `assets/`.
- Model: the scene module, the rules module, the application record.
- `three.lock`: one row per asset and per engine file, with path, BLAKE3
  label, source address, licence, and the bounds the model relies on.
- `frontier.toml` and the generated `CONFORMANCE.md`.

Measured: a binary file in `app/view/` is carried into the holo's view
section and covered by its label.

## 11. Changes needed outside UOThree

| Id | Change | Where | Evidence |
| --- | --- | --- | --- |
| P1 | Bundle page modules into one script per file, with no imports | UOThree `project` (esbuild), or prism-code | Measured: a holospace inlines each page file; a bundled script runs |
| P2 | None. A page that does not link `prism.css` is outside the design gate | - | Measured: unmodified bundled Three.js r187 builds, verifies and renders in the local holospace (`src/design/gate.mjs:1-7`) |
| P3 | Fix the string scanner reading a regular expression as a string | prism-code design gate | Measured: two false refusals in `three.core.js`; affects only pages that use the design system |
| P4 | Allow WebAssembly in the page, by grant | prism-code, holospace | Assumed blocked: the served page policy has no `wasm-unsafe-eval` |
| P5 | Grants for WebXR, audio, camera, video | `prism.toml`, holospace | Measured: the holospace frame is sandboxed `allow-scripts allow-forms` and allows only `clipboard-write` |
| P6 | Carry binary assets to a page that has no origin | holospace | Assumed: the sandboxed frame cannot fetch; assets may need inlining |
| P7 | Confirm WebGPU in the sandboxed frame | holospace | Not tested |

Nothing blocks WebGL examples that need no external assets. P6 gates the 68
loader examples, P4 the 13 physics examples, P5 and P7 the 27 WebXR and 241
WebGPU examples.

A UOThree page does not use the Prism design system, so the design gate says
nothing about it. Its look is the app's own.

## 12. Round-trip laws

Law A, model side. For a canonical scene record `s`:
`decode(encode(s)) = s`. The codec is written in the model, so Lean can prove
this.

Law B, tool side. For a Three.js scene `S` with no refused fact:
`canonical(toJSON(generate(project(S)))) = canonical(toJSON(S))`, byte for
byte, with uuids derived from identifiers. This is tested over the corpus,
not proved: the projector and generator are JavaScript.

What breaks Law B, and so is refused: NaN, an unknown object type, a
`userData` value that is not JSON, a material the loader does not know, and
any property outside those `toJSON` writes.

## 13. Acceptance

The corpus is the `examples/*.html` set of the pinned Three.js release, about
620 files (measured from the repository tree: 297 WebGL, 241 WebGPU, 27
WebXR, 13 physics).

`uothree corpus` writes one row per example: built, verified, first frame
rendered without a console error, level reached, objects lifted, functions
lifted, carried bytes, refusals.

| Milestone | Done when |
| --- | --- |
| M0 | Ten examples, one of each kind, build, verify and render in `prism-code run` |
| M1 | Every WebGL example reaches level 0; scene examples reach level 1 |
| M2 | Physics, WebGPU and WebXR examples reach level 0 after P4 to P6 |
| M3 | One original game at level 2 with at least three proved rule theorems |

Frame rate and lifted share are reported as open figures, never as proof.

## 14. Open questions

1. P2: exempt by label, or narrow the rule? The owner of prism-code decides.
2. Is a locked float module available to Prism apps today?
3. Does `decide` scale to large scenes, or is a chunked check needed?
4. Should UOThree be a separate tool like UORust, or verbs of prism-code?
5. Most examples build their scene in code, not from a file. `project` must
   run the page headless to capture `toJSON`. Is running the source at
   projection time acceptable, given nothing else is executed?

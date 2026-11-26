// The object types a scene model knows, read from the app's own model: app/src/App.lex.tex is the one place the
// table is written. kind = index + 1. The built holo answers the same question from the same definition.
import { readFileSync } from 'node:fs';

const model = readFileSync(new URL('../../app/src/App.lex.tex', import.meta.url), 'utf8');
const body = /definition\{\n  name: kindOf,\n[^}]*?\n  body: ([^\n]*)\n\}/.exec(model)?.[1];
if (!body) throw new Error('app/src/App.lex.tex has no kindOf definition to read the table from');

/** The types ObjectLoader.parseObject reads (three r187), in the order the model numbers them. */
export const KINDS = [...body.matchAll(/prim utf8_encode "(\w+)" : Bytes\) : Bool\) then (\d+) else/g)].map((m, i) => {
  if (Number(m[2]) !== i + 1) throw new Error(`the model numbers ${m[1]} ${m[2]}, out of order`);
  return m[1];
});

const count = Number(/definition\{\n  name: kindCount,\n[^}]*?\n  body: (\d+)\n\}/.exec(model)?.[1]);
if (count !== KINDS.length) throw new Error(`the model says ${count} kinds and lists ${KINDS.length}`);

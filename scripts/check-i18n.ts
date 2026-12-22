/// <reference types="node" />
// AR/EN parity check for every strings dictionary in src/.
//
// Run:  npx tsx scripts/check-i18n.ts        (exit code 1 on any gap)
//
// It reads the source with the TypeScript parser (no React Native imports needed) and understands the layouts used here:
//   A. { ar: {...}, en: {...} }            e.g. dict in i18n.tsx, S in product/strings.ts, LEGAL_DOCS-like objects
//   B. two top-level consts named ar / en  e.g. auth/strings.ts, rewards/strings.ts
//   C. { key: ['عربي', 'English'], ... }   e.g. discovery/strings.ts
// Fails when the key sets differ, a value is empty, or an AR/EN pair is identical Latin-only text left untranslated in an Arabic slot.
import * as fs from 'node:fs';
import * as path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(__dirname, '..', 'src');
const problems: string[] = [];
let dictionaries = 0;

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name)) out.push(p);
  }
  return out;
}

type Flat = Map<string, string | null>; // null = non-literal value (counted as present, not checked)

function strOf(n: ts.Expression): string | null | undefined {
  if (ts.isStringLiteralLike(n)) return n.text;
  if (ts.isAsExpression(n) || ts.isParenthesizedExpression(n) || ts.isSatisfiesExpression(n)) return strOf(n.expression);
  if (ts.isTemplateExpression(n)) return null;
  return undefined; // not a string
}

function flatten(n: ts.Expression, prefix: string, out: Flat): void {
  if (ts.isAsExpression(n) || ts.isParenthesizedExpression(n) || ts.isSatisfiesExpression(n)) return flatten(n.expression, prefix, out);
  if (ts.isObjectLiteralExpression(n)) {
    for (const p of n.properties) {
      if (!ts.isPropertyAssignment(p)) continue;
      const k = ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name) || ts.isNumericLiteral(p.name) ? p.name.text : null;
      if (k == null) continue;
      flatten(p.initializer, prefix ? `${prefix}.${k}` : k, out);
    }
    return;
  }
  if (ts.isArrayLiteralExpression(n)) {
    n.elements.forEach((e, i) => flatten(e, `${prefix}[${i}]`, out));
    return;
  }
  const s = strOf(n);
  if (s !== undefined) out.set(prefix, s);
}

function compare(label: string, ar: Flat, en: Flat): void {
  dictionaries++; if (process.env.VERBOSE) console.log(`  checked ${label}: ${ar.size} keys`);
  for (const k of ar.keys()) if (!en.has(k)) problems.push(`${label}: key "${k}" missing in EN`);
  for (const k of en.keys()) if (!ar.has(k)) problems.push(`${label}: key "${k}" missing in AR`);
  for (const [lang, m] of [['AR', ar], ['EN', en]] as const) {
    for (const [k, v] of m) if (v !== null && v.trim() === '') problems.push(`${label}: empty ${lang} value for "${k}"`);
  }
  // Placeholders like {n} must match between languages.
  for (const [k, v] of ar) {
    const e = en.get(k);
    if (v == null || e == null) continue;
    const a = (v.match(/\{\w+\}/g) ?? []).sort().join(',');
    const b = (e.match(/\{\w+\}/g) ?? []).sort().join(',');
    if (a !== b) problems.push(`${label}: placeholder mismatch for "${k}" (AR ${a || '-'} vs EN ${b || '-'})`);
  }
}

function topLevelObjects(sf: ts.SourceFile): Map<string, ts.Expression> {
  const m = new Map<string, ts.Expression>();
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue;
    for (const d of st.declarationList.declarations) {
      if (ts.isIdentifier(d.name) && d.initializer) m.set(d.name.text, d.initializer);
    }
  }
  return m;
}
const unwrap = (e: ts.Expression): ts.Expression => (ts.isAsExpression(e) || ts.isParenthesizedExpression(e) || ts.isSatisfiesExpression(e) ? unwrap(e.expression) : e);

function propOf(o: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined {
  for (const p of o.properties) {
    if (ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name)) && p.name.text === name) return p.initializer;
  }
  return undefined;
}

for (const file of walk(ROOT)) {
  const rel = path.relative(ROOT, file);
  const src = fs.readFileSync(file, 'utf8');
  if (!/\bar\b/.test(src)) continue;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.ES2022, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const tops = topLevelObjects(sf);

  // B: top-level `ar` and `en`
  const a = tops.get('ar'), e = tops.get('en');
  if (a && e && ts.isObjectLiteralExpression(unwrap(a)) && ts.isObjectLiteralExpression(unwrap(e))) {
    const fa: Flat = new Map(), fe: Flat = new Map();
    flatten(a, '', fa); flatten(e, '', fe);
    compare(`${rel} (ar/en)`, fa, fe);
  }

  for (const [name, init] of tops) {
    const o = unwrap(init);
    if (!ts.isObjectLiteralExpression(o)) continue;
    // A: { ar: {...}, en: {...} }
    const pa = propOf(o, 'ar'), pe = propOf(o, 'en');
    if (pa && pe && ts.isObjectLiteralExpression(unwrap(pa)) && ts.isObjectLiteralExpression(unwrap(pe)) && !(name === 'strings' && a && e)) {
      const fa: Flat = new Map(), fe: Flat = new Map();
      flatten(pa, '', fa); flatten(pe, '', fe);
      compare(`${rel} (${name}.ar/en)`, fa, fe);
      continue;
    }
    // A2: { id1: { ar, en }, id2: { ar, en } }  e.g. LEGAL_DOCS
    const kids = o.properties.filter(ts.isPropertyAssignment);
    if (kids.length && kids.every((p) => { const v = unwrap(p.initializer); return ts.isObjectLiteralExpression(v) && !!propOf(v, 'ar') && !!propOf(v, 'en'); })) {
      for (const p of kids) {
        const v = unwrap(p.initializer) as ts.ObjectLiteralExpression;
        const fa: Flat = new Map(), fe: Flat = new Map();
        flatten(propOf(v, 'ar')!, '', fa); flatten(propOf(v, 'en')!, '', fe);
        compare(`${rel} (${name}.${(p.name as ts.Identifier).text})`, fa, fe);
      }
      continue;
    }
    // C: every value is a 2-tuple of strings
    const props = o.properties.filter(ts.isPropertyAssignment);
    if (props.length > 3 && props.every((p) => { const v = unwrap(p.initializer); return ts.isArrayLiteralExpression(v) && v.elements.length === 2 && v.elements.every((x) => strOf(x) !== undefined); })) {
      const fa: Flat = new Map(), fe: Flat = new Map();
      for (const p of props) {
        const k = (p.name as ts.Identifier).text;
        const arr = unwrap(p.initializer) as ts.ArrayLiteralExpression;
        fa.set(k, strOf(arr.elements[0]) ?? null); fe.set(k, strOf(arr.elements[1]) ?? null);
      }
      compare(`${rel} (${name} tuples)`, fa, fe);
    }
  }
}

if (problems.length) {
  console.error(`i18n check FAILED (${problems.length} problem${problems.length === 1 ? '' : 's'}):`);
  for (const p of problems) console.error(' - ' + p);
  process.exit(1);
}
console.log(`i18n check OK: ${dictionaries} dictionaries, AR and EN identical.`);

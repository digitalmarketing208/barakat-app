// Runs every src/**/*.test.ts with tsx. Exit 1 on any failure.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.test\.tsx?$/.test(f)) files.push(p); } };
walk('src');
let fail = 0;
for (const f of files) { const r = spawnSync('npx', ['tsx', '--require', './scripts/test-setup.cjs', f], { stdio: 'inherit' }); console.log((r.status === 0 ? 'PASS ' : 'FAIL ') + f); if (r.status !== 0) fail++; }
console.log(`${files.length - fail}/${files.length} test files passed`);
process.exit(fail ? 1 : 0);

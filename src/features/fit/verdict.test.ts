import { frameSize, parseMyFit, sizeOfLens, verdictFor } from './verdict';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } };

ok(sizeOfLens(49) === 'narrow' && sizeOfLens(50) === 'medium' && sizeOfLens(54) === 'medium' && sizeOfLens(55) === 'wide', 'bands');
ok(verdictFor('medium', { lens: 52 }) === 'fits', 'medium vs 52');
ok(verdictFor('medium', { lens: 57 }) === 'wider', 'medium vs 57');
ok(verdictFor('medium', { lens: 47 }) === 'narrower', 'medium vs 47');
ok(verdictFor('narrow', { lens: 52 }) === 'wider', 'narrow vs 52');
ok(verdictFor('wide', { lens: 52 }) === 'narrower', 'wide vs 52');
ok(verdictFor('wide', { lens: 58 }) === 'fits', 'wide vs 58');
ok(verdictFor('medium', null) === null, 'no frame data');
ok(verdictFor('medium', { bridge: 18 }) === null, 'no lens width');
ok(verdictFor(null, { lens: 52 }) === null, 'no saved size');
ok(frameSize({ label: 'wide' }) === 'wide', 'metafield label wins');
ok(parseMyFit({ size: 'medium', lens: 52 })?.lens === 52 && parseMyFit({ size: 'huge' }) === null && parseMyFit(null) === null, 'parse');

if (fail) process.exit(1);
console.log('fit verdict tests passed');

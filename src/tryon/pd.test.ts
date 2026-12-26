import assert from 'node:assert/strict';
import { noteRxPd, offeredPd, pdOfRx, readPd } from './pd';
import { emptyManualRx } from '../rx/manualRx';
import { nearPdMm } from './fit3d';
import { PD_TEXT } from './pdText';

for (const [t, v] of [['62', 62], ['62.5', 62.5], ['٦٢', 62], ['٦٢٫٥', 62.5], ['62,5', 62.5], ['31/31.5', 62.5], ['31 30', 61], [' 64 mm', 64], ['44', 44], ['80', 80]] as const) assert.equal(readPd(t), v, t);
for (const t of ['43', '81', 'abc', '6', '620', '31/50', '1 2 3']) assert.ok(Number.isNaN(readPd(t)), t);
assert.equal(readPd(''), null); assert.equal(readPd('  '), null); assert.equal(readPd(undefined), null);

const rx = emptyManualRx();
assert.equal(pdOfRx(rx), null);
assert.equal(pdOfRx({ ...rx, pd: '62' }), 62);
assert.equal(pdOfRx({ ...rx, pdMode: 'dual', pdR: '31', pdL: '' }), null, 'one eye only');
assert.equal(pdOfRx({ ...rx, pdMode: 'dual', pdR: '31', pdL: '30.5' }), 61.5);
assert.equal(offeredPd(), null); noteRxPd({ ...rx, pd: '64' }); assert.equal(offeredPd(), 64); noteRxPd(rx); assert.equal(offeredPd(), 64, 'only offered, kept while the app is open');

assert.ok(Math.abs(nearPdMm(63, 420) - 61.2) < 0.1, 'near-vision correction');
assert.ok(nearPdMm(63, 280) < nearPdMm(63, 420), 'closer phone, eyes turn in more');
assert.deepEqual(Object.keys(PD_TEXT.ar), Object.keys(PD_TEXT.en));
console.log('tryon pd ok');

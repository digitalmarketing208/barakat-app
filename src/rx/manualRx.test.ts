import assert from 'node:assert/strict';
import { ADD_OPTIONS, AXIS_OPTIONS, CYL_OPTIONS, PD_EYE_OPTIONS, PD_OPTIONS, SPH_OPTIONS, emptyManualRx, manualRxAttrs, manualRxIssue, pl } from './manualRx';
import { needsRxSend } from '../cart/logic';

// Ranges and steps (owner spec)
assert.equal(SPH_OPTIONS[0], '-20.00'); assert.equal(SPH_OPTIONS.at(-1), '+12.00'); assert.equal(SPH_OPTIONS.length, 129); assert.ok(SPH_OPTIONS.includes('0.00'));
assert.equal(CYL_OPTIONS[0], '-6.00'); assert.equal(CYL_OPTIONS.at(-1), '+6.00'); assert.equal(CYL_OPTIONS.length, 49);
assert.equal(AXIS_OPTIONS[0], '0'); assert.equal(AXIS_OPTIONS.at(-1), '180'); assert.equal(AXIS_OPTIONS.length, 181);
assert.deepEqual([ADD_OPTIONS[0], ADD_OPTIONS.at(-1), ADD_OPTIONS.length], ['+0.75', '+3.50', 12]);
assert.deepEqual([PD_OPTIONS[0], PD_OPTIONS[1], PD_OPTIONS.at(-1)], ['50', '50.5', '80']);
assert.deepEqual([PD_EYE_OPTIONS[0], PD_EYE_OPTIONS.at(-1)], ['25', '40']);
assert.equal(pl(0), '0.00'); assert.equal(pl(-1.25), '-1.25'); assert.equal(pl(2), '+2.00');

// Validation: SPH both eyes, AXIS only when CYL != 0, PD required, ADD optional
const rx = emptyManualRx();
assert.equal(manualRxIssue(rx)?.field, 'right.sph');
rx.right.sph = '-1.25'; rx.left.sph = '-1.00';
assert.equal(manualRxIssue(rx)?.field, 'pd');
rx.pd = '62';
assert.equal(manualRxIssue(rx), null);
rx.left.cyl = '0.00';
assert.equal(manualRxIssue(rx), null, 'CYL 0 needs no AXIS');
rx.right.cyl = '-0.50';
assert.equal(manualRxIssue(rx)?.field, 'right.axis');
rx.right.axis = '90';
assert.equal(manualRxIssue(rx), null);
rx.pdMode = 'dual'; rx.pdR = '31';
assert.equal(manualRxIssue(rx)?.field, 'pd');
rx.pdL = '30.5';
assert.equal(manualRxIssue(rx), null);

// Attributes: same keys and text as the website lens flow (assets/bo-pdp.js)
assert.deepEqual(manualRxAttrs(rx, 'en'), [
  { key: 'Right eye', value: 'SPH -1.25 / CYL -0.50 / AXIS 90' },
  { key: 'Left eye', value: 'SPH -1.00' },
  { key: 'PD', value: 'R 31 / L 30.5 mm' },
]);
rx.pdMode = 'single'; rx.add = '+1.50';
assert.deepEqual(manualRxAttrs(rx, 'ar'), [
  { key: 'العين اليمنى', value: 'SPH -1.25 / CYL -0.50 / AXIS 90' },
  { key: 'العين اليسرى', value: 'SPH -1.00' },
  { key: 'ADD', value: '+1.50' },
  { key: 'PD', value: '62 mm' },
]);

// Typed prescriptions do not ask for a WhatsApp photo in the cart
assert.equal(needsRxSend('Yes (typed in the app)'), false);
assert.equal(needsRxSend('Yes (photo via WhatsApp)'), true);
assert.equal(needsRxSend('No'), false);
console.log('manualRx ok');

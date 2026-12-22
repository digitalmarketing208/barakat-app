// Run: npx tsx src/central/orderStatus.test.ts
import { fromBoard, fromBoardTrack, fromErp, fromShopify, sameOrder, stageFromText, stepIndex } from './orderStatus';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };
const o = (f: string | null, cancelledAt: string | null = null) => ({ name: '#1023', cancelledAt, fulfillmentStatus: f, processedAt: '2026-11-18T10:00:00Z', statusPageUrl: 'https://x' });

ok(fromShopify(o('UNFULFILLED')).stage === 'received', 'shopify unfulfilled -> received');
ok(fromShopify(o(null)).stage === 'received', 'shopify null -> received');
ok(fromShopify(o('IN_PROGRESS')).stage === 'processing', 'shopify in progress -> processing');
ok(fromShopify(o('PARTIALLY_FULFILLED')).stage === 'processing', 'partial -> processing');
ok(fromShopify(o('FULFILLED')).stage === 'shipped', 'fulfilled -> shipped');
ok(fromShopify(o('FULFILLED', '2026-11-18T12:00:00Z')).stage === 'cancelled', 'cancelled wins');
ok(fromShopify(o('UNFULFILLED')).orderNo === '1023', 'order no without #');

ok(stageFromText('In lab') === 'processing', 'in lab');
ok(stageFromText('قيد التجهيز') === 'processing', 'ar processing');
ok(stageFromText('جاهز للاستلام') === 'ready', 'ar ready');
ok(stageFromText('مع المندوب') === 'shipped', 'ar with courier');
ok(stageFromText('Out for delivery') === 'shipped', 'out for delivery is shipped, not delivered');
ok(stageFromText('Delivered') === 'delivered', 'delivered');
ok(stageFromText('تم التسليم') === 'delivered', 'ar delivered');
ok(stageFromText('ملغي') === 'cancelled', 'ar cancelled');
ok(stageFromText('New') === 'received', 'new');
ok(stageFromText('???') === null && stageFromText('') === null, 'unknown');

ok(fromBoard({ ok: true, status: 'shipped', updatedAt: '2026-11-18' }, '1023')?.stage === 'shipped', 'board ok');
ok(fromBoard({ ok: false, error: 'not_found' }, '1023') === null, 'board not found');
ok(fromBoard('<html>', '1023') === null, 'board html');
ok(fromBoard({ ok: true, status: 'zzz' }, '1023') === null, 'board unknown status');
ok(fromBoardTrack({ orderNo: '#1023', step: { current: 3, cancelled: false }, pickup: false }, '1023')?.stage === 'shipped', 'board rpc out for delivery');
ok(fromBoardTrack({ step: { current: 3 }, pickup: true }, '1023')?.stage === 'ready', 'board rpc pickup ready');
ok(fromBoardTrack({ step: { current: 4 } }, '1023')?.stage === 'delivered', 'board rpc delivered');
ok(fromBoardTrack({ step: { current: 1, cancelled: true } }, '1023')?.stage === 'cancelled', 'board rpc cancelled');
ok(fromBoardTrack(null, '1023') === null, 'board rpc empty');
ok(fromErp({ status: 'ready', updatedAt: 'x', branch: 'B101' }, '1')?.branch === 'B101', 'erp');
ok(fromErp(null, '1') === null, 'erp null');

ok(stepIndex('received') === 0 && stepIndex('processing') === 1 && stepIndex('ready') === 2 && stepIndex('shipped') === 2 && stepIndex('delivered') === 3 && stepIndex('cancelled') === -1, 'steps');
ok(sameOrder('#1023', '1023') && sameOrder('#1023', ' #1023') && sameOrder('#BO1023', 'bo-1023') && !sameOrder('#1023', '1024') && !sameOrder('#12', '12x3'), 'order matching');

if (fail) { console.error(`${fail} failed`); process.exit(1); }
console.log('all order status tests passed');

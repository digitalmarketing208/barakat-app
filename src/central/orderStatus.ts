// Pure order-status mapping from the three sources the app can ask (in this order):
// 1. Shopify Customer Account orders (signed-in customer), 2. Customer Support Board (Apps Script),
// 3. ERP gateway (docs/ERP.md). All map to one 4-step timeline: received -> in lab -> ready/shipped -> delivered.
import type { Order } from '../auth/customerApi';
import type { OrderState, OrderStatus } from '../erp/types';

export type Stage = OrderState; // received | processing | ready | shipped | delivered | cancelled
export type TrackSource = 'shopify' | 'board' | 'erp';
export type Tracked = {
  stage: Stage;
  source: TrackSource;
  orderNo: string;
  /** ISO time of the last change, when known */
  updatedAt?: string;
  /** branch code or name for pickup orders */
  branch?: string;
  /** Shopify order status page (signed-in orders) */
  statusUrl?: string;
  /** free-text note from the support board, shown as is */
  note?: string;
};

export const STEPS = ['received', 'processing', 'dispatch', 'delivered'] as const;
export type Step = (typeof STEPS)[number];

/** Index of the current step (0-3) on the timeline; -1 for cancelled. */
export function stepIndex(stage: Stage): number {
  switch (stage) {
    case 'received': return 0;
    case 'processing': return 1;
    case 'ready': case 'shipped': return 2;
    case 'delivered': return 3;
    default: return -1;
  }
}

/** Shopify Customer Account API order -> stage. Shopify cannot tell "delivered", so FULFILLED = shipped. */
export function fromShopify(o: Pick<Order, 'name' | 'cancelledAt' | 'fulfillmentStatus' | 'processedAt' | 'statusPageUrl'>): Tracked {
  const f = (o.fulfillmentStatus ?? '').toUpperCase();
  const stage: Stage = o.cancelledAt ? 'cancelled'
    : f === 'FULFILLED' ? 'shipped'
      : f === 'PARTIALLY_FULFILLED' || f === 'IN_PROGRESS' || f === 'ON_HOLD' || f === 'SCHEDULED' || f === 'PENDING_FULFILLMENT' ? 'processing'
        : f === 'RESTOCKED' ? 'cancelled'
          : 'received';
  return { stage, source: 'shopify', orderNo: o.name.replace(/^#/, ''), updatedAt: o.cancelledAt ?? o.processedAt, statusUrl: o.statusPageUrl || undefined };
}

// Words staff use on the Support Board (English + Arabic). Checked in order: the first match wins.
const BOARD_WORDS: [Stage, RegExp][] = [
  ['cancelled', /cancel|refund|ملغ|إلغاء|الغاء|مسترجع/i],
  ['delivered', /deliver(ed)?\b(?!y)|picked ?up|collected|complete|تم التسليم|تم الاستلام|سُلّم|سلم للعميل|مكتمل/i],
  ['shipped', /ship|courier|out for|dispatch|on the way|مع المندوب|تم الشحن|شحن|في الطريق|مندوب/i],
  ['ready', /ready|جاهز/i],
  ['processing', /process|lab|prepar|in progress|cutting|fitting|قيد|المعمل|معمل|تجهيز|تصنيع|تركيب/i],
  ['received', /receiv|new|pending|placed|confirmed|جديد|مستلم|تم الطلب|قيد الانتظار|مؤكد/i],
];

export function stageFromText(s: string | null | undefined): Stage | null {
  const v = (s ?? '').trim();
  if (!v) return null;
  const exact = v.toLowerCase();
  if (['received', 'processing', 'ready', 'shipped', 'delivered', 'cancelled'].includes(exact)) return exact as Stage;
  for (const [st, re] of BOARD_WORDS) if (re.test(v)) return st;
  return null;
}

/** Support Board JSON -> Tracked, or null when not found / unreadable. Expected `{ ok, status, updatedAt?, branch?, note? }`. */
export function fromBoard(json: unknown, orderNo: string): Tracked | null {
  if (!json || typeof json !== 'object') return null;
  const o = json as Record<string, unknown>;
  if (o.ok === false || o.found === false) return null;
  const stage = stageFromText(typeof o.status === 'string' ? o.status : typeof o.stage === 'string' ? o.stage : '');
  if (!stage) return null;
  const s = (k: string) => (typeof o[k] === 'string' && o[k] ? (o[k] as string).slice(0, 200) : undefined);
  return { stage, source: 'board', orderNo, updatedAt: s('updatedAt'), branch: s('branch'), note: s('note') };
}

/** Board publicTrackOrder view: step.current 1 received · 2 preparing · 3 out for delivery / ready · 4 delivered. */
export function fromBoardTrack(view: unknown, orderNo: string): Tracked | null {
  if (!view || typeof view !== 'object') return null;
  const v = view as { step?: { current?: number; cancelled?: boolean }; pickup?: boolean; branch?: string; updatedAt?: number; orderNo?: string };
  const n = Number(v.step?.current) || 0;
  if (!n && !v.step?.cancelled) return null;
  const stage: Stage = v.step?.cancelled ? 'cancelled' : n >= 4 ? 'delivered' : n === 3 ? (v.pickup ? 'ready' : 'shipped') : n === 2 ? 'processing' : 'received';
  return {
    stage, source: 'board', orderNo: String(v.orderNo || orderNo).replace(/^#/, ''),
    updatedAt: v.updatedAt ? new Date(v.updatedAt).toISOString() : undefined,
    branch: typeof v.branch === 'string' && v.branch ? v.branch.slice(0, 200) : undefined,
  };
}

export function fromErp(r: OrderStatus | null, orderNo: string): Tracked | null {
  if (!r) return null;
  const stage = stageFromText(r.status);
  return stage ? { stage, source: 'erp', orderNo, updatedAt: r.updatedAt, branch: r.branch } : null;
}

/** True when an order name like "#1023" matches what the customer typed ("1023", "#1023", "BO1023"). */
export function sameOrder(name: string, typed: string): boolean {
  const a = name.replace(/[^0-9A-Z]/gi, '').toUpperCase(), b = typed.replace(/[^0-9A-Z]/gi, '').toUpperCase();
  if (!a || !b) return false;
  if (a === b) return true;
  const da = a.replace(/\D/g, ''), db = b.replace(/\D/g, '');
  return da.length >= 3 && da === db;
}

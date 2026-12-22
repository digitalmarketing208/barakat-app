// What the hosted checkout really offers, per store. SA confirmed 1 Dec 2026; AE stays EMPTY until confirmed (plan O3):
// with empty config PayLater and PaymentMarks render nothing.
import type { CountryCode } from '../config';

export type PayMethod = 'mada' | 'visa' | 'mastercard' | 'applepay' | 'tabby' | 'tamara' | 'stcpay' | 'cod';
export type Bnpl = { provider: 'tabby' | 'tamara'; parts: 4; min: number; max: number };
export type PaymentsConfig = { methods: PayMethod[]; bnpl: Bnpl[] };

export const PAYMENTS: Record<CountryCode, PaymentsConfig> = {
  // Confirmed from Shopify admin (1 Dec 2026): PayTabs KSA (Visa, Mastercard, Mada, STC Pay), Tabby, Tamara. No Apple Pay, no cash on delivery.
  // BNPL ranges are conservative until the owner confirms each provider's real limits.
  SA: {
    methods: ['mada', 'visa', 'mastercard', 'stcpay', 'tabby', 'tamara'],
    bnpl: [
      { provider: 'tabby', parts: 4, min: 100, max: 5000 },
      { provider: 'tamara', parts: 4, min: 100, max: 5000 },
    ],
  },
  AE: { methods: [], bnpl: [] },
};

/** The first configured provider that covers `amount` (min and max inclusive), or null. */
export function bnplFor(cfg: PaymentsConfig, amount: number): Bnpl | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return cfg.bnpl.find((b) => amount >= b.min && amount <= b.max) ?? null;
}

/** Per-part amount: total / parts rounded to 2 decimals. */
export const perPart = (amount: number, parts: number): number => Math.round((amount / parts) * 100) / 100;

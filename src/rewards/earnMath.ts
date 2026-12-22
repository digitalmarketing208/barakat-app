// Pure points maths (no React Native; tested in product/discount.test.ts).
import { pointsFor } from '../receipts/zatca';
import type { Member, PublicConfig } from './rewardsApi';

export { pointsFor };

/** Points per SAR for this shopper: the signed-in member's rate, otherwise the entry (Member) rate. */
export function earnRate(member: Pick<Member, 'rate'> | null | undefined, cfg: Pick<PublicConfig, 'rates'>): number {
  const r = member && Number.isFinite(member.rate) && member.rate > 0 ? member.rate : cfg.rates.member;
  return r > 0 ? r : 0;
}

/** Points for a price in SAR at the shopper's rate; 0 for anything not payable. */
export const earnFor = (sar: number, rate: number): number => (sar > 0 && rate > 0 ? pointsFor(sar, rate) : 0);


// Reserve-at-branch WhatsApp message (pure, tested in message.test.ts). The number comes from CONTACT.whatsapp, never typed here.
export type ReserveInput = { lang: 'ar' | 'en'; title: string; variant?: string | null; url: string; branch: string };

export const isDefaultVariant = (v?: string | null) => !v || /^default title$/i.test(v.trim());

export function reserveMessage(i: ReserveInput): string {
  const ar = i.lang === 'ar';
  const lines = [
    ar ? `أبغى أحجزها وأجرّبها في فرع ${i.branch}` : `I would like to reserve this and try it at ${i.branch}`,
    isDefaultVariant(i.variant) ? i.title : `${i.title} (${i.variant})`,
    i.url,
  ];
  return lines.join('\n');
}

export const reserveUrl = (number: string, i: ReserveInput) => `https://wa.me/${number}?text=${encodeURIComponent(reserveMessage(i))}`;

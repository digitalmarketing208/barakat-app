// One-tap actions shared by the support hub and other screens.
import { SITE, sitePage } from '../config';
import { whatsapp } from '../links';
import { openWeb } from './parts';
import { fmt, strings } from './strings';

type Lang = 'ar' | 'en';
export type AssistantContext = { order?: string; product?: string };

/** WhatsApp chat with our AI assistant (hotline number), prefilled with the order / product when given. */
export function openAssistant(lang: Lang, ctx: AssistantContext = {}) {
  const S = strings[lang];
  const text = ctx.order ? fmt(S.aiOrder, { o: ctx.order }) : ctx.product ? fmt(S.aiProduct, { p: ctx.product }) : S.aiHello;
  return whatsapp(text).catch(() => undefined);
}

/** Insurance check page; `branch` (shop code) is passed as ?b= so the team knows where the customer will visit. */
export const insuranceUrl = (lang: Lang, branch?: string) => sitePage(SITE.pages.insurance, lang, { b: branch });
export const rateUsUrl = (lang: Lang, branch?: string) => sitePage(SITE.pages.rateUs, lang, { b: branch });
export const faqsUrl = (lang: Lang) => sitePage(SITE.pages.faqs, lang);

export const openInsurance = (lang: Lang, branch?: string) => openWeb(insuranceUrl(lang, branch));
export const openRateUs = (lang: Lang, branch?: string) => openWeb(rateUsUrl(lang, branch));
export const openFaqs = (lang: Lang) => openWeb(faqsUrl(lang));

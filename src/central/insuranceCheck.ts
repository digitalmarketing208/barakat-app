// Insurance coverage check, same flow as barakatoptical.com.sa/pages/insurance-check (theme section bo-insurance-check):
// the request is POSTed as JSON to the SAME Apps Script web app the website uses (Sheet + email to the chosen branch),
// then the result is polled with { a: 'status', ref, id }. No new email path. Pure: no React Native imports (tested in node).

/** The website's endpoint (templates/page.insurance-check.json). Override with EXPO_PUBLIC_INSURANCE_CHECK_URL. */
export const SITE_INSURANCE_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxm_jkUyFa1NaGffEAJr_Szh_o7USbec8xB2sVI95RcCvcF0JnkVdD_5PwyqKW6vRn-/exec';
export const insuranceEndpoint = (env?: string) => (env ?? '').trim() || SITE_INSURANCE_ENDPOINT;

/** Same city list as the website form. */
export const INS_CITIES: { key: string; ar: string; en: string; lat: number; lng: number }[] = [
  { key: 'riyadh', ar: 'الرياض', en: 'Riyadh', lat: 24.7136, lng: 46.6753 },
  { key: 'jeddah', ar: 'جدة', en: 'Jeddah', lat: 21.5433, lng: 39.1728 },
  { key: 'makkah', ar: 'مكة المكرمة', en: 'Makkah', lat: 21.3891, lng: 39.8579 },
  { key: 'taif', ar: 'الطائف', en: 'Taif', lat: 21.2703, lng: 40.4158 },
  { key: 'khobar', ar: 'الخبر والدمام', en: 'Khobar & Dammam', lat: 26.2172, lng: 50.1971 },
  { key: 'jubail', ar: 'الجبيل', en: 'Jubail', lat: 27.0046, lng: 49.646 },
  { key: 'hofuf', ar: 'الأحساء', en: 'Al Ahsa', lat: 25.38, lng: 49.588 },
  { key: 'qassim', ar: 'القصيم', en: 'Qassim', lat: 26.326, lng: 43.975 },
  { key: 'khamis', ar: 'خميس مشيط وأبها', en: 'Khamis Mushait & Abha', lat: 18.3, lng: 42.7333 },
  { key: 'other', ar: 'مدينة أخرى', en: 'Other city', lat: 0, lng: 0 },
];

export type InsForm = {
  name: string; mobile: string; id: string; dd: string; mm: string; yy: string; insurer: string;
  city: string; branch: string; email: string; wa: boolean; consent: boolean;
};
export const EMPTY_INS_FORM: InsForm = { name: '', mobile: '', id: '', dd: '', mm: '', yy: '', insurer: '', city: '', branch: '', email: '', wa: true, consent: false };
export type InsField = keyof InsForm;

/** Digits only; Arabic-Indic digits become Latin (as the website's dig()). */
export const digits = (s: string) => String(s || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g, '');

/** Fields that fail the website's rules (empty list = valid). Gregorian birth date, as the site form. */
export function validateInsForm(f: InsForm, nowYear = new Date().getFullYear()): InsField[] {
  const bad: InsField[] = [];
  const dd = +digits(f.dd), mm = +digits(f.mm), yy = +digits(f.yy);
  if (f.name.trim().length < 3) bad.push('name');
  if (!/^05\d{8}$/.test(digits(f.mobile))) bad.push('mobile');
  if (!/^[12]\d{9}$/.test(digits(f.id))) bad.push('id');
  if (!(dd >= 1 && dd <= 31)) bad.push('dd');
  if (!(mm >= 1 && mm <= 12)) bad.push('mm');
  if (!(yy >= 1900 && yy <= nowYear)) bad.push('yy');
  if (f.insurer.trim().length < 2) bad.push('insurer');
  if (!f.city) bad.push('city');
  if (!f.branch) bad.push('branch');
  if (f.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) bad.push('email');
  if (!f.consent) bad.push('consent');
  return bad;
}

/** Request body, field for field as the website sends it (source tagged 'app'). */
export function buildInsPayload(f: InsForm, x: { branchName: string; lang: 'ar' | 'en'; photo?: string; lat?: number; lng?: number; eventId?: string }) {
  const p2 = (n: number) => String(n).padStart(2, '0');
  return {
    name: f.name.trim(), mobile: digits(f.mobile), id: digits(f.id),
    birth: `${p2(+digits(f.dd))}/${p2(+digits(f.mm))}/${+digits(f.yy)}`, cal: 'g',
    insurer: f.insurer.trim(), city: f.city, branch: f.branch, branchName: x.branchName,
    lat: x.lat != null ? +x.lat.toFixed(6) : '', lng: x.lng != null ? +x.lng.toFixed(6) : '',
    photo: x.photo ?? '', email: f.email.trim(), wa: f.wa, consent: true, hp: '', lang: x.lang,
    event_id: x.eventId ?? `bo-app-${Date.now()}`, fbp: '', fbc: '', url: 'app://insurance-check', source: 'app',
  };
}

export type InsResult = { ok?: boolean; ref?: string; error?: string; status?: string; amount?: string | number; copay?: string | number; note?: string; city?: string };
export type InsView = 'pending' | 'covered' | 'copay' | 'not' | 'info';
/** Which result card to show for a status reply (same mapping as the website's render()). */
export const insView = (o: InsResult | null | undefined): InsView =>
  !o || !o.status || o.status === 'pending' ? 'pending' : o.status === 'covered' || o.status === 'copay' || o.status === 'not' ? o.status : 'info';
/** Error text key for a failed submit. */
export const insErrorKey = (o: InsResult | null | undefined): 'wait' | 'err' | 'net' => (o?.error === 'wait' ? 'wait' : o?.error === 'invalid' ? 'err' : 'net');

type FetchLike = (url: string, init: { method: string; body: string; headers?: Record<string, string> }) => Promise<{ json(): Promise<unknown> }>;
export async function postIns(endpoint: string, body: unknown, f: FetchLike = fetch as unknown as FetchLike): Promise<InsResult> {
  // text/plain like the website (an Apps Script web app reads e.postData.contents).
  const r = await f(endpoint, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'text/plain;charset=utf-8' } });
  return (await r.json()) as InsResult;
}
export const statusIns = (endpoint: string, ref: string, id: string, f?: FetchLike) => postIns(endpoint, { a: 'status', ref, id: digits(id) }, f);

/** WhatsApp text for "send via WhatsApp" (to the 800 hotline), without the ID number. */
export function insWhatsappText(f: InsForm, ar: boolean, branchName: string): string {
  return ar
    ? `مرحباً، أرغب بالتحقق من تغطية تأميني للنظارات\nالاسم: ${f.name.trim()}\nالجوال: ${digits(f.mobile)}\nشركة التأمين: ${f.insurer.trim()}\nالفرع: ${branchName}`
    : `Hello, I would like to check my eyewear insurance cover\nName: ${f.name.trim()}\nMobile: ${digits(f.mobile)}\nInsurer: ${f.insurer.trim()}\nBranch: ${branchName}`;
}

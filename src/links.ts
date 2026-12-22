import { Linking, Platform } from 'react-native';
import type { Branch } from './branches';
import { CONTACT } from './config';

export const waUrl = (text?: string) => `https://wa.me/${CONTACT.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

/** Calls the branch, or the hotline when the branch has no own number. */
export const callBranch = (b: Pick<Branch, 'tel'>) => Linking.openURL(`tel:${b.tel || CONTACT.hotline}`);
export const callHotline = () => Linking.openURL(`tel:${CONTACT.hotline}`);
export const directions = (b: Pick<Branch, 'lat' | 'lng'>) =>
  !Number.isFinite(b.lat) || !Number.isFinite(b.lng) ? Promise.resolve() : Linking.openURL(Platform.OS === 'ios'
    ? `https://maps.apple.com/?daddr=${b.lat},${b.lng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`);
const MAP_HOSTS = ['maps.google.com', 'maps.app.goo.gl', 'maps.apple.com', 'waze.com', 'www.waze.com', 'ul.waze.com'];
/** True only for https links to a known map service (the branches file is remote, so never open arbitrary URLs). */
export function isSafeMapUrl(raw: string | undefined | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const m = /^https:\/\/([^/?#@:]+)(?::443)?(\/[^?#]*)?([?#].*)?$/i.exec(raw.trim());
  if (!m) return false;
  const host = m[1].toLowerCase();
  const path = m[2] ?? '/';
  if (MAP_HOSTS.includes(host)) return true;
  if ((host === 'google.com' || host === 'www.google.com' || /^(www\.)?google\.com\.sa$/.test(host)) && /^\/maps(\/|$)/.test(path)) return true;
  if (host === 'goo.gl' && /^\/maps(\/|$)/.test(path)) return true;
  return false;
}
/** Opens the branch's Google Maps place (reviews, photos) when the link is a trusted map URL, else directions. */
export const openPlace = (b: Pick<Branch, 'lat' | 'lng' | 'maps'>) => (isSafeMapUrl(b.maps) ? Linking.openURL(b.maps.trim()) : directions(b));
/** WhatsApp chat with our AI assistant on the hotline number, text prefilled. */
export const whatsapp = (text: string) => Linking.openURL(waUrl(text));
export const emailUs = (subject?: string) =>
  Linking.openURL(`mailto:${CONTACT.email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`);

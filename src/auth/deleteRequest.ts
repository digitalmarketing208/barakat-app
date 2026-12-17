/** Account deletion request: Shopify has no deletion mutation, so the request goes to support by email, else WhatsApp. */
export type DeleteRoute = { channel: 'email'; url: string } | { channel: 'whatsapp'; message: string };
export function buildDeleteRoute(privacyEmail: string | undefined, subject: string, message: string): DeleteRoute {
  if (privacyEmail) return { channel: 'email', url: `mailto:${privacyEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}` };
  return { channel: 'whatsapp', message };
}

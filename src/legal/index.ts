export { default as LegalScreen } from './LegalScreen';
export { ConsentScreen } from './ConsentScreen';
export { LegalContent, legalTitle } from './LegalContent';
export { LEGAL_DOCS, LEGAL_VERSION, LEGAL_HOTLINE, LEGAL_HOTLINE_LINK } from './docs';
export type { LegalDocId, LegalText, LegalSection } from './docs';
export { useConsent, readConsent, saveConsent, setMarketingConsent, clearConsent, isCurrent, CONSENT_KEY } from './consent';
export type { Consent } from './consent';

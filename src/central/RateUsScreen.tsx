// Rate us: intro, then barakatoptical.com.sa/pages/rate-us (lang-aware, ?b=branch) in the secure browser.
// Not a route yet; SupportScreen opens the page directly. Register as 'RateUs' if a dedicated screen is wanted.
import React from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useI18n } from '../i18n';
import { openRateUs } from './actions';
import { WebIntro } from './WebIntro';
import { useC } from './strings';

export type RateUsParams = { branch?: string } | undefined;

export default function RateUsScreen() {
  const nav = useNavigation();
  const branch = ((useRoute().params ?? {}) as NonNullable<RateUsParams>).branch;
  const { lang } = useI18n();
  const c = useC();
  return (
    <WebIntro title={c('rateTitle')} icon="star-outline" heading={c('rateIntroTitle')} intro={c('rateIntro')}
      points={[c('rate1'), c('rate2')]} cta={c('rateOpen')} note={c('pageNote')}
      onOpen={() => { openRateUs(lang, branch); }} onBack={() => nav.goBack()} />
  );
}

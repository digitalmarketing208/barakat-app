// Insurance cover check: intro, then barakatoptical.com.sa/pages/insurance-check (lang-aware, ?b=branch) in the secure browser.
import React from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useI18n } from '../i18n';
import { openInsurance } from './actions';
import { WebIntro } from './WebIntro';
import { useC } from './strings';

/** `branch` (shop code) is optional and not yet in RootParams['Insurance']. */
export type InsuranceParams = { branch?: string } | undefined;

export default function InsuranceScreen() {
  const nav = useNavigation();
  const branch = ((useRoute().params ?? {}) as NonNullable<InsuranceParams>).branch;
  const { lang } = useI18n();
  const c = useC();
  return (
    <WebIntro title={c('insTitle')} icon="shield-checkmark-outline" heading={c('insIntroTitle')} intro={c('insIntro')}
      points={[c('ins1'), c('ins2'), c('ins3')]} cta={c('insOpen')} note={c('pageNote')}
      onOpen={() => { openInsurance(lang, branch); }} onBack={() => nav.goBack()} />
  );
}

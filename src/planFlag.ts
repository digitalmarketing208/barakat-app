/** Paid Plus / Max plans are hidden on iOS unless EXPO_PUBLIC_IOS_PLANS=1 (Apple in-app purchase rules). Pure so it is testable. */
export const plansVisible = (os: string, iosFlag?: string): boolean => os !== 'ios' || iosFlag === '1';

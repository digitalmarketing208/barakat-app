// Lens refill reminder (9.3): when a contact-lens order is handed to checkout, schedule one local notification
// (pack days minus 5). Reads the `_supply_days` cart line attribute written by the product page. Only with
// notification permission already granted; never prompts at the moment of checkout.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Lang } from '../../i18n';
import { hasPermission } from '../../account/reminders';
import { CS } from '../../cart/strings';
import { refillDate, supplyDays, type LineLike } from './refillMath';

const ID = 'lens-refill';

/** Schedules (replacing any earlier one) the refill reminder for these cart lines. Resolves true when scheduled. */
export async function scheduleLensRefill(lines: LineLike[], lang: Lang): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const when = refillDate(supplyDays(lines));
  if (!when) return false;
  try {
    if (!(await hasPermission())) return false;
    await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: ID,
      content: { title: CS[lang].refillT, body: CS[lang].refillB, data: { screen: 'Shop' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
    return true;
  } catch {
    return false;
  }
}

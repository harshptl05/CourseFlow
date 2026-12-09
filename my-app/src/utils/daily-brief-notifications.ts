import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const DAILY_BRIEF_NOTIFICATION_TYPE = 'daily-brief';
const DAILY_BRIEF_CHANNEL_ID = 'daily-brief';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function parseBriefTime(timeStr: string): { hour: number; minute: number } | null {
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;

  let hour = Number.parseInt(match[1], 10);
  const minute = Number.parseInt(match[2], 10);
  const period = match[3].toUpperCase();

  if (hour < 1 || hour > 12 || minute < 0 || minute > 59) return null;
  if (period === 'AM') {
    hour = hour === 12 ? 0 : hour;
  } else {
    hour = hour === 12 ? 12 : hour + 12;
  }

  return { hour, minute };
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(DAILY_BRIEF_CHANNEL_ID, {
      name: 'Daily Brief',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === 'granted') return true;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === 'granted';
}

export async function syncDailyBriefNotification({
  enabled,
  time,
  alertsEnabled,
}: {
  enabled: boolean;
  time: string;
  alertsEnabled: boolean;
}): Promise<{ scheduled: boolean; permissionDenied?: boolean }> {
  if (Platform.OS === 'web') {
    return { scheduled: false };
  }

  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing
      .filter((item) => item.content.data?.type === DAILY_BRIEF_NOTIFICATION_TYPE)
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );

  if (!enabled || !alertsEnabled) {
    return { scheduled: false };
  }

  const granted = await ensureNotificationPermissions();
  if (!granted) {
    return { scheduled: false, permissionDenied: true };
  }

  const parsed = parseBriefTime(time);
  if (!parsed) {
    return { scheduled: false };
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'CourseFlow Daily Brief',
      body: 'Your daily curated readings for your courses are ready.',
      data: { type: DAILY_BRIEF_NOTIFICATION_TYPE, route: '/notifications' },
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: parsed.hour,
      minute: parsed.minute,
      ...(Platform.OS === 'android' ? { channelId: DAILY_BRIEF_CHANNEL_ID } : {}),
    },
  });

  return { scheduled: true };
}

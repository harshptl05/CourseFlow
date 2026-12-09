import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { LibreBaskerville_400Regular } from '@expo-google-fonts/libre-baskerville/400Regular';
import { useFonts } from 'expo-font';
import {
  DefaultTheme,
  Stack,
  ThemeProvider,
  useRootNavigationState,
  useRouter,
  useSegments,
} from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { Colors } from '@/constants/theme';
import { SavedProvider } from '@/context/SavedContext';
import { useCourseFlowDB } from '@/db/store';
import { syncDailyBriefNotification } from '@/utils/daily-brief-notifications';

SplashScreen.preventAutoHideAsync();

const CourseFlowTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: Colors.bg,
    card: Colors.bg,
    text: Colors.ink,
    primary: Colors.primary,
    border: Colors.border,
  },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    LibreBaskerville_400Regular,
  });

  const { userProfile, dailyBriefEnabled, dailyBriefTime, notificationPrefs } = useCourseFlowDB();
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    if (!fontsLoaded && !fontError) return;
    if (!navigationState?.key) return;

    const inAuthScreen = segments[0] === 'auth';

    if (!userProfile.isSignedIn && !inAuthScreen) {
      router.replace('/auth');
    } else if (userProfile.isSignedIn && inAuthScreen) {
      router.replace('/');
    }
  }, [userProfile.isSignedIn, segments, fontsLoaded, fontError, navigationState?.key]);

  useEffect(() => {
    if (!userProfile.isSignedIn) return;

    syncDailyBriefNotification({
      enabled: dailyBriefEnabled,
      time: dailyBriefTime,
      alertsEnabled: notificationPrefs.dailyBriefAlerts,
    }).catch(() => {});
  }, [
    userProfile.isSignedIn,
    dailyBriefEnabled,
    dailyBriefTime,
    notificationPrefs.dailyBriefAlerts,
  ]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const route = response.notification.request.content.data?.route;
      if (route === '/notifications') {
        router.push('/notifications');
      }
    });

    return () => subscription.remove();
  }, [router]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ThemeProvider value={CourseFlowTheme}>
      <SavedProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, animation: 'none' }} />
      </SavedProvider>
    </ThemeProvider>
  );
}
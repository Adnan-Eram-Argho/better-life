/** মূল কাঠামো: ফন্ট, ডেটা, থিম, নোটিফিকেশন ট্যাপ। */
import React, { useEffect } from 'react';
import { router, Stack, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { BalooDa2_600SemiBold, BalooDa2_700Bold } from '@expo-google-fonts/baloo-da-2';
import { HindSiliguri_400Regular, HindSiliguri_500Medium, HindSiliguri_600SemiBold } from '@expo-google-fonts/hind-siliguri';
import { StoreProvider, useStore } from '../src/storage/store';
import { ThemeProvider, usePalette } from '../src/ui/theme';
import { GlyphLights } from '../src/ui/components/GlyphLights';
import { listenForTaps, setupNotificationHandler } from '../src/notifications/scheduler';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
setupNotificationHandler();

function Screens() {
  const c = usePalette();
  const { data } = useStore();
  const ready = data != null;
  const navReady = useRootNavigationState()?.key != null;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  useEffect(() => {
    if (!ready || !navReady) return;
    // t যোগ করা হয় যাতে একই লিংকে দ্বিতীয়বার ট্যাপও কাজ করে
    return listenForTaps((url) => router.navigate(`${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}` as never));
  }, [ready, navReady]);

  return (
    <>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <GlyphLights />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="setup" options={{ gestureEnabled: false }} />
        <Stack.Screen name="checkin" options={{ animation: 'fade_from_bottom' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    BalooDa2__SemiBold: BalooDa2_600SemiBold,
    BalooDa2__Bold: BalooDa2_700Bold,
    HindSiliguri__Regular: HindSiliguri_400Regular,
    HindSiliguri__Medium: HindSiliguri_500Medium,
    HindSiliguri__SemiBold: HindSiliguri_600SemiBold,
  });
  if (!loaded && !error) return null;
  return (
    <StoreProvider>
      <ThemeProvider>
        <Screens />
      </ThemeProvider>
    </StoreProvider>
  );
}

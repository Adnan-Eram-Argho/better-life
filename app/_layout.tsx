/**
 * app/_layout.tsx — root layout: ফন্ট, স্টোর, নোটিফিকেশন handler, deep-link।
 */

import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  BalooDa2_400Regular,
  BalooDa2_500Medium,
  BalooDa2_600SemiBold,
  BalooDa2_700Bold,
} from '@expo-google-fonts/baloo-da-2';
import {
  HindSiliguri_300Light,
  HindSiliguri_400Regular,
  HindSiliguri_500Medium,
  HindSiliguri_600SemiBold,
  HindSiliguri_700Bold,
} from '@expo-google-fonts/hind-siliguri';
import { NotoSansBengali_400Regular } from '@expo-google-fonts/noto-sans-bengali';
import { StoreProvider } from '../src/storage/store';
import { setupNotificationHandler, setupNotificationResponseListener } from '../src/notifications/scheduler';
import { colors } from '../src/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    BalooDa2__Regular: BalooDa2_400Regular,
    BalooDa2__Medium: BalooDa2_500Medium,
    BalooDa2__SemiBold: BalooDa2_600SemiBold,
    BalooDa2__Bold: BalooDa2_700Bold,
    HindSiliguri__Regular: HindSiliguri_400Regular,
    HindSiliguri__Medium: HindSiliguri_500Medium,
    HindSiliguri__SemiBold: HindSiliguri_600SemiBold,
    HindSiliguri__Bold: HindSiliguri_700Bold,
    NotoSansBengali__Regular: NotoSansBengali_400Regular,
  });
  const [handlerReady, setHandlerReady] = useState(false);
  const router = useRouter();

  // নোটিফিকেশন ট্যাপে deep-link (dhankhet://checkin?session=...)
  useEffect(() => {
    setupNotificationHandler();
    const unsub = setupNotificationResponseListener((url) => {
      if (url.startsWith('/')) {
        router.push(url as never);
      } else if (url.startsWith('dhankhet://')) {
        const path = url.replace('dhankhet://', '');
        router.push(`/${path}` as never);
      }
    });
    setHandlerReady(true);
    return unsub;
  }, [router]);

  useEffect(() => {
    if (fontsLoaded && handlerReady) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsLoaded, handlerReady]);

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: '#2E2440', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.gold} />
      </View>
    );
  }

  return (
    <StoreProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#16211C' },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="checkin" options={{ presentation: 'modal' }} />
        <Stack.Screen name="goal-edit" options={{ presentation: 'modal' }} />
      </Stack>
    </StoreProvider>
  );
}

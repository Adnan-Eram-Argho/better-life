/**
 * src/ui/theme.tsx — রং ও মাপ। দিনের আলোয় উজ্জ্বল, সন্ধ্যা নামলে গাঢ়।
 */

import React, { createContext, useContext, useMemo } from 'react';
import { skyForNow } from '../logic/sky';
import { deviceTz, useNow } from '../storage/store';

export interface Palette {
  dark: boolean;
  bg: string;
  card: string;
  sunken: string;
  line: string;
  ink: string;
  sub: string;
  primary: string;
  primaryDeep: string;
  onPrimary: string;
  gold: string;
  goldDeep: string;
  goldSoft: string;
  onGold: string;
}

const day: Palette = {
  dark: false,
  bg: '#EEF1FB',
  card: '#FFFFFF',
  sunken: '#DFE5F6',
  line: '#CDD6EE',
  ink: '#17234A',
  sub: '#55628A',
  primary: '#4254C5',
  primaryDeep: '#2C3A94',
  onPrimary: '#FFFFFF',
  gold: '#F2AE1C',
  goldDeep: '#B87A00',
  goldSoft: '#FCEFCB',
  onGold: '#3A2700',
};

const night: Palette = {
  dark: true,
  bg: '#0F1630',
  card: '#1A2345',
  sunken: '#0A1024',
  line: '#2D3965',
  ink: '#F0F2FF',
  sub: '#A8B3DA',
  primary: '#93A5FF',
  primaryDeep: '#5367D6',
  onPrimary: '#0C1538',
  gold: '#FFC94D',
  goldDeep: '#FFD77A',
  goldSoft: '#3B3420',
  onGold: '#3A2700',
};

export const fonts = {
  headingMedium: 'BalooDa2__SemiBold',
  heading: 'BalooDa2__Bold',
  body: 'HindSiliguri__Regular',
  bodyMedium: 'HindSiliguri__Medium',
  bodyBold: 'HindSiliguri__SemiBold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;
export const spring = { damping: 16, stiffness: 190, mass: 0.8 } as const;

const Ctx = createContext<Palette>(day);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const now = useNow(60_000);
  const isNight = skyForNow(now, deviceTz()).isNight;
  const value = useMemo(() => (isNight ? night : day), [isNight]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const usePalette = () => useContext(Ctx);

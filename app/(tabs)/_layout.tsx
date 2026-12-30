import React from 'react';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useStore } from '../../src/storage/store';
import { fonts, usePalette } from '../../src/ui/theme';
import { Icon, type IconName } from '../../src/ui/components/Icon';

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ color }: { color: unknown }) => <Icon name={icon} color={String(color)} />,
});

export default function TabsLayout() {
  const c = usePalette();
  const { data } = useStore();
  if (!data) return null;
  if (data.settings.dailyTargetMin == null) return <Redirect href="/setup" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.sub,
        tabBarStyle: { backgroundColor: c.card, borderTopWidth: 0, elevation: 0 },
        tabBarLabelStyle: { fontFamily: fonts.bodyBold, fontSize: 12, lineHeight: 18 },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={tab('আজ', 'home')} />
      <Tabs.Screen name="tasks" options={tab('কাজ', 'list')} />
      <Tabs.Screen name="progress" options={tab('অগ্রগতি', 'chart')} />
    </Tabs>
  );
}

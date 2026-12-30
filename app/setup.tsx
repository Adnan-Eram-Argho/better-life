/** প্রথমবার: দিনে কতক্ষণ, কী কাজ, কখন ডাকব। তিনটা ছোট ধাপ। */
import React, { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { skyForMinutes } from '../src/logic/sky';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deviceTz, useStore } from '../src/storage/store';
import { Button, Stepper } from '../src/ui/components/kit';
import { MiniPic } from '../src/ui/components/Mini';
import { Scene } from '../src/ui/components/Scene';
import { StartTimes } from '../src/ui/components/StartTimes';
import { Txt } from '../src/ui/components/Txt';
import { fonts, radius, space, usePalette } from '../src/ui/theme';
import { requestPermissions } from '../src/notifications/permissions';
import { formatDurationBn } from '../src/logic/bn';
import { localMinutesOfDay } from '../src/logic/session';

export default function Setup() {
  const { data, actions } = useStore();
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const hasTask = !!data?.goals.some((g) => g.type === 'TIMER' && g.archivedAt == null);
  const [step, setStep] = useState(0);
  const [minutes, setMinutes] = useState(240);
  const [title, setTitle] = useState('');
  const [times, setTimes] = useState([9 * 60, 15 * 60, 20 * 60]);
  if (!data) return null;

  const steps = hasTask ? ['time', 'when'] : ['time', 'what', 'when'];
  const cur = steps[step];

  const next = async () => {
    if (step < steps.length - 1) return setStep(step + 1);
    const now = Date.now();
    if (!hasTask) {
      actions.addGoal({
        id: `g-${now}`,
        title: title.trim() || 'পড়াশোনা',
        type: 'TIMER',
        target: 60,
        plantType: 'paddy',
        activeFrom: now,
        archivedAt: null,
      });
    }
    await requestPermissions().catch(() => undefined);
    // পারমিশনের পরে সেটিংস রাখলে একবারেই সব ডাক বসে যায়
    actions.setSettings({ dailyTargetMin: minutes, startTimes: times });
    router.replace('/');
  };

  const sceneH = Math.min(320, height * 0.38);
  const minute = localMinutesOfDay(Date.now(), deviceTz());
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={skyForMinutes(minute).name === 'noon' ? 'dark' : 'light'} />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <Scene minute={minute} width={width} height={sceneH} still={data.settings.lowAnimation}>
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 18, alignItems: 'center' }}>
            <MiniPic mood={(['hungry', 'happy', 'pet'] as const)[step]} size={sceneH * 0.78} />
          </View>
        </Scene>
        <View style={[styles.sheet, { backgroundColor: c.bg, paddingBottom: insets.bottom + space.xl }]}>
          {cur === 'time' ? (
            <>
              <Txt kind="title" center>
                দিনে কতক্ষণ কাজ করতে চাও?
              </Txt>
              <View style={{ alignItems: 'center' }}>
                <Stepper label="দিনের সময়" value={minutes} onChange={setMinutes} step={30} min={30} max={720} big format={(v) => formatDurationBn(v * 60_000).replace('ঘ', 'ঘণ্টা').replace('মি', 'মিনিট')} />
              </View>
              <Txt dim center>
                এ হলো মিনি। প্রতি ২৫ মিনিট কাজে সে একটা মাছ পায়, আর কোনোভাবে না। সময়টা পরে যখন খুশি বদলাতে পারবে।
              </Txt>
            </>
          ) : cur === 'what' ? (
            <>
              <Txt kind="title" center>
                কী নিয়ে বসবে?
              </Txt>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="যেমন: ডেটা সায়েন্স"
                placeholderTextColor={c.sub}
                maxLength={60}
                accessibilityLabel="কাজের নাম"
                style={[styles.input, { backgroundColor: c.card, color: c.ink }]}
              />
              <Txt dim center>
                পরে আরও কাজ যোগ করা যাবে।
              </Txt>
            </>
          ) : (
            <>
              <Txt kind="title" center>
                কখন ডাকব?
              </Txt>
              <Txt dim center>
                আগে থেকে ঠিক করা সময়ে বসা সহজ। না বসলে একটু পরে আবার ডাকব।
              </Txt>
              <StartTimes value={times} onChange={setTimes} />
            </>
          )}
          <View style={{ flex: 1 }} />
          {step > 0 ? <Button label="আগেরটা" tone="quiet" onPress={() => setStep(step - 1)} /> : null}
          <Button label={step < steps.length - 1 ? 'এরপর' : 'শুরু করি'} size="lg" onPress={() => void next()} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flexGrow: 1, marginTop: -22, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: space.xl, gap: space.lg },
  input: { borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: 14, fontFamily: fonts.bodyMedium, fontSize: 18 },
});

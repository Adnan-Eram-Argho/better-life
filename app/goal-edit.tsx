/**
 * app/goal-edit.tsx — নতুন গোল বানানো (modal): ধরন, লক্ষ্য, গাছ, সময়-জানালা।
 */

import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../src/storage/store';
import { BigButton } from '../src/ui/components/BigButton';
import { Banner, Card, Chip, IconButton, Stepper } from '../src/ui/components/common';
import { BnText } from '../src/ui/components/BnText';
import { colors, spacing } from '../src/ui/theme';
import {
  GOAL_TYPE_LABELS,
  PLANT_LABELS,
  validateGoalInput,
} from '../src/logic/progress';
import { canAddGoal } from '../src/logic/progress';
import type { GoalType, PlantType, Goal } from '../src/logic/types';
import { formatTimeBn } from '../src/logic/bn';

const TIME_PRESETS = [
  { label: 'সকাল ৬:৩০-এর আগে ওঠা', start: 0, end: 6 * 60 + 30 },
  { label: 'রাত ১১টার আগে ঘুম', start: 20 * 60, end: 23 * 60 },
  { label: 'দুপুরের রোজা-নামাজ', start: 12 * 60 + 30, end: 14 * 60 },
];

export default function GoalEditScreen() {
  const { data, tz, todayKey, mutate, refreshReminders } = useStore();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<GoalType>('TIMER');
  const [target, setTarget] = useState(60);
  const [plantType, setPlantType] = useState<PlantType>('paddy');
  const [windowStart, setWindowStart] = useState<number | null>(null);
  const [windowEnd, setWindowEnd] = useState<number | null>(null);

  const allowAdd = useMemo(() => (data ? canAddGoal(data, todayKey, tz) : false), [data, todayKey, tz]);

  if (!data) return <View style={styles.wrap} />;

  const handleSave = async () => {
    const input = {
      title,
      type,
      target: type === 'DAILY_CHECK' ? 1 : target,
      plantType,
      windowStartMin: type === 'DAILY_CHECK' ? windowStart : null,
      windowEndMin: type === 'DAILY_CHECK' ? windowEnd : null,
    };
    const err = validateGoalInput(input, data, todayKey, tz);
    if (err) {
      Alert.alert('একটু দেখে নাও', err);
      return;
    }
    const nowT = Date.now();
    const goal: Goal = {
      id: `g-${nowT}-${Math.floor(Math.random() * 10000)}`,
      title: title.trim(),
      type,
      target: input.target,
      plantType,
      activeFrom: nowT,
      archivedAt: null,
      windowStartMin: input.windowStartMin ?? null,
      windowEndMin: input.windowEndMin ?? null,
    };
    await mutate((d) => ({ ...d, goals: [...d.goals, goal] }));
    void refreshReminders();
    router.back();
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 14 }]}>
      <View style={styles.header}>
        <IconButton label="← বন্ধ" onPress={() => router.back()} size={44} />
        <BnText variant="h2" weight="bold" color={colors.cream}>
          নতুন গোল
        </BnText>
        <View style={{ width: 44 }} />
      </View>

      {!allowAdd && <Banner text="সক্রিয় গোল সর্বোচ্চ ৬টা — আগে কিছু সরাও।" kind="warn" />}

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}>
        <Card style={styles.card}>
          <BnText variant="label" color={colors.creamDim}>
            গোলের নাম
          </BnText>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="যেমন: ডেটা সায়েন্স পড়া"
            placeholderTextColor={colors.whiteA35}
            maxLength={60}
          />
        </Card>

        <Card style={styles.card}>
          <BnText variant="label" color={colors.creamDim}>
            ধরন
          </BnText>
          <View style={styles.row}>
            {(Object.keys(GOAL_TYPE_LABELS) as GoalType[]).map((t) => (
              <Chip key={t} text={GOAL_TYPE_LABELS[t]} active={type === t} onPress={() => setType(t)} />
            ))}
          </View>

          {type === 'TIMER' && (
            <View style={{ marginTop: 8 }}>
              <BnText variant="label" color={colors.creamDim}>
                দিনের লক্ষ্য (মিনিট)
              </BnText>
              <Stepper value={target} onChange={setTarget} step={15} min={5} max={720} suffix="মিনিট" />
              <BnText variant="label" color={colors.whiteA35}>
                যেমন: ১৮০ মিনিট = ৩ ঘণ্টা
              </BnText>
            </View>
          )}
          {type === 'COUNT' && (
            <View style={{ marginTop: 8 }}>
              <BnText variant="label" color={colors.creamDim}>
                দিনে কতবার (যেমন ৮ গ্লাস পানি)
              </BnText>
              <Stepper value={target} onChange={setTarget} step={1} min={1} max={99} suffix="বার" />
            </View>
          )}
          {type === 'DAILY_CHECK' && (
            <View style={{ marginTop: 8, gap: 6 }}>
              <BnText variant="label" color={colors.creamDim}>
                ঐচ্ছিক সময়-জানালা (না দিলে সারাদিন)
              </BnText>
              {TIME_PRESETS.map((p) => (
                <Chip
                  key={p.label}
                  text={`${p.label} (${formatTimeBn(p.start)}–${formatTimeBn(p.end)})`}
                  active={windowStart === p.start && windowEnd === p.end}
                  onPress={() => {
                    if (windowStart === p.start) {
                      setWindowStart(null);
                      setWindowEnd(null);
                    } else {
                      setWindowStart(p.start);
                      setWindowEnd(p.end);
                    }
                  }}
                />
              ))}
            </View>
          )}
        </Card>

        <Card style={styles.card}>
          <BnText variant="label" color={colors.creamDim}>
            এই গোলের গাছ
          </BnText>
          <View style={styles.row}>
            {(Object.keys(PLANT_LABELS) as PlantType[]).map((p) => (
              <Chip key={p} text={PLANT_LABELS[p]} active={plantType === p} onPress={() => setPlantType(p)} />
            ))}
          </View>
          <BnText variant="label" color={colors.whiteA35}>
            প্রতি যাচাইকৃত ২৫ মিনিটে গাছ এক ধাপ বাড়ে: বীজতলা → চারা → কুশি → থোড় → শীষ → সোনালি।
          </BnText>
        </Card>

        <BigButton
          label="গোল বানাও"
          kind="start"
          disabled={!allowAdd}
          onPress={handleSave}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#16211C' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
  },
  scroll: { paddingHorizontal: spacing.lg, gap: 10 },
  card: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 0 },
  input: {
    borderWidth: 1,
    borderColor: colors.whiteA20,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    color: colors.cream,
    fontSize: 17,
    fontFamily: 'HindSiliguri__Regular',
    lineHeight: 26,
  },
});

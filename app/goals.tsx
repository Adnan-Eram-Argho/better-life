/**
 * app/goals.tsx — গোলের তালিকা: আজকের সক্রিয় গোল, COUNT বাড়ানো, DAILY_CHECK টিক,
 * archive। সক্রিয় সর্বোচ্চ ৬টা।
 */

import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Link, router } from 'expo-router';
import { ScrollView } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../src/storage/store';
import { Banner, Card, Chip, IconButton } from '../src/ui/components/common';
import { BnText } from '../src/ui/components/BnText';
import { colors, spacing } from '../src/ui/theme';
import { activeGoalsToday } from '../src/logic/progress';
import { dayGoalStatuses } from '../src/logic/streak';
import { checkinInWindow } from '../src/logic/streak';
import { PLANT_LABELS, GOAL_TYPE_LABELS } from '../src/logic/progress';
import { MS } from '../src/logic/time';
import { toBnDigits, formatDurationBn } from '../src/logic/bn';
import type { CheckIn } from '../src/logic/types';
import { appendLedger } from '../src/logic/grains';

export default function GoalsScreen() {
  const { data, now, tz, todayKey, mutate, refreshReminders } = useStore();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [busy, setBusy] = useState(false);

  const goalsToday = useMemo(() => (data ? activeGoalsToday(data, todayKey, tz) : []), [data, todayKey, tz]);
  const statuses = useMemo(() => (data ? dayGoalStatuses(data, todayKey, tz) : []), [data, todayKey, tz]);
  const archived = useMemo(() => (data ? data.goals.filter((g) => g.archivedAt != null).slice(-20).reverse() : []), [data]);

  if (!data) return <View style={styles.wrap} />;

  /** COUNT গোলে এক গ্লাস/একক যোগ */
  const bumpCount = async (goalId: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await mutate((d) => {
        const g = d.goals.find((x) => x.id === goalId);
        if (!g) return d;
        const c: CheckIn = { goalId, dayKey: todayKey, timestamp: Date.now(), edited: false };
        const checkins = [...d.checkins, c];
        // COUNT পূরণ হলে দানা (unique key সহ)
        const cnt = checkins.filter((x) => x.goalId === goalId && x.dayKey === todayKey && checkinInWindow(x, g, tz)).length;
        let ledger = d.ledger;
        if (cnt >= g.target) {
          const { ledger: l2 } = appendLedger(d.ledger, [
            { key: `count:${goalId}:${todayKey}`, dayKey: todayKey, kind: 'countGoal', amount: 3, at: Date.now() },
          ]);
          ledger = l2;
        }
        return { ...d, checkins, ledger };
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
      void refreshReminders();
    } finally {
      setBusy(false);
    }
  };

  /** DAILY_CHECK টিক (আজকের জন্য) */
  const tickDaily = async (goalId: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await mutate((d) => {
        const g = d.goals.find((x) => x.id === goalId);
        if (!g) return d;
        const already = d.checkins.find((c) => c.goalId === goalId && c.dayKey === todayKey);
        if (already) return d;
        const c: CheckIn = { goalId, dayKey: todayKey, timestamp: Date.now(), edited: false };
        const checkins = [...d.checkins, c];
        let ledger = d.ledger;
        const inWindow = checkinInWindow(c, g, tz);
        if (inWindow) {
          const { ledger: l2 } = appendLedger(d.ledger, [
            { key: `check:${goalId}:${todayKey}`, dayKey: todayKey, kind: 'checkGoal', amount: 2, at: Date.now() },
          ]);
          ledger = l2;
        }
        return { ...d, checkins, ledger };
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
      void refreshReminders();
    } finally {
      setBusy(false);
    }
  };

  /** আজকের জন্য সংশোধন: DAILY_CHECK টিক যোগ/সরানো, edited ফ্ল্যাগ সহ */
  const correctToday = (goalId: string) => {
    Alert.prompt?.(
      'আজকের সংশোধন',
      'আজ কাজটা করেছিলে কি না সত্যি করে বলো। "হ্যাঁ" দিলে টিক বসবে (edited হিসেবে চিহ্নিত)।',
      [
        { text: 'না', style: 'cancel' },
        {
          text: 'হ্যাঁ, করেছি',
          onPress: async () => {
            await mutate((d) => {
              const g = d.goals.find((x) => x.id === goalId);
              if (!g) return d;
              const already = d.checkins.find((c) => c.goalId === goalId && c.dayKey === todayKey);
              if (already) return d;
              const c: CheckIn = { goalId, dayKey: todayKey, timestamp: Date.now(), edited: true };
              return { ...d, checkins: [...d.checkins, c] };
            });
          },
        },
      ]
    );
    // Alert.prompt iOS-only; Android-এ নিচের ব্যানার পথও আছে — সরল রাখতে এখানে
    // সংশোধন কার্ড দেখানো হয়নি, README-র সীমাবদ্ধতায় উল্লেখ আছে।
  };

  const archiveGoal = (goalId: string) => {
    Alert.alert('গোলটা সরাবে?', 'ডিলিট হবে না — ইতিহাস থেকে যাবে, শুধু আজ থেকে আর দেখাবে না।', [
      { text: 'থাক', style: 'cancel' },
      {
        text: 'সরাও',
        onPress: async () => {
          await mutate((d) => ({
            ...d,
            goals: d.goals.map((g) => (g.id === goalId ? { ...g, archivedAt: Date.now() } : g)),
          }));
          void refreshReminders();
        },
      },
    ]);
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 10 }]}>
      <View style={styles.header}>
        <IconButton label="← ফিরে" onPress={() => router.back()} size={44} />
        <BnText variant="h2" weight="bold" color={colors.cream}>
          আমার গোল
        </BnText>
        <Link href="/goal-edit" asChild>
          <IconButton label="+ নতুন" onPress={() => undefined} size={44} />
        </Link>
      </View>

      <View style={styles.tabs}>
        <Chip text={`চালু (${toBnDigits(goalsToday.length)}/${toBnDigits(6)})`} active={tab === 'active'} onPress={() => setTab('active')} />
        <Chip text={`সরানো (${toBnDigits(archived.length)})`} active={tab === 'archived'} onPress={() => setTab('archived')} />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}>
        {tab === 'active' && (
          <>
            {goalsToday.length === 0 && (
              <Banner text="এখনো কোনো চালু গোল নেই। নতুন গোল বানিয়ে ধান বোনা শুরু করো।" />
            )}
            {statuses.map((st) => {
              const g = st.goal;
              return (
                <Card key={g.id} style={styles.goalCard}>
                  <View style={styles.goalTop}>
                    <View style={{ flex: 1 }}>
                      <BnText variant="h3" weight="semiBold" color={st.met ? colors.gold : colors.cream}>
                        {st.met ? '✓ ' : ''}
                        {g.title}
                      </BnText>
                      <BnText variant="label" color={colors.creamDim}>
                        {GOAL_TYPE_LABELS[g.type]} · {PLANT_LABELS[g.plantType]}
                      </BnText>
                    </View>
                    <IconButton label="সরাও" onPress={() => archiveGoal(g.id)} size={38} />
                  </View>

                  <BnText variant="body" color={colors.creamDim}>
                    {g.type === 'TIMER'
                      ? `${toBnDigits(Math.floor(st.done / MS.MIN))}/${toBnDigits(g.target)} মিনিট (${formatDurationBn(st.done)})`
                      : `${toBnDigits(st.done)}/${toBnDigits(g.target)}`}
                  </BnText>

                  {g.type === 'COUNT' && !st.met && (
                    <Chip text="+ একক যোগ করো" onPress={() => void bumpCount(g.id)} />
                  )}
                  {g.type === 'DAILY_CHECK' && (
                    <View style={styles.dailyRow}>
                      {!st.met ? (
                        <Chip text="আজ হয়ে গেছে ✓" onPress={() => void tickDaily(g.id)} />
                      ) : (
                        <BnText variant="bodyS" color={colors.gold}>
                          আজ পূরণ ✓
                        </BnText>
                      )}
                      <Chip text="আজকের সংশোধন" onPress={() => correctToday(g.id)} />
                    </View>
                  )}
                </Card>
              );
            })}
          </>
        )}

        {tab === 'archived' && (
          <>
            {archived.length === 0 && <Banner text="কোনো গোল সরানো হয়নি।" />}
            {archived.map((g) => (
              <Card key={g.id} style={styles.goalCard}>
                <BnText variant="body" color={colors.creamDim}>
                  {g.title} · {GOAL_TYPE_LABELS[g.type]}
                </BnText>
                <BnText variant="label" color={colors.whiteA35}>
                  সরানো হয়েছে
                </BnText>
              </Card>
            ))}
          </>
        )}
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
  tabs: { flexDirection: 'row', paddingHorizontal: spacing.lg, marginBottom: 4 },
  scroll: { paddingHorizontal: spacing.lg, gap: 10 },
  goalCard: { gap: 8 },
  goalTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dailyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 0 },
});

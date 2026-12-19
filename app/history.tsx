/**
 * app/history.tsx — গত ৭ দিনের bar chart, সাপ্তাহিক মোট, সেশনের নোট,
 * ক্ষেতের ইতিহাস, আজকের রিপোর্ট শেয়ার।
 */

import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore, makeSessionActions } from '../src/storage/store';
import { Banner, Card, Chip, IconButton } from '../src/ui/components/common';
import { BnText } from '../src/ui/components/BnText';
import { WeekBarChart } from '../src/ui/components/WeekBarChart';
import { Field } from '../src/ui/components/Field';
import { colors, spacing } from '../src/ui/theme';
import { addDaysToKey, MS } from '../src/logic/time';
import { creditedMsByDay } from '../src/logic/grains';
import { formatDurationBn, formatDateBn, toBnDigits, weekdayNameBn } from '../src/logic/bn';
import { buildDailyReport } from '../src/logic/report';
import { weekHarvest } from '../src/logic/progress';
import { weekKeyOf } from '../src/logic/time';

export default function HistoryScreen() {
  const { data, now, tz, todayKey, mutate } = useStore();
  const insets = useSafeAreaInsets();
  const actions = useMemo(() => makeSessionActions(mutate), [mutate]);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');

  const last7 = useMemo(() => {
    if (!data) return [];
    const credited = creditedMsByDay(data.sessions, data.settings, tz);
    const days: Array<{ dayKey: string; ms: number; isToday?: boolean }> = [];
    for (let i = 6; i >= 0; i--) {
      const dk = addDaysToKey(todayKey, -i);
      days.push({ dayKey: dk, ms: credited.get(dk) ?? 0, isToday: i === 0 });
    }
    return days;
  }, [data, todayKey, tz]);

  const weekTotal = useMemo(() => last7.reduce((s, d) => s + d.ms, 0), [last7]);
  const harvest = useMemo(() => (data ? weekHarvest(data, weekKeyOf(todayKey)) : null), [data, todayKey]);

  const recentSessions = useMemo(() => {
    if (!data) return [];
    return [...data.sessions]
      .filter((s) => s.endedAt != null)
      .sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))
      .slice(0, 12);
  }, [data]);

  if (!data) return <View style={styles.wrap} />;

  const shareReport = async () => {
    try {
      const text = buildDailyReport(data, todayKey, tz);
      await Sharing.shareAsync(await tempFileFor(text), {
        mimeType: 'text/plain',
        dialogTitle: 'আজকের রিপোর্ট',
      }).catch(async () => {
        await Sharing.shareAsync('data:text/plain;base64,' + btoa(unescape(encodeURIComponent(text))), {
          mimeType: 'text/plain',
          dialogTitle: 'আজকের রিপোর্ট',
        });
      });
    } catch {
      Alert.alert('শেয়ার করা গেল না', 'ফোনে শেয়ার শিট খুলতে সমস্যা হলো।');
    }
  };

  const saveNote = async (sessionId: string) => {
    await actions.endSession ? undefined : undefined;
    await mutate((d) => ({
      ...d,
      sessions: d.sessions.map((s) => (s.id === sessionId ? { ...s, note: noteText.trim() || null } : s)),
    }));
    setNoteFor(null);
    setNoteText('');
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 10 }]}>
      <View style={styles.header}>
        <IconButton label="← ফিরে" onPress={() => router.back()} size={44} />
        <BnText variant="h2" weight="bold" color={colors.cream}>
          ইতিহাস
        </BnText>
        <IconButton label="শেয়ার" onPress={shareReport} size={44} />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}>
        <Card style={styles.card}>
          <BnText variant="h3" weight="semiBold" color={colors.cream}>
            গত ৭ দিন
          </BnText>
          <WeekBarChart byDay={last7} />
          <BnText variant="body" color={colors.creamDim}>
            সাপ্তাহের মোট: {formatDurationBn(weekTotal)}
          </BnText>
          {harvest && (
            <BnText variant="bodyS" color={colors.gold}>
              এই সপ্তাহের ফসল: {toBnDigits(harvest.days)} দিন পূরণ · {toBnDigits(harvest.grains)} দানা
            </BnText>
          )}
        </Card>

        <Card style={styles.card}>
          <BnText variant="h3" weight="semiBold" color={colors.cream}>
            ক্ষেতের ইতিহাস
          </BnText>
          <Field now={now} tz={tz} field={data.field} lowAnimation={data.settings.lowAnimation} height={170} />
          <BnText variant="label" color={colors.whiteA35}>
            কোন গাছ কোন দিন ফলেছে — বড় গাছ মানে বেশি যাচাইকৃত সময়।
          </BnText>
        </Card>

        <Card style={styles.card}>
          <BnText variant="h3" weight="semiBold" color={colors.cream}>
            সাম্প্রতিক সেশন
          </BnText>
          {recentSessions.length === 0 && (
            <Banner text="এখনো কোনো শেষ হওয়া সেশন নেই। প্রথম সেশন দিয়ে শুরু করো!" />
          )}
          {recentSessions.map((s) => {
            const goal = data.goals.find((g) => g.id === s.goalId);
            return (
              <View key={s.id} style={styles.sessionRow}>
                <View style={{ flex: 1 }}>
                  <BnText variant="body" color={colors.cream}>
                    {goal?.title ?? 'সেশন'}
                  </BnText>
                  <BnText variant="label" color={colors.creamDim}>
                    {formatDurationBn(s.creditedMs)}
                    {s.flags.manual ? ' · ম্যানুয়াল অংশ আছে' : ''}
                    {s.flags.capped ? ' · ৪ ঘণ্টার সীমা' : ''}
                  </BnText>
                  {s.note ? (
                    <BnText variant="bodyS" color={colors.goldSoft}>
                      📝 {s.note}
                    </BnText>
                  ) : null}
                </View>
                {s.note == null && (
                  <IconButton
                    label="নোট"
                    size={38}
                    onPress={() => {
                      setNoteFor(s.id);
                      setNoteText('');
                    }}
                  />
                )}
              </View>
            );
          })}
          {noteFor && (
            <View style={styles.noteBox}>
              <BnText variant="label" color={colors.creamDim}>
                কী করলাম? (লিখলে +১ দানা)
              </BnText>
              <TextInput
                style={styles.input}
                value={noteText}
                onChangeText={setNoteText}
                placeholder="যেমন: লিনিয়ার রিগ্রেশনের অঙ্ক ১০টা"
                placeholderTextColor={colors.whiteA35}
                multiline
              />
              <Chip text="সেভ করো" onPress={() => void saveNote(noteFor)} />
            </View>
          )}
        </Card>
      </ScrollView>
    </View>
  );
}

import { TextInput } from 'react-native';
import { File, Paths } from 'expo-file-system';

async function tempFileFor(text: string): Promise<string> {
  const file = new File(Paths.cache, 'report.txt');
  await file.write(text);
  return file.uri;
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
  scroll: { paddingHorizontal: spacing.lg, gap: 12 },
  card: { gap: 8 },
  sessionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  noteBox: { gap: 6, marginTop: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.whiteA20,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    color: colors.cream,
    fontSize: 16,
    fontFamily: 'HindSiliguri__Regular',
    lineHeight: 24,
  },
});

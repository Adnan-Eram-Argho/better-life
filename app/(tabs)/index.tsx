/** আজ: দৃশ্য, মিনি, দিনের মাছের সারি, আর একটাই বড় বাটন। */
import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, Share, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deviceTz, useAppActive, useNow, useStore, type EndSessionResult } from '../../src/storage/store';
import { Txt } from '../../src/ui/components/Txt';
import { Button, Card, Chip, IconButton, Sheet, Stepper } from '../../src/ui/components/kit';
import { FishMeter } from '../../src/ui/components/FishMeter';
import { Mini } from '../../src/ui/components/Mini';
import { Scene } from '../../src/ui/components/Scene';
import { Celebrate } from '../../src/ui/components/Celebrate';
import { CheckRow } from '../../src/ui/components/CheckRow';
import { fonts, radius, space, usePalette } from '../../src/ui/theme';
import { skyForMinutes } from '../../src/logic/sky';
import { activeGoalsToday, liveState, runningSession, todayProgress } from '../../src/logic/progress';
import { localMinutesOfDay, openCheckIn } from '../../src/logic/session';
import { pausedSince } from '../../src/logic/reminders';
import { formatClockBn, formatDurationBn, formatTimeBn, toBnDigits } from '../../src/logic/bn';
import { totalGrains } from '../../src/logic/grains';
import { catLine, catMood, mealCount } from '../../src/logic/cat';
import { addDaysToKey, MS } from '../../src/logic/time';
import { buildPromise } from '../../src/logic/report';

function KeepAwake() {
  useKeepAwake();
  return null;
}

export default function Today() {
  const { data, todayKey, harvest, restoredFromBackup, saveError, actions } = useStore();
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const focused = useIsFocused();
  const active = useAppActive();
  const session = data ? runningSession(data) : null;
  const now = useNow(session ? 1000 : 30_000);
  const params = useLocalSearchParams<{ start?: string; t?: string }>();
  const [picked, setPicked] = useState<string | null>(null);
  const [claim, setClaim] = useState<number | null>(null);
  const [result, setResult] = useState<EndSessionResult | null>(null);
  const [note, setNote] = useState('');
  const [said, setSaid] = useState<string | null>(null);

  const tasks = data ? activeGoalsToday(data, todayKey, deviceTz()).filter((g) => g.type === 'TIMER' && g.archivedAt == null) : [];
  const lastTask = data?.sessions[data.sessions.length - 1]?.goalId;
  const task = tasks.find((g) => g.id === picked) ?? tasks.find((g) => g.id === lastTask) ?? tasks[0];

  const go = () => {
    if (!task) router.push('/goal-edit');
    else if (session) actions.resume();
    else actions.startSession(task.id);
  };

  // নোটিফিকেশনের "শুরু করছি" বাটন
  const handled = useRef<string | null>(null);
  const token = params.start === '1' ? params.t ?? 'x' : null;
  useEffect(() => {
    if (!token || handled.current === token) return;
    handled.current = token;
    go();
  });

  if (!data) return null;
  const s = data.settings;
  const tz = deviceTz();
  const live = liveState(data, now, tz);
  const p = todayProgress(data, todayKey, tz);
  const due = session ? openCheckIn(session, now, s) : null;
  // যাচাই বাকি থাকলেও চলতি সময়টা হালকা করে গোনায় দেখাই
  const liveMs = live.status === 'running' || live.status === 'paused' ? live.elapsedMs : live.creditedMs;
  const doneMs = p.timerDoneMs + liveMs;
  const remainMs = Math.max(0, p.timerTargetMs - doneMs);
  const lost = live.status === 'expired' || live.status === 'capped' || live.status === 'suspicious';
  const runningGoal = session ? data.goals.find((g) => g.id === session.goalId) : null;

  const minute = Math.floor(localMinutesOfDay(now, tz) / 5) * 5;
  const phase = skyForMinutes(minute);
  const onSky = phase.name === 'noon' ? '#14264F' : '#FFFFFF';
  const chipBg = phase.name === 'noon' ? 'rgba(255,255,255,0.55)' : 'rgba(10,24,36,0.42)';
  const sceneH = Math.max(430, Math.min(height * 0.6, 560));
  const catTop = insets.top + 184;
  const catH = sceneH - catTop - 26;
  const still = s.lowAnimation || !focused || !active;

  const blockMs = s.checkInMinutes * MS.MIN;
  const mood = catMood(data, now, todayKey, tz, session != null && live.status === 'running');
  const line = said ?? catLine(mood, s.checkInMinutes, Math.ceil((blockMs - (live.elapsedMs % blockMs)) / MS.MIN));
  const yesterday = data.dayStats[addDaysToKey(todayKey, -1)];
  const missedYesterday = yesterday?.closed && !yesterday.met && data.sessions.length > 0 && doneMs === 0;
  const paused = pausedSince(session);
  const breakLeft = paused != null ? paused + s.breakMinutes * MS.MIN - now : 0;
  const nowMin = localMinutesOfDay(now, tz);
  const nextStart = s.startTimes.find((t) => t > nowMin);
  const checks = p.goals.filter((g) => g.goal.type !== 'TIMER' && g.goal.archivedAt == null);

  const finish = (minutes?: number) => {
    const r = actions.endSession(minutes);
    setClaim(null);
    setNote('');
    if (r) {
      setResult(r);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
  };

  const big =
    session && !lost
      ? formatClockBn(live.elapsedMs)
      : p.allMet
        ? 'আজ পূর্ণ!'
        : formatDurationBn(remainMs);
  const caption =
    session && !lost
      ? live.status === 'paused'
        ? breakLeft > 0
          ? `বিরতি, আর ${formatClockBn(breakLeft).slice(3)}`
          : 'বিরতি শেষ, ফিরে এসো'
        : runningGoal?.title ?? 'কাজ চলছে'
      : p.allMet
        ? 'আজকের সময়টা তুমি দিয়েছ'
        : doneMs > 0
          ? 'আজ আর বাকি'
          : 'আজকের লক্ষ্য';

  const maxClaim = Math.max(5, Math.min(240, Math.floor(live.elapsedMs / MS.MIN)));
  const claimValue = claim ?? Math.min(maxClaim, Math.max(s.checkInMinutes, Math.floor(live.creditedMs / MS.MIN)));

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {focused ? <StatusBar style={phase.name === 'noon' ? 'dark' : 'light'} /> : null}
      {s.keepScreenOn && live.status === 'running' ? <KeepAwake /> : null}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: space.xxl }}>
        <View style={{ height: sceneH }}>
          <Scene
            minute={minute}
            width={width}
            height={sceneH}
            still={still}
          >
            <View style={{ position: 'absolute', left: 0, right: 0, top: catTop, alignItems: 'center' }}>
              <Mini
                mood={mood}
                meals={mealCount(data)}
                run={!s.lowAnimation}
                visible={focused && active && result == null && !harvest}
                width={Math.min(width, catH * 1.35)}
                height={catH}
                onSay={setSaid}
              />
            </View>
          </Scene>
          <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
            <View style={[styles.pill, { backgroundColor: chipBg }]}>
              <Txt kind="smallStrong" color={onSky}>
                {toBnDigits(totalGrains(data.ledger))} মাছ
              </Txt>
            </View>
            <View style={[styles.pill, { backgroundColor: chipBg }]}>
              <Txt kind="smallStrong" color={onSky}>
                {data.streak.current + (p.allMet ? 1 : 0) > 0 ? `টানা ${toBnDigits(data.streak.current + (p.allMet ? 1 : 0))} দিন` : 'নতুন শুরু'}
              </Txt>
            </View>
            <View style={{ flex: 1 }} />
            <IconButton icon="gear" label="সেটিংস" color={onSky} bg={chipBg} onPress={() => router.push('/settings')} />
          </View>
          <View pointerEvents="none" style={[styles.bigTime, { top: insets.top + 54 }]}>
            <Txt kind="strong" color={onSky} center numberOfLines={1}>
              {caption}
            </Txt>
            <Txt kind="display" color={onSky} center style={{ fontVariant: ['tabular-nums'] }}>
              {big}
            </Txt>
            <View style={[styles.bubble, { backgroundColor: chipBg }]}>
              <Txt kind="smallStrong" color={onSky} center numberOfLines={1}>
                {line}
              </Txt>
            </View>
          </View>
        </View>

        <View style={[styles.sheet, { backgroundColor: c.bg }]}>
          {saveError ? (
            <Card tone="gold">
              <Txt kind="small">{saveError}। ফোনে একটু জায়গা খালি করো।</Txt>
            </Card>
          ) : null}
          {restoredFromBackup ? (
            <Card tone="gold">
              <Txt kind="small">ডেটা পড়তে সমস্যা হয়েছিল, তাই আগের কপি থেকে ফিরিয়ে এনেছি।</Txt>
            </Card>
          ) : null}

          <FishMeter doneMs={doneMs} targetMs={Math.max(p.timerTargetMs, 1)} blockMs={blockMs} />

          {lost ? (
            <Card>
              <Txt kind="heading">ফিরে এসেছ! কতক্ষণ কাজ করেছিলে?</Txt>
              <Txt kind="small" dim>
                চেক-ইন পাইনি, তাই {formatDurationBn(live.creditedMs)} নিশ্চিত আছে। বাকিটা তুমি বলো; নিজে বলা সময়ে অর্ধেক মাছ।
              </Txt>
              <View style={{ alignItems: 'center' }}>
                <Stepper label="মিনিট" value={claimValue} onChange={setClaim} step={5} min={Math.min(maxClaim, Math.floor(live.creditedMs / MS.MIN))} max={maxClaim} format={(v) => formatDurationBn(v * MS.MIN)} />
              </View>
              <Button label="এটাই ঠিক" size="lg" onPress={() => finish(claimValue)} />
            </Card>
          ) : due ? (
            <Card tone="gold">
              <Txt kind="heading" center>
                এখনো কাজ করছো?
              </Txt>
              <Button label="হ্যাঁ, কাজ করছি" size="lg" tone="gold" onPress={actions.confirmCheckIn} />
              <Button label="না, এখানেই শেষ" tone="quiet" onPress={() => finish()} />
            </Card>
          ) : session ? (
            <View style={{ gap: space.md }}>
              {live.status === 'paused' ? (
                <Button label="আবার শুরু" size="lg" onPress={actions.resume} />
              ) : (
                <Button label="বিরতি" hint={`${toBnDigits(s.breakMinutes)} মিনিট পরে ডেকে দেব`} size="lg" tone="gold" onPress={actions.pause} />
              )}
              <Button label="এখনকার মতো শেষ" tone="quiet" onPress={() => finish()} />
            </View>
          ) : (
            <View style={{ gap: space.md }}>
              {tasks.length > 1 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
                  {tasks.map((g) => (
                    <Chip key={g.id} label={g.title} active={g.id === task?.id} onPress={() => setPicked(g.id)} />
                  ))}
                </ScrollView>
              ) : null}
              <Button
                label={p.allMet ? 'আরও একটু করি' : 'কাজ শুরু'}
                hint={p.allMet ? undefined : tasks.length === 1 ? task?.title : 'প্রথম ৫ মিনিট দিলেই হবে'}
                size="lg"
                onPress={go}
              />
              {!p.allMet && remainMs > 0 ? (
                <Txt kind="small" dim center>
                  {nowMin + remainMs / MS.MIN < 24 * 60
                    ? `এখন বসলে ${formatTimeBn(Math.round(nowMin + remainMs / MS.MIN))}-এ শেষ`
                    : 'আজ যতটুকু হয়, ততটুকুই লাভ'}
                  {nextStart != null ? ` · পরের ডাক ${formatTimeBn(nextStart)}` : ''}
                </Txt>
              ) : null}
            </View>
          )}

          {missedYesterday && !session ? (
            <Card tone="gold">
              <Txt kind="strong">গতকাল হয়নি, আজ নতুন দিন।</Txt>
              <Txt kind="small">জমানো মাছ যেমন ছিল তেমনই আছে। আজ মিনির জন্য শুধু একটা মাছ দিয়ে শুরু করো।</Txt>
            </Card>
          ) : null}

          {checks.length > 0 ? (
            <Card>
              {checks.map((g) => (
                <CheckRow key={g.goal.id} status={g} />
              ))}
            </Card>
          ) : null}

          {doneMs === 0 && !session ? (
            <Button
              label="বন্ধুকে কথা দাও"
              icon="share"
              tone="quiet"
              onPress={() => void Share.share({ message: buildPromise(data) }).catch(() => undefined)}
            />
          ) : null}

          {s.rewardsText.trim() ? (
            <View style={{ paddingHorizontal: space.sm }}>
              <Txt kind="small" dim center>
                নিজের জন্য
              </Txt>
              <Txt kind="strong" center>
                {s.rewardsText}
              </Txt>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <Sheet visible={result != null && !harvest} onClose={() => setResult(null)}>
        <Txt kind="title" center>
          {result && result.creditedMs >= MS.MIN ? `${formatDurationBn(result.creditedMs)} দিলে!` : 'শুরু করেছিলে, সেটাই আসল'}
        </Txt>
        <Txt center dim>
          {result && result.grains > 0
            ? `${toBnDigits(result.grains)}টা মাছ পেলে${result.surprise > 0 ? `, তার ${toBnDigits(result.surprise)}টা উপহার` : ''}।`
            : `পুরো ${toBnDigits(s.checkInMinutes)} মিনিট হলে মিনি একটা মাছ পায়।`}
        </Txt>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="কী করলে? (লিখলে আরও ১ মাছ)"
          placeholderTextColor={c.sub}
          style={[styles.input, { backgroundColor: c.sunken, color: c.ink }]}
        />
        <Button
          label={note.trim() ? 'লিখে রাখো' : 'ঠিক আছে'}
          onPress={() => {
            if (result && note.trim()) actions.setNote(result.sessionId, note);
            setResult(null);
          }}
        />
      </Sheet>
      <Celebrate
        visible={harvest}
        still={s.lowAnimation}
        minutes={s.dailyTargetMin ?? 0}
        onClose={() => {
          actions.clearHarvest();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: space.lg, right: space.lg, top: 0, flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  pill: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 },
  bigTime: { position: 'absolute', left: space.lg, right: space.lg },
  bubble: { alignSelf: 'center', marginTop: 2, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 4, maxWidth: '100%' },
  sheet: { marginTop: -22, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: space.lg, paddingTop: space.xl, gap: space.xl },
  input: { borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: 12, fontFamily: fonts.body, fontSize: 16 },
});

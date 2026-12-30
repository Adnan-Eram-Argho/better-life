/** কাজ: কী কী করো তার তালিকা। রুটিন তুমি বানাও, অ্যাপ শুধু সময়টা ধরে রাখে। */
import React from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { deviceTz, useStore } from '../../src/storage/store';
import { Button, Card, IconButton, Page } from '../../src/ui/components/kit';
import { CheckRow } from '../../src/ui/components/CheckRow';
import { Emblem } from '../../src/ui/components/Emblem';
import { Txt } from '../../src/ui/components/Txt';
import { space } from '../../src/ui/theme';
import { dayGoalStatuses } from '../../src/logic/streak';
import { MAX_ACTIVE_GOALS } from '../../src/logic/progress';
import { formatDurationBn, toBnDigits } from '../../src/logic/bn';

export default function Tasks() {
  const { data, todayKey, actions } = useStore();
  if (!data) return null;
  const all = dayGoalStatuses(data, todayKey, deviceTz()).filter((s) => s.goal.archivedAt == null);
  const timers = all.filter((s) => s.goal.type === 'TIMER');
  const checks = all.filter((s) => s.goal.type !== 'TIMER');
  const archived = data.goals.filter((g) => g.archivedAt != null);
  const fullUp = all.length >= MAX_ACTIVE_GOALS;

  const menu = (id: string, title: string) =>
    Alert.alert(title, undefined, [
      { text: 'থাক', style: 'cancel' },
      { text: 'সরিয়ে রাখো', onPress: () => actions.updateGoal(id, { archivedAt: Date.now() }) },
      { text: 'বদলাও', onPress: () => router.push({ pathname: '/goal-edit', params: { id } }) },
    ]);

  return (
    <Page title="কাজ">
      {timers.length > 0 ? (
        <Card>
          {timers.map((s) => (
            <View key={s.goal.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Emblem type={s.goal.plantType} growth={5} width={48} still />
              <View style={{ flex: 1 }}>
                <Txt kind="strong">{s.goal.title}</Txt>
                <Txt kind="small" dim>
                  {s.done > 0 ? `আজ ${formatDurationBn(s.done)}` : 'আজ এখনো শুরু হয়নি'}
                </Txt>
              </View>
              <IconButton icon="pencil" label={`${s.goal.title} বদলাও`} onPress={() => menu(s.goal.id, s.goal.title)} />
            </View>
          ))}
        </Card>
      ) : null}

      {checks.length > 0 ? (
        <Card>
          <Txt kind="heading">ছোট অভ্যাস</Txt>
          {checks.map((s) => (
            <View key={s.goal.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <CheckRow status={s} />
              </View>
              <IconButton icon="pencil" label={`${s.goal.title} বদলাও`} onPress={() => menu(s.goal.id, s.goal.title)} />
            </View>
          ))}
        </Card>
      ) : null}

      {all.length === 0 ? (
        <Txt center dim>
          যা নিয়ে বসতে চাও তার নাম লেখো, যেমন “ডেটা সায়েন্স”।
        </Txt>
      ) : null}
      <Button label="নতুন কাজ" icon="plus" disabled={fullUp} onPress={() => router.push('/goal-edit')} />
      {fullUp ? (
        <Txt kind="small" center dim>
          একসাথে {toBnDigits(MAX_ACTIVE_GOALS)}টার বেশি নয়, কম কাজে মন বসে বেশি।
        </Txt>
      ) : null}

      {archived.length > 0 ? (
        <Card>
          <Txt kind="heading">সরিয়ে রাখা</Txt>
          {archived.slice(-10).reverse().map((g) => (
            <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Txt dim style={{ flex: 1 }}>
                {g.title}
              </Txt>
              <Button label="ফেরাও" tone="quiet" disabled={fullUp} onPress={() => actions.updateGoal(g.id, { archivedAt: null })} />
            </View>
          ))}
        </Card>
      ) : null}
    </Page>
  );
}

/** নতুন কাজ বা পুরনোটার বদল। */
import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '../src/storage/store';
import { Button, Card, Chip, Page, Row, Stepper, TimeStepper } from '../src/ui/components/kit';
import { Txt } from '../src/ui/components/Txt';
import { Emblem } from '../src/ui/components/Emblem';
import { fonts, radius, space, usePalette } from '../src/ui/theme';
import { activeGoalsToday, MAX_ACTIVE_GOALS, EMBLEM_LABELS } from '../src/logic/progress';
import { deviceTz } from '../src/storage/store';
import type { GoalType, EmblemType } from '../src/logic/types';
import { toBnDigits } from '../src/logic/bn';

const TYPES: Array<[GoalType, string]> = [
  ['TIMER', 'সময় ধরে কাজ'],
  ['DAILY_CHECK', 'দিনে একবার'],
  ['COUNT', 'কয়েকবার'],
];

export default function GoalEdit() {
  const { data, todayKey, actions } = useStore();
  const c = usePalette();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const old = data?.goals.find((g) => g.id === id);
  const [title, setTitle] = useState(old?.title ?? '');
  const [type, setType] = useState<GoalType>(old?.type ?? 'TIMER');
  const [count, setCount] = useState(old?.type === 'COUNT' ? old.target : 8);
  const [plant, setPlant] = useState<EmblemType>(old?.plantType ?? 'paddy');
  const [useWindow, setUseWindow] = useState(old?.windowEndMin != null);
  const [from, setFrom] = useState(old?.windowStartMin ?? 5 * 60);
  const [to, setTo] = useState(old?.windowEndMin ?? 6 * 60 + 30);
  const [error, setError] = useState<string | null>(null);
  if (!data) return null;

  const save = () => {
    if (!title.trim()) return setError('একটা নাম লেখো।');
    if (type === 'DAILY_CHECK' && useWindow && from === to) return setError('শুরু আর শেষের সময় আলাদা দাও।');
    const live = activeGoalsToday(data, todayKey, deviceTz()).filter((g) => g.archivedAt == null);
    if (!old && live.length >= MAX_ACTIVE_GOALS) return setError(`একসাথে ${toBnDigits(MAX_ACTIVE_GOALS)}টার বেশি কাজ রাখা যায় না।`);
    const win = type === 'DAILY_CHECK' && useWindow;
    const fields = {
      title: title.trim(),
      plantType: plant,
      target: type === 'COUNT' ? count : type === 'TIMER' ? (old?.target ?? 60) : 1,
      windowStartMin: win ? from : null,
      windowEndMin: win ? to : null,
    };
    if (old) actions.updateGoal(old.id, fields);
    else {
      const now = Date.now();
      actions.addGoal({ id: `g-${now}-${Math.floor(Math.random() * 10000)}`, type, activeFrom: now, archivedAt: null, ...fields });
    }
    router.back();
  };

  return (
    <Page title={old ? 'কাজ বদলাও' : 'নতুন কাজ'} back>
      <Card>
        <TextInput
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            setError(null);
          }}
          autoFocus={!old}
          maxLength={60}
          placeholder="কী কাজ? যেমন: ডেটা সায়েন্স"
          placeholderTextColor={c.sub}
          accessibilityLabel="কাজের নাম"
          style={[styles.input, { backgroundColor: c.sunken, color: c.ink }]}
        />
        {error ? <Txt kind="smallStrong" color={c.goldDeep}>{error}</Txt> : null}
        {!old ? (
          <View style={styles.wrap}>
            {TYPES.map(([t, label]) => (
              <Chip key={t} label={label} active={type === t} onPress={() => setType(t)} />
            ))}
          </View>
        ) : null}
        {type === 'COUNT' ? (
          <Row label="দিনে কতবার">
            <Stepper label="সংখ্যা" value={count} onChange={setCount} step={1} min={1} max={99} format={(v) => `${toBnDigits(v)} বার`} />
          </Row>
        ) : null}
        {type === 'DAILY_CHECK' ? (
          <>
            <View style={styles.wrap}>
              <Chip label="যেকোনো সময়" active={!useWindow} onPress={() => setUseWindow(false)} />
              <Chip label="নির্দিষ্ট সময়ে" active={useWindow} onPress={() => setUseWindow(true)} />
            </View>
            {useWindow ? (
              <>
                <Row label="শুরু">
                  <TimeStepper label="শুরু" value={from} onChange={setFrom} />
                </Row>
                <Row label="শেষ">
                  <TimeStepper label="শেষ" value={to} onChange={setTo} max={1425} />
                </Row>
              </>
            ) : null}
          </>
        ) : null}
      </Card>
      {type === 'TIMER' ? (
        <Card>
          <Txt kind="heading">কাজের চিহ্ন</Txt>
          <View style={styles.wrap}>
            {(Object.keys(EMBLEM_LABELS) as EmblemType[]).map((p) => (
              <View key={p} style={{ alignItems: 'center', gap: space.sm }}>
                <Emblem type={p} growth={5} width={56} still />
                <Chip label={EMBLEM_LABELS[p]} active={plant === p} onPress={() => setPlant(p)} />
              </View>
            ))}
          </View>
        </Card>
      ) : null}
      <Button label="রেখে দাও" size="lg" onPress={save} />
    </Page>
  );
}

const styles = StyleSheet.create({
  input: { borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: 13, fontFamily: fonts.bodyMedium, fontSize: 17 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});

/** দৈনিক টিক বা গোনার কাজ, এক লাইনে, জায়গাতেই করা যায়। */
import React from 'react';
import { Alert, View } from 'react-native';
import type { DayGoalStatus } from '../../logic/streak';
import { checkinInWindow } from '../../logic/streak';
import { formatTimeBn, toBnDigits } from '../../logic/bn';
import { deviceTz, useStore } from '../../storage/store';
import { space, usePalette } from '../theme';
import { IconButton } from './kit';
import { Txt } from './Txt';

export function CheckRow({ status }: { status: DayGoalStatus }) {
  const c = usePalette();
  const { actions } = useStore();
  const { goal: g, done, met } = status;
  const daily = g.type === 'DAILY_CHECK';
  const hasWindow = daily && g.windowStartMin != null && g.windowEndMin != null;

  const add = () => {
    const probe = { goalId: g.id, dayKey: '', timestamp: Date.now(), edited: false };
    if (!daily || checkinInWindow(probe, g, deviceTz())) {
      actions.addCheck(g.id);
      return;
    }
    Alert.alert('সময়মতো করেছিলে?', 'এখন নির্ধারিত সময় পেরিয়ে গেছে। করে থাকলে সংশোধন হিসেবে লেখা থাকবে।', [
      { text: 'না', style: 'cancel' },
      { text: 'হ্যাঁ, করেছিলাম', onPress: () => actions.addCheck(g.id, true) },
    ]);
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <View style={{ flex: 1 }}>
        <Txt kind="strong">{g.title}</Txt>
        <Txt kind="small" dim>
          {daily
            ? hasWindow
              ? `${formatTimeBn(g.windowStartMin!)} থেকে ${formatTimeBn(g.windowEndMin!)}`
              : 'দিনে একবার'
            : `${toBnDigits(done)} / ${toBnDigits(g.target)}`}
        </Txt>
      </View>
      {!daily && done > 0 ? <IconButton icon="minus" label={`${g.title} একটা কমাও`} onPress={() => actions.removeCheck(g.id)} /> : null}
      <IconButton
        icon={met || daily ? 'check' : 'plus'}
        label={met ? `${g.title} হয়ে গেছে` : `${g.title} হয়েছে`}
        color={met ? c.onPrimary : c.ink}
        bg={met ? c.primary : c.sunken}
        onPress={() => (daily && met ? undefined : add())}
      />
    </View>
  );
}

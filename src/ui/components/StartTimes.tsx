/** প্রতিদিন কখন কখন ডাকবে, তার তালিকা (সর্বোচ্চ ৪টা)। */
import React from 'react';
import { View } from 'react-native';
import { space } from '../theme';
import { Button, IconButton, TimeStepper } from './kit';

const MAX = 4;
/** শেষ ডাক রাত ১০টায়, যাতে ১১টার পরে কিছু না বাজে */
const LAST = 22 * 60;

export function StartTimes({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const put = (list: number[]) => onChange([...new Set(list)].sort((a, b) => a - b));
  return (
    <View style={{ gap: space.md }}>
      {value.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <TimeStepper
            label={`${i + 1} নম্বর সময়`}
            value={t}
            min={(value[i - 1] ?? 4 * 60 - 15) + 15}
            max={(value[i + 1] ?? LAST + 15) - 15}
            onChange={(v) => put(value.map((x, k) => (k === i ? v : x)))}
          />
          {value.length > 1 ? <IconButton icon="close" label="এই সময়টা বাদ দাও" onPress={() => put(value.filter((_, k) => k !== i))} /> : null}
        </View>
      ))}
      {value.length < MAX && (value[value.length - 1] ?? 0) < LAST ? (
        <Button label="আরেকটা সময়" icon="plus" tone="quiet" onPress={() => put([...value, Math.min(LAST, (value[value.length - 1] ?? 8 * 60) + 180)])} />
      ) : null}
    </View>
  );
}

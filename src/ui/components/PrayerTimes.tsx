/** পাঁচ ওয়াক্ত: যেটা চালু, সেটার সময়ে প্রতিদিন ডাকবে। */
import React from 'react';
import { Switch, View } from 'react-native';
import { PRAYERS, type PrayerTime } from '../../logic/prayers';
import { space, usePalette } from '../theme';
import { TimeStepper } from './kit';
import { Txt } from './Txt';

export function PrayerTimes({ value, onChange }: { value: PrayerTime[]; onChange: (v: PrayerTime[]) => void }) {
  const c = usePalette();
  const put = (p: PrayerTime) => onChange(value.map((x) => (x.key === p.key ? p : x)));
  return (
    <View style={{ gap: space.md }}>
      {value.map((p) => {
        const info = PRAYERS[p.key];
        return (
          <View key={p.key} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Switch
                value={p.on}
                onValueChange={(on) => put({ ...p, on })}
                accessibilityLabel={`${info.of} ডাক`}
                trackColor={{ false: c.line, true: c.primary }}
                thumbColor="#FFFFFF"
              />
              <Txt kind={p.on ? 'strong' : 'body'} dim={!p.on}>
                {info.name}
              </Txt>
            </View>
            {p.on ? <TimeStepper label={info.name} value={p.min} step={5} min={info.from} max={info.to} onChange={(min) => put({ ...p, min })} /> : null}
          </View>
        );
      })}
    </View>
  );
}

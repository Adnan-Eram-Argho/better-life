/** অগ্রগতি: এই সপ্তাহ, টানা দিন, মাছ, আর নিজের লেখা নোট। */
import React from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { deviceTz, useStore } from '../../src/storage/store';
import { Button, Card, Page } from '../../src/ui/components/kit';
import { Txt } from '../../src/ui/components/Txt';
import { radius, space, usePalette } from '../../src/ui/theme';
import { creditedMsByDay, levelFor, nextLevel, totalGrains } from '../../src/logic/grains';
import { addDaysToKey, dayKeyOf, MS } from '../../src/logic/time';
import { formatDateBn, formatDurationBn, toBnDigits, weekdayNameBn } from '../../src/logic/bn';
import { buildDailyReport } from '../../src/logic/report';

const BAR = 130;

export default function Progress() {
  const { data, todayKey } = useStore();
  const c = usePalette();
  if (!data) return null;
  const tz = deviceTz();
  const byDay = creditedMsByDay(data.sessions, data.settings, tz);
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = addDaysToKey(todayKey, i - 6);
    return { key, ms: byDay.get(key) ?? 0, today: i === 6 };
  });
  const targetMs = (data.settings.dailyTargetMin ?? 0) * MS.MIN;
  const top = Math.max(targetMs * 1.15, ...week.map((d) => d.ms), MS.HOUR);
  const total = week.reduce((s, d) => s + d.ms, 0);

  const grains = totalGrains(data.ledger);
  const level = levelFor(grains);
  const next = nextLevel(grains);
  const metDays = Object.values(data.dayStats).filter((d) => d.met).length;
  const notes = data.sessions.filter((s) => s.endedAt != null && s.note).slice(-12).reverse();

  return (
    <Page title="অগ্রগতি">
      <Card>
        <View>
          <Txt kind="small" dim>
            শেষ ৭ দিনে
          </Txt>
          <Txt kind="title">{formatDurationBn(total)}</Txt>
        </View>
        <View>
          <View style={{ height: BAR, flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
            {targetMs > 0 ? (
              <View pointerEvents="none" style={[styles.target, { bottom: (targetMs / top) * BAR, borderColor: c.goldDeep }]} />
            ) : null}
            {week.map((d) => (
              <View key={d.key} style={{ flex: 1, height: BAR, justifyContent: 'flex-end' }} accessible accessibilityLabel={`${weekdayNameBn(d.key)}, ${formatDurationBn(d.ms)}`}>
                <View
                  style={{
                    height: Math.max(6, (d.ms / top) * BAR),
                    borderRadius: radius.sm,
                    backgroundColor: d.ms === 0 ? c.sunken : targetMs > 0 && d.ms >= targetMs ? c.gold : c.primary,
                  }}
                />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs }}>
            {week.map((d) => (
              <Txt key={d.key} kind={d.today ? 'smallStrong' : 'small'} dim={!d.today} center numberOfLines={1} style={{ flex: 1, fontSize: 12 }}>
                {d.today ? 'আজ' : weekdayNameBn(d.key).replace('বার', '')}
              </Txt>
            ))}
          </View>
        </View>
        {targetMs > 0 ? (
          <Txt kind="small" dim>
            দাগটা তোমার দিনের লক্ষ্য, {formatDurationBn(targetMs)}। পূরণ হলে সোনালি।
          </Txt>
        ) : null}
      </Card>

      <View style={{ flexDirection: 'row', gap: space.md }}>
        {(
          [
            ['টানা', data.streak.current + (data.dayStats[todayKey]?.closed ? 0 : targetMs > 0 && (byDay.get(todayKey) ?? 0) >= targetMs ? 1 : 0)],
            ['সবচেয়ে বেশি টানা', data.streak.best],
            ['পূর্ণ দিন', metDays],
          ] as const
        ).map(([label, n]) => (
          <Card key={label} style={{ flex: 1, gap: 0, paddingHorizontal: space.sm }}>
            <Txt kind="title" center>
              {toBnDigits(n)}
            </Txt>
            <Txt kind="small" dim center>
              {label}
            </Txt>
          </Card>
        ))}
      </View>

      <Card tone="gold">
        <Txt kind="heading">{level.title}</Txt>
        <Txt>{toBnDigits(grains)}টা মাছ</Txt>
        {next ? (
          <>
            <View style={{ height: 12, borderRadius: 6, backgroundColor: c.card, overflow: 'hidden' }}>
              <View
                style={{
                  width: `${Math.round(Math.min(1, (grains - level.min) / Math.max(1, next.min - level.min)) * 100)}%`,
                  height: 12,
                  backgroundColor: c.gold,
                }}
              />
            </View>
            <Txt kind="small">
              আর {toBnDigits(next.min - grains)}টা মাছ হলে “{next.title}”
            </Txt>
          </>
        ) : null}
      </Card>

      <Button
        label="আজকের রিপোর্ট পাঠাও"
        icon="share"
        onPress={() => void Share.share({ message: buildDailyReport(data, todayKey, tz) }).catch(() => undefined)}
      />

      {notes.length > 0 ? (
        <Card>
          <Txt kind="heading">যা যা করেছ</Txt>
          {notes.map((s) => (
            <View key={s.id}>
              <Txt>{s.note}</Txt>
              <Txt kind="small" dim>
                {formatDateBn(dayKeyOf(s.startedAt, data.settings.dayStartHour, tz))}, {formatDurationBn(s.creditedMs)}
              </Txt>
            </View>
          ))}
        </Card>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  target: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed', zIndex: 2 },
});

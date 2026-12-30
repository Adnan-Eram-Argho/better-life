/** দিনের সময় পূর্ণ: মিনির জন্য মাছের বৃষ্টি। */
import React, { useEffect } from 'react';
import { Modal, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { deviceTz, useStore } from '../../storage/store';
import { buildDailyReport } from '../../logic/report';
import { formatDurationBn } from '../../logic/bn';
import { radius, space, usePalette } from '../theme';
import { Button } from './kit';
import { FISH } from './FishMeter';
import { MiniPic } from './Mini';
import { Txt } from './Txt';

function Falling({ i, w, h }: { i: number; w: number; h: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay((i % 9) * 110, withTiming(1, { duration: 1700 + (i % 5) * 260, easing: Easing.in(Easing.quad) })));
  }, [i, t]);
  const st = useAnimatedStyle(() => ({
    opacity: t.get() > 0.92 ? (1 - t.get()) * 12 : 1,
    transform: [{ translateY: t.get() * (h + 60) }, { translateX: Math.sin(t.get() * 5 + i) * 18 }, { rotate: `${t.get() * 420 + i * 40}deg` }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', top: -40, left: ((i * 73) % 100) * 0.01 * w }, st]}>
      <Svg width={34} height={26} viewBox="0 0 69 50">
        <Path d={FISH} fill={i % 3 ? '#7FDCF4' : '#FFC94D'} stroke={i % 3 ? '#7FDCF4' : '#FFC94D'} strokeWidth={4} strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}

export function Celebrate({ visible, onClose, still, minutes }: { visible: boolean; onClose: () => void; still: boolean; minutes: number }) {
  const c = usePalette();
  const { width, height } = useWindowDimensions();
  const { data, todayKey } = useStore();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.back}>
        <View style={[styles.box, { backgroundColor: c.card }]}>
          <MiniPic mood="pet" size={190} />
          <Txt kind="title" center>
            মিনির পেট ভরে গেছে!
          </Txt>
          <Txt center dim>
            {minutes > 0 ? `পুরো ${formatDurationBn(minutes * 60_000)} দিয়েছ। ` : ''}৩টা বাড়তি মাছ তোমাদের।
          </Txt>
          <View style={{ alignSelf: 'stretch', gap: space.sm }}>
            <Button label="বাহ!" tone="gold" onPress={onClose} />
            <Button
              label="বন্ধুকে জানাও"
              icon="share"
              tone="quiet"
              onPress={() => {
                if (data) void Share.share({ message: buildDailyReport(data, todayKey, deviceTz()) }).catch(() => undefined);
              }}
            />
          </View>
        </View>
        {visible && !still ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {Array.from({ length: 26 }, (_, i) => (
              <Falling key={i} i={i} w={width} h={height} />
            ))}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(6,18,24,0.6)', justifyContent: 'center', padding: space.xl },
  box: { borderRadius: radius.lg, padding: space.xl, alignItems: 'center', gap: space.md },
});

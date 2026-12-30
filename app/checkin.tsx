/** চেক-ইন: নোটিফিকেশন থেকে সরাসরি এক বাটনের পাতা। */
import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useNow, useStore } from '../src/storage/store';
import { Button } from '../src/ui/components/kit';
import { Txt } from '../src/ui/components/Txt';
import { MiniPic } from '../src/ui/components/Mini';
import { space, usePalette } from '../src/ui/theme';
import { runningSession } from '../src/logic/progress';
import { openCheckIn } from '../src/logic/session';
import { formatClockBn } from '../src/logic/bn';

const home = () => router.replace('/');

export default function CheckIn() {
  const { data, actions } = useStore();
  const c = usePalette();
  const now = useNow(1000);
  const { yes } = useLocalSearchParams<{ yes?: string }>();
  const done = useRef(false);
  const session = data ? runningSession(data) : null;
  const due = data && session ? openCheckIn(session, now, data.settings) : null;

  const confirm = () => {
    if (done.current) return;
    done.current = true;
    if (actions.confirmCheckIn()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    home();
  };

  // নোটিফিকেশনের "হ্যাঁ, করছি", অথবা জানালা পেরিয়ে গেলে Home বাকিটা সামলায়
  useEffect(() => {
    if (!data || done.current) return;
    if (yes === '1') confirm();
    else if (!due) {
      done.current = true;
      home();
    }
  });

  if (!data || !due) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center', padding: space.xl, gap: space.lg }}>
      <View style={{ alignItems: 'center' }}>
        <MiniPic mood="hungry" size={240} />
      </View>
      <Txt kind="title" center>
        এখনো কাজ করছো?
      </Txt>
      <Txt center dim>
        হ্যাঁ বললেই মিনির মাছ। জানানোর সময় আছে আর {formatClockBn(due.until - now).slice(3)}
      </Txt>
      <Button label="হ্যাঁ, কাজ করছি" size="lg" onPress={confirm} />
      <Button label="না, একটু থেমেছি" tone="quiet" onPress={home} />
    </View>
  );
}

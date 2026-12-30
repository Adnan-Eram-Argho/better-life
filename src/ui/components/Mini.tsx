/**
 * মিনি, 3D বিড়াল: ছুঁলে সাড়া দেয়, মাছ পেলে খায়।
 * আঁকা আর নড়াচড়া পুরোটাই miniHtml.ts-এর ভেতরে (উৎস: tools/mini/cat.js);
 * এখানে শুধু মেজাজ পাঠানো আর তার কথা শোনা। MiniPic হলো একই মিনির স্থির ছবি।
 */
import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { WebView } from 'react-native-webview';
import type { CatMood } from '../../logic/cat';
import { MINI_HTML } from '../cat/miniHtml';

const PICS = {
  happy: require('../../../assets/mini/happy.png'),
  pet: require('../../../assets/mini/pet.png'),
  hungry: require('../../../assets/mini/hungry.png'),
  sad: require('../../../assets/mini/sad.png'),
  weak: require('../../../assets/mini/weak.png'),
  sleep: require('../../../assets/mini/sleep.png'),
  work: require('../../../assets/mini/work.png'),
} as const;

export function MiniPic({ mood, size }: { mood: keyof typeof PICS; size: number }) {
  return <Image source={PICS[mood]} style={{ width: size, height: size }} resizeMode="contain" accessibilityLabel="মিনি বিড়াল" />;
}

interface Props {
  mood: CatMood;
  /** এ পর্যন্ত কয়টা মাছ খেয়েছে; স্ক্রিন খোলা থাকতে বাড়লে খেতে দেখা যায় */
  meals: number;
  /** false হলে নড়াচড়া থামে (অন্য পাতায়, বা কম অ্যানিমেশনে); ছুঁলে তবু সাড়া দেয় */
  run: boolean;
  /** স্ক্রিন সামনে আছে কি না; না থাকলে মাছটা জমা থাকে */
  visible: boolean;
  width: number;
  height: number;
  /** আদর বা খাওয়ার সময় মিনির কথা; শেষ হলে null */
  onSay: (text: string | null) => void;
}

export function Mini({ mood, meals, run, visible, width, height, onSay }: Props) {
  const web = useRef<WebView<object>>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [broken, setBroken] = useState(false);
  const [round, setRound] = useState(0);
  const eaten = useRef(meals);
  const say = useRef(onSay);
  useEffect(() => {
    say.current = onSay;
  }, [onSay]);

  const onMessage = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    let m: { ready?: 1; pet?: 1; say?: string | null; broken?: 1 };
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (m.broken) setBroken(true);
    if (m.ready) setReady(true);
    if (m.pet) Haptics.selectionAsync().catch(() => undefined);
    if (m.say !== undefined) say.current(m.say);
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const on = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && typeof e.data === 'string' && e.data.startsWith('mini:')) onMessage(e.data.slice(5));
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const feed = visible && meals > eaten.current;
    if (visible) eaten.current = meals;
    const cmd = JSON.stringify({ mood, run: run && visible, ...(feed ? { feed } : {}) });
    if (Platform.OS === 'web') frame.current?.contentWindow?.postMessage(`mini>${cmd}`, '*');
    else web.current?.injectJavaScript(`window.MINI&&MINI.cmd(${cmd});true;`);
  }, [ready, mood, meals, run, visible]);

  const pic = (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
      <MiniPic mood={mood} size={Math.min(width, height)} />
    </View>
  );
  return (
    <View style={{ width, height }}>
      {!ready || broken ? pic : null}
      {broken ? null : Platform.OS === 'web' ? (
        <iframe ref={frame} srcDoc={MINI_HTML} title="মিনি" style={{ border: 0, width, height, background: 'transparent', opacity: ready ? 1 : 0 }} />
      ) : (
        <WebView<object>
          key={round}
          ref={web}
          source={{ html: MINI_HTML }}
          originWhitelist={['about:*']}
          // পাতাটা অফলাইন; কোথাও যাওয়ার কথা না
          onShouldStartLoadWithRequest={(r) => r.url.startsWith('about:') || r.url.startsWith('data:')}
          onMessage={(e) => onMessage(e.nativeEvent.data)}
          // ফোন মেমরি বাঁচাতে WebView মেরে ফেললে নতুন করে খোলা
          onRenderProcessGone={() => {
            setReady(false);
            setRound((n) => n + 1);
          }}
          nestedScrollEnabled
          overScrollMode="never"
          scrollEnabled={false}
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          setSupportMultipleWindows={false}
          textZoom={100}
          style={{ backgroundColor: 'transparent', opacity: ready ? 1 : 0 }}
          containerStyle={{ backgroundColor: 'transparent' }}
        />
      )}
    </View>
  );
}

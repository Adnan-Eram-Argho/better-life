/** অ্যাপের অবস্থা → ফোনের পেছনের আলো। কিছু আঁকে না। */
import { useEffect } from 'react';
import { glyphSupported, setGlyphFrame } from '../../../modules/nothing-glyph';
import { deviceTz, useStore } from '../../storage/store';
import { glyphFrame, glyphInterval, HARVEST_GLYPH_MS, type GlyphMode } from '../../logic/glyph';
import { liveState, runningSession, todayProgress } from '../../logic/progress';
import { openCheckIn } from '../../logic/session';
import type { AppData, DayKey } from '../../logic/types';
import { MS } from '../../logic/time';

function look(data: AppData, todayKey: DayKey, now: number): { mode: GlyphMode; block: number; day: number } {
  const s = runningSession(data);
  const live = liveState(data, now, deviceTz());
  if (!s || (live.status !== 'running' && live.status !== 'paused')) return { mode: 'off', block: 0, day: 0 };
  const p = todayProgress(data, todayKey, deviceTz());
  const blockMs = data.settings.checkInMinutes * MS.MIN;
  return {
    mode: openCheckIn(s, now, data.settings) ? 'due' : live.status,
    block: (live.elapsedMs % blockMs) / blockMs,
    day: p.timerTargetMs > 0 ? (p.timerDoneMs + live.elapsedMs) / p.timerTargetMs : 0,
  };
}

export function GlyphLights() {
  const { data, todayKey, harvest } = useStore();

  useEffect(() => {
    if (!glyphSupported || !data?.settings.glyphLights) return;
    let timer: ReturnType<typeof setTimeout>;
    let mode: GlyphMode | null = null;
    let since = Date.now();
    const started = Date.now();
    const tick = () => {
      const now = Date.now();
      const state = look(data, todayKey, now);
      if (harvest && now - started < HARVEST_GLYPH_MS) state.mode = 'harvest';
      if (state.mode !== mode) {
        mode = state.mode;
        since = now;
      }
      setGlyphFrame(glyphFrame({ ...state, t: now - since }));
      if (mode !== 'off') timer = setTimeout(tick, glyphInterval(mode));
    };
    tick();
    return () => clearTimeout(timer);
  }, [data, todayKey, harvest]);

  // বন্ধ করলে সাথে সাথে নিভবে
  const off = !data?.settings.glyphLights;
  useEffect(() => {
    if (off) setGlyphFrame(null);
  }, [off]);

  return null;
}

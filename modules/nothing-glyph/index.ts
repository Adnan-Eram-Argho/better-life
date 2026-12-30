import { requireOptionalNativeModule } from 'expo';

interface NothingGlyphNative {
  isSupported(): boolean;
  setFrame(values: number[] | null): void;
  liveSupported(): boolean;
  startLive(channel: string, title: string, text: string, start: number, step: number, until: number): boolean;
  stopLive(): void;
}

const native = requireOptionalNativeModule<NothingGlyphNative>('NothingGlyph');

/** শুধু Nothing Phone (3a) ও (3a) Pro */
export const glyphSupported: boolean = native?.isSupported() ?? false;

export function setGlyphFrame(values: number[] | null): void {
  if (glyphSupported) native?.setFrame(values);
}

export interface LiveProgress {
  channel: string;
  title: string;
  text: string;
  /** এখান থেকে গোনা শুরু (epoch ms) */
  start: number;
  /** এক ব্লক কত ms */
  step: number;
  /** এরপর নিজেই থামবে (epoch ms) */
  until: number;
}

/** অ্যাপ আড়ালে গেলেও চলা অগ্রগতি (Android 16+); Nothing OS এটা দেখে আলো জ্বালায় */
export function startLiveProgress(p: LiveProgress): boolean {
  if (!native?.liveSupported()) return false;
  return native.startLive(p.channel, p.title, p.text, p.start, p.step, p.until);
}

export function stopLiveProgress(): void {
  native?.stopLive();
}

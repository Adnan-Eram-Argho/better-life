/**
 * src/logic/bn.ts — বাংলা সংখ্যা রূপান্তর ও ফরম্যাট (pure)।
 * স্টোরেজ ও গণনা সবসময় ইংরেজি সংখ্যায়; শুধু দেখানোর সময় বাংলা।
 */

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnDigits(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

/** মিলিসেকেন্ড → "১ ঘ ২৫ মি" */
export function formatDurationBn(ms: number): string {
  const totalMin = Math.floor(ms / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h <= 0) return `${toBnDigits(m)} মি`;
  if (m === 0) return `${toBnDigits(h)} ঘ`;
  return `${toBnDigits(h)} ঘ ${toBnDigits(m)} মি`;
}

/** মিলিসেকেন্ড → "০১:২৫:০০" (টাইমার ঘড়ি) */
export function formatClockBn(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (v: number) => toBnDigits(String(v).padStart(2, '0'));
  return `${two(h)}:${two(m)}:${two(s)}`;
}

/** দিনের মিনিট (0-1439) → "সকাল ৬:৩০" */
export function formatTimeBn(minutesOfDay: number): string {
  const m = ((minutesOfDay % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  let label = 'রাত';
  if (h >= 4 && h < 6) label = 'ভোর';
  else if (h >= 6 && h < 12) label = 'সকাল';
  else if (h >= 12 && h < 16) label = 'দুপুর';
  else if (h >= 16 && h < 18) label = 'বিকেল';
  else if (h >= 18 && h < 19) label = 'সন্ধ্যা';
  else if (h >= 19 && h < 24) label = 'রাত';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mmStr = mm === 0 ? '' : `:${toBnDigits(String(mm).padStart(2, '0'))}`;
  return `${label} ${toBnDigits(h12)}${mmStr}`;
}

/** UTC ms → লোকাল বাংলা সময় "সন্ধ্যা ৭:০৫" */
export function formatTimestampBn(ts: number, tzOffsetMinutes: number): string {
  const local = new Date(ts + tzOffsetMinutes * 60_000);
  const minutesOfDay = local.getUTCHours() * 60 + local.getUTCMinutes();
  return formatTimeBn(minutesOfDay);
}

export const BN_WEEKDAYS = ['সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার', 'রবিবার'];

/** dayKey → বাংলা সপ্তাহের দিন */
export function weekdayNameBn(dayKey: string): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return BN_WEEKDAYS[dow];
}

/** dayKey → "১৯ ডিসেম্বর" */
const BN_MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
export function formatDateBn(dayKey: string): string {
  const [, m, d] = dayKey.split('-').map(Number);
  return `${toBnDigits(d)} ${BN_MONTHS[m - 1]}`;
}

/** মাছের সংখ্যা → বাংলা */
export function formatGrainsBn(n: number): string {
  return toBnDigits(n);
}

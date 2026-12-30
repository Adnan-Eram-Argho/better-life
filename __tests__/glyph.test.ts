import { GLYPH_COUNT, GLYPH_MAX, glyphFrame, HARVEST_GLYPH_MS, type GlyphMode } from '../src/logic/glyph';

const at = (mode: GlyphMode, block: number, day: number, t = 0) => glyphFrame({ mode, block, day, t });

test('কাজ না চললে সব বন্ধ', () => expect(at('off', 1, 1)).toBeNull());

test('ব্লক C-তে নিচ থেকে, দিনের লক্ষ্য A-তে নিচ থেকে ভরে', () => {
  const f = at('running', 0.5, 0.5)!;
  expect(f.slice(0, 20).filter((v) => v > 0)).toHaveLength(10);
  expect(f[0]).toBeGreaterThan(0);
  expect(f[30]).toBeGreaterThan(0); // A_11, নিচে
  expect(f[20]).toBe(0); // A_1, ওপরে
  expect(f.slice(31).every((v) => v === 0)).toBe(true);
});

test.each(['running', 'paused', 'due', 'harvest'] as const)('%s: সবসময় ৩৬টা বৈধ মান', (mode) => {
  for (let t = 0; t < HARVEST_GLYPH_MS; t += 70) {
    const f = at(mode, t / 3000, 1.4, t)!;
    expect(f).toHaveLength(GLYPH_COUNT);
    expect(f.every((v) => Number.isInteger(v) && v >= 0 && v <= GLYPH_MAX)).toBe(true);
  }
});

test('উদযাপন নিজে থেকেই থামে', () => expect(at('harvest', 0, 1, HARVEST_GLYPH_MS)).toBeNull());

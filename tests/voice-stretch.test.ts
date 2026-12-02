import {describe, expect, it} from 'vitest';
import {stretch} from '../voice/src/stretch.js';
import {isTimeKey} from '../voice/src/text.js';

const SR = 24000;
const tone = (hz: number, sec: number): Float32Array => Float32Array.from({length: Math.round(SR * sec)}, (_, i) => 0.5 * Math.sin(2 * Math.PI * hz * i / SR));
const rms = (x: Float32Array, from = 0, to = x.length): number => { let s = 0; for(let i = from; i < to; i++) s += (x[i] ?? 0) ** 2; return Math.sqrt(s / (to - from)); };
const hz = (x: Float32Array, from: number, to: number): number => {   // частота по переходам через ноль
  let n = 0; for(let i = from + 1; i < to; i++) if((x[i - 1] ?? 0) < 0 && (x[i] ?? 0) >= 0) n++;
  return n / ((to - from) / SR);
};

describe('stretch: ускорение без смены тона', () => {
  it('длина делится на темп, тон и громкость те же', () => {
    const x = tone(220, 1);
    for(const r of [1.15, 1.3, 1.5]){
      const y = stretch(x, r, SR);
      expect(y.length).toBe(Math.round(x.length / r));
      const a = Math.round(0.05 * SR), b = y.length - Math.round(0.05 * SR);
      expect(hz(y, a, b)).toBeCloseTo(220, -1);             // ±5 Гц: «бурундука» нет
      expect(rms(y, a, b)).toBeCloseTo(rms(x), 1);
    }
  });
  it('темп 1 и пустяки — копия без изменений', () => {
    const x = tone(300, 0.2);
    expect([...stretch(x, 1, SR)]).toEqual([...x]);
    expect(stretch(x, 1, SR)).not.toBe(x);
    expect(stretch(new Float32Array(1), 1.5, SR).length).toBe(1);
    expect(stretch(x, 0, SR).length).toBe(x.length);
  });
  it('ускоряется только время: числа, «ноль N», «одна/две»', () => {
    expect(['n0', 'n99', 'z4', 'f1', 'f2'].every(isTimeKey)).toBe(true);
    expect(['pos', 'leader', 'mybest', 'b_d', 'hi_glados1', 'gl_unlock1', 'f3', 'n'].some(isTimeKey)).toBe(false);
  });
});

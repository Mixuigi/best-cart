/* ---------- Приколдесы: фразы за серию кругов подряд на позициях ---------- */
// У каждого правила свой счёт: круг вне pos [от, до] — серия заново. Фраза звучит один раз за серию,
// на laps-м круге; once — один раз за весь заезд. На одном круге звучит одна фраза: первое подходящее
// правило в списке (узкие ставь выше), остальные ждут следующего круга. Числа в say — паузы в секундах.
// Новые слова — в PHR и в CLIPS (make_clips.py), потом запустить генераторы фрагментов.
import type {Seq} from './text.js';

export interface StreakRule {
  readonly id: string;
  readonly pos: readonly [from: number, to: number];
  readonly laps: number;
  readonly say: Seq;
  readonly once?: boolean;
}
export const STREAKS: readonly StreakRule[] = [
  {id:'report', pos:[6, Infinity], laps:5, say:[1.6, 'report1', 1.0, 'report2', '.']},   // 6-е место и дальше; ≈2 с после времени, пауза 1 с внутри
];

interface Run { n: number; said: boolean; once: boolean }

export class Streak {
  key: string | null = null;
  n: number | null = null;
  s: Record<string, Run> = {};
  constructor(readonly rules: readonly StreakRule[] = STREAKS){}
  // key — заезд + карт; n — номер круга: пропуск (обрыв связи) или сброс счётчика рвёт все серии, позиции там неизвестны
  lap(key: string, n: number | null, pos: number | null): string | null {
    if(this.key !== key){ this.key = key; this.s = {}; this.n = null; }
    const cont = n == null || this.n == null || n === this.n + 1;
    this.n = n;
    let id: string | null = null;
    for(const r of this.rules){
      const s = this.s[r.id] ??= {n:0, said:false, once:false};
      if(pos != null && pos >= r.pos[0] && pos <= r.pos[1]) s.n = cont ? s.n + 1 : 1; else { s.n = 0; s.said = false; }
      if(!cont) s.said = false;
      if(!id && s.n >= r.laps && !s.said && !s.once){ id = r.id; s.said = true; s.once = !!r.once; }
    }
    return id;
  }
}

/* Что сказать на круге: разрывы до соперников и фраза целиком по настройкам режима (Say). Без DOM и звука — проверяется тестами. */
import {F, num, type Comp, type FinishCue} from './kc.js';
import {gapKeys, gapVal, lapKeys, lapWord, numKey, type Seq} from './text.js';
import type {Say, Who} from './modes.js';

// История по картам: DIFF (отставание от лидера, как F.DIFF; у лидера 0) и момент пересечения — по номеру круга
export interface Hist { diff: Record<string, Record<number, number>>; at: Record<string, Record<number, number>> }
export const newHist = (): Hist => ({diff: {}, at: {}});

// Разрыв карта b позади карта a: на последнем (back=1 — предпоследнем) круге, который проехали оба.
// Сначала по DIFF тайминга (точно), если кто-то уже круговой — по моментам пересечения; разные круги — в кругах (<0)
export function trackGap(h: Hist, comp: Readonly<Record<string, Comp>>, a: string, b: string, back = 0): number | null {
  const da = h.diff[a] ?? {}, db = h.diff[b] ?? {}, ta = h.at[a] ?? {}, tb = h.at[b] ?? {};
  const common = Object.keys({...db, ...tb}).map(Number).filter(n => n in da || n in ta).sort((x, y) => y - x);
  const n = common[back];
  if(n != null){
    const x = da[n], y = db[n];
    if(x != null && y != null && x >= 0 && y >= 0 && y - x > 0) return y - x;
    const p = ta[n], q = tb[n];
    if(p != null && q != null && q - p > 0) return q - p;
  }
  if(back) return null;
  const la = num(comp[a]?.[F.LAPS]), lb = num(comp[b]?.[F.LAPS]);
  return la - lb >= 1 ? -(la - lb) : null;
}
export function bestGap(comp: Readonly<Record<string, Comp>>, a: string, b: string): number | null {
  const x = num(comp[a]?.[F.BEST]), y = num(comp[b]?.[F.BEST]);
  return x > 0 && y > 0 && y - x > 0 ? y - x : null;
}

// lead: у карта из списка — его номер (kartKeys), у соседа не нужен. cmp — с чем сравнивали карт из списка
export type Cmp = 'track' | 'last' | 'best';
export interface Rival { lead: string[]; kart: boolean; side: 'ahead' | 'behind'; what: Exclude<Who, 'off'>; gap: number | null; prev: number | null; lt: number | null; cmp: Cmp }
const TREND_MIN = 100;   // мс за круг: меньше — шум, молчим
// Карт из списка: «Отстаёшь от карта два на …» / «Обгоняешь карт два на …» (на трассе),
// «Карт два быстрее на …» / «Ты быстрее карта два на …» (круги), «Карт два, время, …»
function kartKeysOf(r: Rival): Seq {
  const out: Seq = [], v = r.what !== 'time' && r.gap != null ? gapVal(r.gap) : [];
  if(v.length) out.push(...(r.cmp === 'track'
    ? [r.side === 'ahead' ? 'kdrop' : 'kpass', ...r.lead, 'on']
    : r.side === 'ahead' ? ['kart', ...r.lead, 'kfast'] : ['youfast', ...r.lead, 'on']), ...v, '.');
  if(r.what !== 'gap' && r.lt != null && r.lt > 0) out.push('kart', ...r.lead, ',', 'ktime', ',', ...lapKeys(r.lt), '.');
  return out;
}
export function rivalKeys(r: Rival, s: Readonly<Say>): Seq {
  if(r.kart) return kartKeysOf(r);
  const side = r.side === 'ahead' ? 'ahd' : 'bhd', out: Seq = [];
  if(r.what !== 'time' && r.gap != null){
    const v = gapVal(r.gap);
    if(v.length) out.push(side, ',', ...v);
    if(v.length && s.trend && s.gapBy === 'track' && r.gap > 0 && r.prev != null && r.prev > 0){
      const d = r.gap - r.prev;
      if(Math.abs(d) >= TREND_MIN){
        const word = r.side === 'ahead' ? (d < 0 ? 'catch' : 'drop') : (d < 0 ? 'chased' : 'away');
        out.push('.', word, ',', ...lapKeys(Math.abs(d)));
        const k = Math.ceil(r.gap / -d), nk = numKey(k);
        if(r.side === 'ahead' && d < 0 && k >= 1 && k <= 5 && nk) out.push('.', 'catchin', nk, lapWord(k));
      }
    }
  }
  if(r.what !== 'gap' && r.lt != null && r.lt > 0) out.push(...(out.length ? [','] : [side, ',']), 'lap1', ',', ...lapKeys(r.lt));
  if(out.length) out.push('.');
  return out;
}

export interface LapInfo {
  n: number | null; lt: number; pb: boolean; prevBest: number | null; pos: number | null; prevPos: number | null; gap: number | null;
  me1: boolean; leader: number | null; sayLeader: boolean; leaderKey: string; taunt: Readonly<Seq> | null;
  rivals: readonly Rival[]; doRivals: boolean; pits: ReadonlyArray<readonly string[]>; blue: boolean; finish: FinishCue | null;
}
// Фраза кусками: приложение выкидывает кусок, если для него у голоса ещё нет фрагмента
export function lapSeq(s: Readonly<Say>, x: LapInfo): Seq[] {
  const parts: Seq[] = [], t = lapKeys(x.lt);
  const delta = !x.pb && x.prevBest != null && x.prevBest > 0 && x.lt > x.prevBest ? ['plus', ',', ...lapKeys(x.lt - x.prevBest), '.'] : null;
  const nk = x.n != null && x.n > 0 ? numKey(x.n) : null;
  if(s.lapNum && nk && x.n != null) parts.push([nk, lapWord(x.n), '.']);   // «шесть кругов» — счёт пройденных кругов, до времени
  const times = (): void => { for(let i = 0; i < s.rep; i++) parts.push([...t, '.']); };
  if(s.lapAs === 'time' || s.lapAs === 'both' || s.lapAs === 'pb' && x.pb || s.lapAs === 'delta' && !delta) times();
  if(delta && s.lapAs === 'delta') for(let i = 0; i < s.rep; i++) parts.push(delta);
  if(delta && s.lapAs === 'both') parts.push(delta);
  if(x.taunt) parts.push([...x.taunt]);
  if(s.sayPb && x.pb) parts.push(['mybest', '.']);
  const pk = x.pos != null && x.pos > 0 ? numKey(x.pos) : null;
  const moved = s.overtake && pk && x.prevPos != null && x.prevPos > 0 && x.pos !== x.prevPos;
  if(moved && x.pos != null && x.prevPos != null) parts.push([x.pos < x.prevPos ? 'ovt' : 'ovtd', '.']);   // отдельно: без записанной «Обгон!» позиция всё равно звучит
  if(moved || s.sayPos && pk) parts.push(['pos', pk ?? '', '.']);
  if(x.finish) parts.push([x.finish, '.']);
  if(s.sayGap && x.pos !== 1 && x.gap != null){ const g = gapKeys(x.gap); if(g.length) parts.push(g); }
  if(x.blue) parts.push(['blue', '.']);
  if(x.doRivals) for(const r of x.rivals){ const k = rivalKeys(r, s); if(k.length) parts.push(k); }
  for(const p of x.pits) parts.push([...p, ',', 'pit', '.']);
  if(x.sayLeader && s.leaderMode !== 'off'){
    if(x.me1) parts.push(['youlead', '.']);
    else if(x.leader != null && x.leader > 0) parts.push([x.leaderKey, ',', ...lapKeys(x.leader), '.']);
  }
  return parts;
}

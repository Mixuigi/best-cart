/* Режимы озвучки: что говорить на круге. «Без режима» — поля прямо в Cfg (как раньше), режим — свой набор тех же полей. */
import type {LeaderMode} from './kc.js';

export type LapAs = 'time' | 'delta' | 'both' | 'pb';     // своё время: полностью / плюс к лучшему / оба / только лучший круг
export type Who = 'off' | 'gap' | 'time' | 'both';         // про соперника: отставание / его время круга / оба
export type GapBy = 'track' | 'best';                      // разрыв на трассе (гонка) или разница лучших кругов (квала)
export type KartCmp = 'track' | 'last' | 'best';           // карты из списка: разрыв на трассе / последние круги / лучшие (при обновлении)
export interface KartW { num: string; what: Exclude<Who, 'off'> }
export interface Say {
  rep: number; lapNum: boolean; sayPos: boolean; sayGap: boolean; sayPb: boolean; leaderMode: LeaderMode; leaderWhen: 'new' | 'each';
  lapAs: LapAs; ahead: Who; behind: Who; gapBy: GapBy; trend: boolean; every: number; karts: KartW[]; kartCmp: KartCmp;
  overtake: boolean; pits: boolean; blue: boolean; finish: boolean;
}
export type SayBool = 'lapNum' | 'sayPos' | 'sayGap' | 'sayPb' | 'trend' | 'overtake' | 'pits' | 'blue' | 'finish';
export const SAY_BOOLS: readonly SayBool[] = ['lapNum', 'sayPos', 'sayGap', 'sayPb', 'trend', 'overtake', 'pits', 'blue', 'finish'];

export const DEF_SAY: Readonly<Say> = {rep:2, lapNum:false, sayPos:true, sayGap:false, sayPb:true, leaderMode:'p1best', leaderWhen:'new',
  lapAs:'time', ahead:'off', behind:'off', gapBy:'track', trend:false, every:1, karts:[], kartCmp:'track', overtake:false, pits:false, blue:false, finish:false};

const OFF = {sayPos:false, sayGap:false, leaderMode:'off', ahead:'off', behind:'off', trend:false, overtake:false, pits:false, blue:false} as const;
export const PRESETS: Readonly<Record<string, {name: string; say: Readonly<Say>}>> = {
  train: {name:'Тренировка', say:{...DEF_SAY, ...OFF, rep:1, lapAs:'both', finish:true}},
  quali: {name:'Квалификация', say:{...DEF_SAY, rep:1, gapBy:'best', sayGap:true, ahead:'gap', finish:true}},
  // форматы SWS (Sodi World Series): спринт — короткий заезд без пит-стопов, Iron Kart — долгий одиночный, соперники реже, отставание от лидера
  race:  {name:'Sprint race', say:{...DEF_SAY, ...OFF, rep:1, lapNum:true, sayPos:true, ahead:'gap', behind:'gap', trend:true, overtake:true, blue:true, finish:true}},
  iron:  {name:'Iron kart', say:{...DEF_SAY, ...OFF, rep:1, lapNum:true, sayPos:true, sayGap:true, ahead:'gap', behind:'gap', trend:true, every:2, overtake:true, pits:true, blue:true, finish:true}},
  duel:  {name:'Дуэль', say:{...DEF_SAY, ...OFF, rep:1, trend:true, overtake:true, finish:true}},
  quiet: {name:'Тихий', say:{...DEF_SAY, ...OFF, rep:1, lapAs:'pb', overtake:true, finish:true}},
};

const pick = <T extends string>(v: unknown, all: readonly T[], d: T): T => all.find(x => x === v) ?? d;
const WHO: readonly Who[] = ['off', 'gap', 'time', 'both'];
// Сохранённое (localStorage) или из контролов — к Say; чего нет или мусор — из base
export function normSay(raw: unknown, base: Readonly<Say> = DEF_SAY): Say {
  const r: Record<string, unknown> = raw && typeof raw === 'object' ? {...raw} : {};
  const s: Say = {...base, karts: base.karts.map(k => ({...k}))};
  for(const k of SAY_BOOLS) if(typeof r[k] === 'boolean') s[k] = r[k];
  for(const k of ['rep', 'every'] as const){ const v = r[k]; if(v != null && v !== '' && isFinite(Number(v))) s[k] = Number(v); }
  s.leaderMode = pick(r['leaderMode'], ['p1best', 'p1last', 'best', 'off'], s.leaderMode);
  s.leaderWhen = pick(r['leaderWhen'], ['new', 'each'], s.leaderWhen);
  s.lapAs = pick(r['lapAs'], ['time', 'delta', 'both', 'pb'], s.lapAs);
  s.ahead = pick(r['ahead'], WHO, s.ahead);
  s.behind = pick(r['behind'], WHO, s.behind);
  s.gapBy = pick(r['gapBy'], ['track', 'best'], s.gapBy);
  s.kartCmp = pick(r['kartCmp'], ['track', 'last', 'best'], s.kartCmp);
  if(Array.isArray(r['karts'])) s.karts = r['karts'].flatMap((k: unknown): KartW[] => {
    if(!k || typeof k !== 'object' || !('num' in k) || typeof k.num !== 'string' || !k.num) return [];
    return [{num: k.num, what: pick('what' in k ? k.what : null, ['gap', 'time', 'both'], 'gap')}];
  });
  return s;
}
export const sayFrom = (o: Readonly<Say>): Say => normSay(o, DEF_SAY);
export const sameSay = (a: Readonly<Say>, b: Readonly<Say>): boolean => JSON.stringify(sayFrom(a)) === JSON.stringify(sayFrom(b));

export interface ModeRec { name: string; say: Say }
// Свои режимы и правки готовых. У готового запись — только если его меняли (сброс = удалить запись)
export function normModes(raw: unknown): Record<string, ModeRec> {
  const out: Record<string, ModeRec> = {};
  if(!raw || typeof raw !== 'object') return out;
  for(const [id, m] of Object.entries(raw)){
    if(!m || typeof m !== 'object' || !/^(u\d+|train|quali|race|iron|duel|quiet)$/.test(id)) continue;
    const p = PRESETS[id], name = 'name' in m && typeof m.name === 'string' && m.name.trim() ? m.name.trim().slice(0, 30) : p?.name ?? 'Мой режим';
    out[id] = {name, say: normSay('say' in m ? m.say : null, p?.say ?? DEF_SAY)};
  }
  return out;
}
export const modeName = (modes: Readonly<Record<string, ModeRec>>, id: string): string => PRESETS[id]?.name ?? modes[id]?.name ?? 'Без режима';
export const modeIds = (modes: Readonly<Record<string, ModeRec>>): string[] => [...Object.keys(PRESETS), ...Object.keys(modes).filter(id => !PRESETS[id])];

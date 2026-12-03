/* Протокол Kart Chrono (тот же, что в пит-радаре): WebSocket, JSON-снимок + диффы. */
export const F = {POS:1, NUM:3, NAME:4, STATE:5, BEST:6, LAST1:10, LAPS:13, DIFF:14, TEAM:26, RACE_TIME:100, TIME_TO_GO:101, TOTAL_LAPS:102, LAPS_TO_GO:103, RUN_NAME:104, RACE_NAME:105, FLAG:106, FINISH_TYPE:108, RUN_GUID:111} as const;
export const KC_WS = 'wss://kartchrono.com:9180';

export type Val = string | number | null | undefined;
export type Comp = Record<number, Val>;
export interface Msg extends Record<number, Val> {
  command?: string;
  results?: Record<string, Comp>;
  pitlane?: Record<string, Comp>;
}
// Числовое поле; нет значения или мусор → NaN, и любое сравнение с ним ложно
export const num = (v: Val): number => v == null ? NaN : Number(v);
export const str = (v: Val): string => String(v ?? '');
export const isMsg = (m: unknown): m is Msg => !!m && typeof m === 'object' && !Array.isArray(m);

export type LeaderMode = 'p1best' | 'p1last' | 'best' | 'off';
export interface SaidLeader { epoch: number; lid: string | null; val: number | null }
export interface LeaderJudge { leader: number | null; raw: number | null; lid: string | null; me1: boolean; fresh: boolean }
// Чьё время назвать лидерским и пора ли его говорить. cid/c — наш карт.
// «только когда улучшил»: лидер сменился или его время лучше уже озвученного;
// для «последний круг лидера» — когда этот круг стал его лучшим
export function judgeLeader(comp: Readonly<Record<string, Comp>>, cid: string, mode: LeaderMode, said: SaidLeader | null, epoch: number): LeaderJudge {
  const c = comp[cid], ents = Object.entries(comp), p1e = ents.find(([, x]) => x[F.POS] === 1), p1 = p1e?.[1];
  let leader: number | null = null, lid: string | null = null;
  if(mode === 'best'){
    for(const [k, x] of ents){ const b = num(x[F.BEST]); if(b > 0 && (leader == null || b < leader)){ leader = b; lid = k; } }
  } else if(p1 && p1 === c) lid = 'me';
  else if(p1e && p1){ leader = num(mode === 'p1last' ? p1[F.LAST1] : p1[F.BEST]); lid = p1e[0]; }
  const L = said;
  const improved = mode === 'p1last'
    ? !!p1 && num(p1[F.LAST1]) > 0 && num(p1[F.LAST1]) <= num(p1[F.BEST]) && !(L && L.val === leader)
    : leader != null && leader > 0 && !(L != null && leader >= (L.val ?? 0));   // как в JS: null сравнивается как 0
  const fresh = !L || L.epoch !== epoch || L.lid !== lid || improved;
  return {leader: leader != null && leader > 0 ? leader : null, raw: leader, lid, me1: mode === 'best' ? lid === cid : !!p1 && p1 === c, fresh};
}

// Состояние заезда для «осталось»: как на табло Kart Chrono (doUpdateFinishParam в их dataPullerWS2.js)
export interface RunState extends Record<number, Val> { at?: number }

// [подпись, значение] или null; dt — секунды, прошедшие с последнего обновления сервера
export function runClock(r: RunState, dt: number, fmtClock: (s: number) => string): [string, string] | null {
  const ft = r[F.FINISH_TYPE], ttg = r[F.TIME_TO_GO], total = num(r[F.TOTAL_LAPS]), ltg = r[F.LAPS_TO_GO], rt = r[F.RACE_TIME];
  if(ft === 'finishByTime' && ttg != null) return ['осталось', fmtClock(num(ttg) - dt)];
  if(ft === 'finishByLaps' && total > 0){ const e = Math.min(total, total - (num(ltg) || 0) + 1); return ['круг', e + '/' + total]; }
  if(ft === 'extraLaps' && ltg != null) return ['осталось кругов', String(ltg)];
  if(rt != null) return ['прошло', fmtClock(num(rt) + dt)];
  return null;
}

// Предупреждение о финише на круге: в гонке на время — «осталось пять минут», «осталась минута» (первое пересечение
// после отметки), «последний круг» — только в гонке на круги: по времени флаг дают когда как, бывает позже нуля
export type FinishCue = 'lastlap' | 'min1' | 'min5';
export function finishCue(r: RunState, now: number): FinishCue | null {
  const ft = r[F.FINISH_TYPE];
  if(ft === 'finishByTime' && r[F.TIME_TO_GO] != null){
    const t = num(r[F.TIME_TO_GO]) - (r.at ? (now - r.at) / 1000 : 0);
    return t > 0 && t <= 60 ? 'min1' : t > 240 && t <= 300 ? 'min5' : null;   // не «пять минут», когда осталось три
  }
  return (ft === 'finishByLaps' || ft === 'extraLaps') && num(r[F.LAPS_TO_GO]) === 1 ? 'lastlap' : null;
}

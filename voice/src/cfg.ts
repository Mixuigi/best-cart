/* Настройки Голоса круга: localStorage['lapvoice.v1']. Новые поля — с дефолтом в DEF. */
import {STAYKI} from './tracks.js';
import type {LeaderMode} from './kc.js';
export interface Cfg {
  num: string; track: string; rep: number; leaderMode: LeaderMode; leaderWhen: 'new' | 'each';
  sayPos: boolean; sayGap: boolean; sayTaunt: boolean; sayPb: boolean; sayConn: boolean;
  voice: string; rate: number; keep: number; board: boolean; boost: number; simPlan: string; simEvery: number;
}
export type BoolKey = 'sayPos' | 'sayGap' | 'sayTaunt' | 'sayPb' | 'sayConn' | 'board';
export type NumKey = 'rep' | 'rate' | 'keep' | 'boost' | 'simEvery';
export type StrKey = 'num' | 'track' | 'voice' | 'simPlan';

export const KEY = 'lapvoice.v1';
export const DEF: Readonly<Cfg> = {num:'', track:STAYKI, rep:2, leaderMode:'p1best', leaderWhen:'new', sayPos:true, sayGap:false, sayTaunt:true, sayPb:true, sayConn:true, voice:'nn:svetlana', rate:1, keep:2, board:false, boost:1, simPlan:'13*4 5 13*6 r 9*2 x*2 13*5', simEvery:1};
const LEADER_MODES: readonly LeaderMode[] = ['p1best', 'p1last', 'best', 'off'];
const BOOLS: readonly BoolKey[] = ['sayPos', 'sayGap', 'sayTaunt', 'sayPb', 'sayConn', 'board'];
const NUMS: readonly NumKey[] = ['rep', 'rate', 'keep', 'boost', 'simEvery'];
const STRS: readonly StrKey[] = ['num', 'track', 'voice', 'simPlan'];

// Сохранённое раньше могло лежать строками (значения <select>) или со старыми голосами — приводим к Cfg
export function normCfg(raw: unknown, voices: readonly string[]): Cfg {
  const r: Record<string, unknown> = raw && typeof raw === 'object' ? {...raw} : {};
  const c: Cfg = {...DEF};
  for(const k of STRS) if(typeof r[k] === 'string' || typeof r[k] === 'number') c[k] = String(r[k]);
  for(const k of NUMS){ const v = r[k]; if(v != null && v !== '' && isFinite(Number(v))) c[k] = Number(v); }
  for(const k of BOOLS) if(typeof r[k] === 'boolean') c[k] = r[k];
  const lm = LEADER_MODES.find(m => m === r['leaderMode']); if(lm) c.leaderMode = lm;
  if(r['leaderWhen'] === 'each') c.leaderWhen = 'each';
  if(!c.voice) c.voice = DEF.voice;
  if(c.voice === 'nn:gladosSv') c.voice = 'nn:glados';                     // старая GLaDOS (обработка Светланы) удалена
  if(!voices.includes(c.voice.replace(/^nn:/, ''))) c.voice = DEF.voice;   // и системные голоса из списка убраны — они только запасной вариант
  return c;
}
export function loadCfg(voices: readonly string[]): Cfg {
  let raw: unknown = {};
  try{ raw = JSON.parse(localStorage.getItem(KEY) || '{}'); }catch{ /* нет хранилища или мусор — дефолты */ }
  return normCfg(raw, voices);
}
export function saveCfg(c: Cfg): void { try{ localStorage.setItem(KEY, JSON.stringify(c)); }catch{ /* приватный режим */ } }

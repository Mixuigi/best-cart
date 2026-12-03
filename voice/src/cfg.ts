/* Настройки Голоса круга: localStorage['lapvoice.v1']. Новые поля — с дефолтом в DEF. */
import {STAYKI} from './tracks.js';
import {DEF_SAY, PRESETS, normModes, normSay, type ModeRec, type Say} from './modes.js';
// Поля Say прямо в Cfg — это «Без режима»; mode — выбранный режим ('' — без), modes — свои и изменённые готовые
export interface Cfg extends Say {
  num: string; track: string; sayTaunt: boolean; sayConn: boolean;
  voice: string; rate: number; keep: number; board: boolean; boost: number; simPlan: string; simEvery: number;
  mode: string; modes: Record<string, ModeRec>;
}
export type BoolKey = 'sayTaunt' | 'sayConn' | 'board';
export type NumKey = 'rate' | 'keep' | 'boost' | 'simEvery';
export type StrKey = 'num' | 'track' | 'voice' | 'simPlan';

export const KEY = 'lapvoice.v1';
export const DEF: Readonly<Cfg> = {...DEF_SAY, num:'', track:STAYKI, sayTaunt:true, sayConn:true, voice:'nn:svetlana', rate:1, keep:2, board:false, boost:1,
  simPlan:'13*4 5 13*6 r 9*2 x*2 13*5', simEvery:1, mode:'', modes:{}};
const BOOLS: readonly BoolKey[] = ['sayTaunt', 'sayConn', 'board'];
const NUMS: readonly NumKey[] = ['rate', 'keep', 'boost', 'simEvery'];
const STRS: readonly StrKey[] = ['num', 'track', 'voice', 'simPlan'];

// Сохранённое раньше могло лежать строками (значения <select>) или со старыми голосами — приводим к Cfg
export function normCfg(raw: unknown, voices: readonly string[]): Cfg {
  const r: Record<string, unknown> = raw && typeof raw === 'object' ? {...raw} : {};
  const c: Cfg = {...DEF, ...normSay(r), modes: normModes(r['modes'])};
  for(const k of STRS) if(typeof r[k] === 'string' || typeof r[k] === 'number') c[k] = String(r[k]);
  for(const k of NUMS){ const v = r[k]; if(v != null && v !== '' && isFinite(Number(v))) c[k] = Number(v); }
  for(const k of BOOLS) if(typeof r[k] === 'boolean') c[k] = r[k];
  const m = r['mode'];
  if(typeof m === 'string' && (PRESETS[m] || c.modes[m])) c.mode = m;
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
// Что говорить сейчас: выбранный режим (изменённый или готовый) или поля «Без режима»
export function sayOf(c: Readonly<Cfg>): Say {
  if(!c.mode) return normSay(c);
  return c.modes[c.mode]?.say ?? normSay(PRESETS[c.mode]?.say ?? c);
}

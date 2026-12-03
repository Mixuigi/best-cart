/// <reference types="node" />
// Добивка по выжившим мутантам: тексты фраз совпадают с генераторами озвучки, границы и редкие ветки.
import {describe, expect, it} from 'vitest';
import {existsSync, readFileSync} from 'node:fs';
import {GL, HI, PHR, lapKeys, seqLines, seqText} from '../voice/src/text.js';
import {VOICES} from '../voice/src/voices.js';
import {DEF, normCfg} from '../voice/src/cfg.js';
import {DEF_SAY} from '../voice/src/modes.js';
import {F, judgeLeader, runClock, type Comp} from '../voice/src/kc.js';
import {Streak} from '../voice/src/streak.js';
import {parsePlan} from '../voice/src/plan.js';
import {lev, searchTracks, tokenScore} from '../voice/src/tracks.js';
import {fmtClock} from '../voice/src/text.js';

// пары 'ключ': 'текст' из питон-генератора (паузы [0.4] на странице не нужны)
function pyTexts(file: string): Record<string, string> {
  const src = readFileSync('voice/' + file, 'utf8');
  const out: Record<string, string> = {};   // первое вхождение: дальше в генераторе идут правки ударений STRESS
  for(const m of src.matchAll(/'(\w+)':\s*'([^']*)'/g)) if(m[1] && !(m[1] in out)) out[m[1]] = (m[2] ?? '').replace(/ ?\[[\d.]+\]/g, '');
  return out;
}

describe('тексты страницы = тексты озвучки', () => {
  const clips = pyTexts('make_clips.py'), glados = pyTexts('make_glados2_clips.py');
  it('PHR — в CLIPS make_clips.py', () => {
    for(const [k, t] of Object.entries(PHR)) expect([k, clips[k]]).toEqual([k, t]);
  });
  it('HI — в GREET make_clips.py или HI make_glados2_clips.py', () => {
    for(const [k, t] of Object.entries(HI)) expect([k, clips[k] ?? glados[k]]).toEqual([k, t]);
  });
  it('GL — в RIDE make_glados2_clips.py', () => {
    for(const [k, t] of Object.entries(GL)) expect([k, glados[k]]).toEqual([k, t]);
  });
});

describe('голоса', () => {
  it('список и папки', () => {
    expect(Object.entries(VOICES).map(([k, v]) => [k, v.name, v.clips, v.fx ?? '', !!v.taunts])).toEqual([
      ['svetlana', 'Светик', 'svetlana', '', false],
      ['dmitry', 'Димка', 'dmitry', '', false],
      ['radio', 'Гоночный инженер', 'dmitry', 'radio', false],
      ['glados', 'GLaDOS', 'glados2', '', true],
    ]);
  });
  it('свои фразы голоса лежат в его папке', () => {
    for(const v of Object.values(VOICES)) for(const k of [...(v.hi ?? []), ...(v.start ?? [])])
      expect([k, existsSync(`voice/snd/${v.clips}/${k}.mp3`)]).toEqual([k, true]);
    expect(VOICES['glados']?.hi).toHaveLength(4);
    expect(VOICES['glados']?.start).toEqual(['gl_helmet', 'gl_bones', 'gl_count', 'gl_turn', 'gl_trial']);
  });
});

describe('настройки по умолчанию', () => {
  it('DEF', () => {
    expect(DEF).toEqual({num:'', track:'da5ce291c3fbb8feb31d79bdee1a00b7', rep:2, leaderMode:'p1best', leaderWhen:'new', sayPos:true, sayGap:false,
      sayTaunt:true, sayPb:true, sayConn:true, voice:'nn:svetlana', rate:1, keep:2, board:false, boost:1, simPlan:'13*4 5 13*6 r 9*2 x*2 13*5', simEvery:1,
      lapNum:false, lapAs:'time', ahead:'off', behind:'off', gapBy:'track', trend:false, every:1, karts:[], kartCmp:'track', overtake:false, pits:false, blue:false, finish:false, mode:'', modes:{}});
  });
  it('каждое поле читается своим типом', () => {
    const V = Object.keys(VOICES);
    const raw = {num:'9', track:'abc', voice:'nn:radio', simPlan:'5', sayPos:false, sayGap:true, sayTaunt:false, sayPb:false, sayConn:false, board:true,
      rep:1, rate:0.9, keep:1, boost:3, simEvery:6, leaderMode:'p1last', leaderWhen:'each',
      lapNum:true, lapAs:'both', ahead:'gap', behind:'time', gapBy:'best', trend:true, every:2, karts:[{num:'12', what:'both'}], kartCmp:'best', overtake:true, pits:true, blue:true, finish:true,
      mode:'u1', modes:{u1:{name:'Мой', say:{...DEF_SAY, ahead:'both'}}}};
    expect(normCfg(raw, V)).toEqual(raw);
    expect(normCfg(['nn:dmitry'], V)).toEqual(DEF);
  });
});

describe('редкие ветки фраз', () => {
  it('10 секунд после минуты — «десять», а не «ноль десять»', () => {
    expect(lapKeys(70000)).toEqual(['f1', ',', 'n10', ',', 'z0']);
  });
  it('seqText чистит пробелы и двойную пунктуацию', () => {
    expect(seqText(['n5', '.', ',', 'n6'])).toBe('пять. шесть');
    expect(seqText(['mybest', ',', '.'])).toBe('Твой лучший круг!');
  });
  it('seqLines не шлёт пустых и обрезает хвосты', () => {
    expect(seqLines(['n5', '.', '.'])).toEqual(['пять']);
    expect(seqLines(['n5', ',', '.'])).toEqual(['пять,']);
    expect(seqLines(['n5', 'n6'])).toEqual(['пять шесть']);
  });
});

describe('редкие ветки лидера и часов', () => {
  const kart = (pos: number, best: number, last: number): Comp => ({[F.POS]:pos, [F.BEST]:best, [F.LAST1]:last});
  it('best: при равных лучших — тот, кто раньше в таблице', () => {
    expect(judgeLeader({a:kart(2, 63000, 0), b:kart(1, 63000, 0), me:kart(3, 64000, 0)}, 'me', 'best', null, 1).lid).toBe('a');
  });
  it('p1last: нет лидера, нулевой круг лидера, круг не лучший', () => {
    const said = {epoch:1, lid:'a', val:1};
    expect(judgeLeader({me:kart(2, 64000, 64000)}, 'me', 'p1last', said, 1).fresh).toBe(true);
    expect(judgeLeader({a:kart(1, 63000, 0), me:kart(2, 0, 0)}, 'me', 'p1last', {...said, lid:'a'}, 1).fresh).toBe(false);
    expect(judgeLeader({a:kart(1, 63000, 63500), me:kart(2, 0, 0)}, 'me', 'p1last', {...said, lid:'a'}, 1).fresh).toBe(false);
  });
  it('p1best: лидер с нулевым лучшим не «улучшился»', () => {
    expect(judgeLeader({a:kart(1, 0, 0), me:kart(2, 0, 0)}, 'me', 'p1best', {epoch:1, lid:'a', val:5}, 1).fresh).toBe(false);
  });
  it('тип финиша без нужного поля — показываем прошедшее время', () => {
    expect(runClock({[F.FINISH_TYPE]:'finishByTime', [F.RACE_TIME]:5}, 0, fmtClock)).toEqual(['прошло', '0:05']);
    expect(runClock({[F.FINISH_TYPE]:'extraLaps', [F.RACE_TIME]:5}, 0, fmtClock)).toEqual(['прошло', '0:05']);
    expect(runClock({[F.TIME_TO_GO]:600, [F.RACE_TIME]:5}, 0, fmtClock)).toEqual(['прошло', '0:05']);
    expect(runClock({[F.LAPS_TO_GO]:3, [F.RACE_TIME]:5}, 0, fmtClock)).toEqual(['прошло', '0:05']);
  });
});

describe('редкие ветки серий, плана и поиска', () => {
  it('круг без номера посреди нумерованных не рвёт серию', () => {
    const s = new Streak();
    expect([1, 2, null, null, null].map(n => s.lap('k', n, 8))).toEqual([null, null, null, null, 'report']);
  });
  it('повтор двузначным числом', () => {
    expect(parsePlan('5*12')).toHaveLength(12);
    expect(parsePlan('12')).toEqual(['12']);
  });
  it('lev: транспозиция только соседних, замены по одной', () => {
    expect(lev('ab', 'cd')).toBe(2);
    expect(lev('abcd', 'badc')).toBe(2);
    expect(lev('ca', 'abc')).toBe(3);
    expect(lev('xab', 'xba')).toBe(1);
    expect(lev('abx', 'bax')).toBe(1);
  });
  it('tokenScore: допуск опечаток по длине слова', () => {
    expect(tokenScore('xbc', ['abc'])).toBe(0);
    expect(tokenScore('xbcd', ['abcd'])).toBeCloseTo(.65);
    expect(tokenScore('xycd', ['abcd'])).toBe(0);
    expect(tokenScore('xbcdef', ['abcdef'])).toBeCloseTo(.65);
    expect(tokenScore('xycdef', ['abcdef'])).toBeCloseTo(.5);
    expect(tokenScore('xyzdef', ['abcdef'])).toBe(0);
    expect(tokenScore('abcde', ['xabcdex'])).toBe(.85);
    expect(tokenScore('stayk', ['stayki'])).toBe(1);
    expect(tokenScore('stakyi', ['stayki'])).toBeCloseTo(.65);
  });
  it('порядок выдачи: сначала по очкам, при равенстве — как в справочнике', () => {
    expect(searchTracks('стайки смарт').map(t => t[3])[0]).toBe('stayki');
    expect(searchTracks('ыефнлш').map(t => t[3])).toEqual(['stayki']);
    expect(searchTracks('Маяк 2').map(t => t[3])[0]).toBe('mayak2');
  });
});

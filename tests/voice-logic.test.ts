import {describe, expect, it} from 'vitest';
import {STAYKI, TRACKS, lev, searchTracks, skey, tokenScore, trackName} from '../voice/src/tracks.js';
import {Streak, STREAKS, type StreakRule} from '../voice/src/streak.js';
import {DEF, normCfg} from '../voice/src/cfg.js';
import {F, judgeLeader, num, runClock, str, isMsg, type Comp} from '../voice/src/kc.js';
import {parsePlan} from '../voice/src/plan.js';
import {fmtClock} from '../voice/src/text.js';

const ids = (q: string): string[] => searchTracks(q).map(t => t[3]);

describe('поиск трасс', () => {
  it('skey: латиница, без мусора и повторов', () => {
    expect(skey('Стайки')).toBe('stayki');
    expect(skey('Ёлка')).toBe('elka');
    expect(skey('"Догони" картинг')).toBe('dogoni karting');
    expect(skey('Shikhana')).toBe('shihana');
    expect(skey('Phil')).toBe('fil');
    expect(skey('Wow')).toBe('vov');
    expect(skey('X-Ti')).toBe('ks ti');
    expect(skey('Jack')).toBe('jak');
    expect(skey('Ралли')).toBe('rali');
  });
  it('lev: Дамерау–Левенштейн', () => {
    expect(lev('', '')).toBe(0);
    expect(lev('abc', '')).toBe(3);
    expect(lev('', 'ab')).toBe(2);
    expect(lev('kitten', 'sitting')).toBe(3);
    expect(lev('ab', 'ba')).toBe(1);
    expect(lev('stayki', 'stakyi')).toBe(1);
    expect(lev('abc', 'abc')).toBe(0);
  });
  it('tokenScore', () => {
    expect(tokenScore('sta', ['stayki'])).toBe(1);
    expect(tokenScore('ayk', ['stayki'])).toBe(.85);
    expect(tokenScore('ay', ['stayki'])).toBe(0);
    expect(tokenScore('staiki', ['stayki'])).toBeCloseTo(.65);
    expect(tokenScore('abcdefgh', ['stayki'])).toBe(0);
  });
  it('находит по-русски, латиницей, в чужой раскладке и с опечаткой', () => {
    expect(ids('стайки')[0]).toBe('stayki');
    expect(ids('stayki')[0]).toBe('stayki');
    expect(ids('cnfqrb')[0]).toBe('stayki');
    expect(ids('стайкм')[0]).toBe('stayki');
    expect(ids('СТАЙКИ')[0]).toBe('stayki');
  });
  it('города и псевдонимы', () => {
    expect(ids('екб')).toContain('kartstart');
    expect(ids('питер')).toContain('fasttrack');
    expect(ids('турба')).toEqual(['turbakarting2']);
    expect(ids('маяк')).toEqual(['mayak', 'mayak2']);
    expect(ids('гокартинг')[0]).toBe('gokartingby');
    expect(ids('минск')).toEqual(expect.arrayContaining(['stayki', 'gokartingby']));
  });
  it('1–2 буквы — только начало слова', () => {
    expect(ids('ш')).toEqual(['icekarting', 'shikana', 'x-ti-leader', 'x-tipilot']);   // «ш» в чужой раскладке — «i»
    expect(ids('ик')).toEqual(['x-ti-leader', 'x-tipilot']);
  });
  it('мусор и пусто — ничего', () => {
    expect(ids('!!!@@@')).toEqual([]);
    expect(ids('12345')).toEqual([]);
    expect(ids('')).toEqual([]);
  });
  it('trackName', () => {
    expect(trackName(STAYKI)).toBe('Стайки (Smart Racing)');
    expect(trackName('нет')).toBe('');
    expect(new Set(TRACKS.map(t => t[0])).size).toBe(TRACKS.length);
  });
});

describe('Streak: серии приколдесов', () => {
  const report = STREAKS[0];
  it('правило report: 5 кругов подряд на 6-м месте и дальше', () => {
    expect(report).toMatchObject({id:'report', pos:[6, Infinity], laps:5});
  });
  it('фраза на 5-м круге серии, один раз', () => {
    const s = new Streak();
    const got = [1, 2, 3, 4, 5, 6, 7].map(n => s.lap('k', n, 13));
    expect(got).toEqual([null, null, null, null, 'report', null, null]);
  });
  it('круг вне позиций рвёт серию, потом снова можно', () => {
    const s = new Streak();
    for(const n of [1, 2, 3, 4]) expect(s.lap('k', n, 8)).toBeNull();
    expect(s.lap('k', 5, 5)).toBeNull();
    const again = [6, 7, 8, 9, 10].map(n => s.lap('k', n, 6));
    expect(again).toEqual([null, null, null, null, 'report']);
  });
  it('пропуск номера круга (обрыв связи) рвёт серию', () => {
    const s = new Streak();
    for(const n of [1, 2, 3, 4]) s.lap('k', n, 9);
    expect(s.lap('k', 6, 9)).toBeNull();
    expect([7, 8, 9].map(n => s.lap('k', n, 9))).toEqual([null, null, null]);
    expect(s.lap('k', 10, 9)).toBe('report');
  });
  it('после сказанной серии пропуск круга даёт новую', () => {
    const s = new Streak();
    for(const n of [1, 2, 3, 4, 5]) s.lap('k', n, 9);
    expect([7, 8, 9, 10, 11].map(n => s.lap('k', n, 9))).toEqual([null, null, null, null, 'report']);
  });
  it('без номера круга серия продолжается', () => {
    const s = new Streak();
    expect([null, null, null, null, null].map(n => s.lap('k', n, 7))).toEqual([null, null, null, null, 'report']);
  });
  it('смена заезда или карта — всё заново', () => {
    const s = new Streak();
    for(const n of [1, 2, 3, 4]) s.lap('a', n, 9);
    expect(s.lap('b', 5, 9)).toBeNull();
    expect(s.key).toBe('b');
    expect([6, 7, 8].map(n => s.lap('b', n, 9))).toEqual([null, null, null]);
    expect(s.lap('b', 9, 9)).toBe('report');
  });
  it('нет позиции — серия рвётся', () => {
    const s = new Streak();
    for(const n of [1, 2, 3, 4]) s.lap('k', n, 9);
    expect(s.lap('k', 5, null)).toBeNull();
    expect(s.s['report']?.n).toBe(0);
  });
  it('границы диапазона позиций', () => {
    const rules: StreakRule[] = [{id:'mid', pos:[2, 3], laps:1, say:[]}];
    const s = new Streak(rules);
    expect(s.lap('k', 1, 1)).toBeNull();
    expect(s.lap('k', 2, 2)).toBe('mid');
    expect(s.lap('k', 3, 4)).toBeNull();
    expect(s.lap('k', 4, 3)).toBe('mid');
  });
  it('на одном круге — одна фраза, первое правило; once — раз за заезд', () => {
    const rules: StreakRule[] = [
      {id:'a', pos:[1, 1], laps:2, say:[], once:true},
      {id:'b', pos:[1, 5], laps:2, say:[]},
    ];
    const s = new Streak(rules);
    expect(s.lap('k', 1, 1)).toBeNull();
    expect(s.lap('k', 2, 1)).toBe('a');
    expect(s.lap('k', 3, 1)).toBe('b');
    expect(s.lap('k', 4, 3)).toBeNull();
    expect(s.lap('k', 5, 1)).toBeNull();
    expect(s.lap('k', 6, 1)).toBeNull();   // a уже сказана (once), b в серии
    expect(s.lap('k', 7, 9)).toBeNull();
    expect(s.lap('k', 8, 1)).toBeNull();
    expect(s.lap('k', 9, 1)).toBe('b');
  });
});

describe('настройки', () => {
  const V = ['dmitry', 'radio', 'glados'];
  it('пусто и мусор — дефолты', () => {
    expect(normCfg({}, V)).toEqual(DEF);
    expect(normCfg(null, V)).toEqual(DEF);
    expect(normCfg('x', V)).toEqual(DEF);
  });
  it('строки из <select> → числа, неизвестные поля выбрасываются', () => {
    const c = normCfg({rep:'3', rate:'1.15', keep:'0', boost:2.5, simEvery:'20', fx:'radio', num:12}, V);
    expect(c).toMatchObject({rep:3, rate:1.15, keep:0, boost:2.5, simEvery:20, num:'12'});
    expect('fx' in c).toBe(false);
  });
  it('мусор в числах и булевых — дефолт', () => {
    expect(normCfg({rep:'abc', keep:'', sayPos:'yes', sayGap:true}, V)).toMatchObject({rep:2, keep:2, sayPos:false, sayGap:true});
    expect(normCfg({rep:null}, V).rep).toBe(2);
  });
  it('режимы лидера', () => {
    expect(normCfg({leaderMode:'best', leaderWhen:'each'}, V)).toMatchObject({leaderMode:'best', leaderWhen:'each'});
    expect(normCfg({leaderMode:'xxx', leaderWhen:'xxx'}, V)).toMatchObject({leaderMode:'off', leaderWhen:'new'});
  });
  it('старые и системные голоса → Димка, старая GLaDOS → новая', () => {
    expect(normCfg({voice:'nn:gladosSv'}, V).voice).toBe('nn:glados');
    expect(normCfg({voice:'Google русский'}, V).voice).toBe('nn:dmitry');
    expect(normCfg({voice:''}, V).voice).toBe('nn:dmitry');
    expect(normCfg({voice:'nn:dmitry'}, V).voice).toBe('nn:dmitry');
  });
});

describe('протокол Голоса', () => {
  it('num / str / isMsg', () => {
    expect(num(5)).toBe(5);
    expect(num('7')).toBe(7);
    expect(num(null)).toBeNaN();
    expect(num(undefined)).toBeNaN();
    expect(str(null)).toBe('');
    expect(str(12)).toBe('12');
    expect(isMsg({})).toBe(true);
    expect(isMsg([])).toBe(false);
    expect(isMsg(null)).toBe(false);
    expect(isMsg('x')).toBe(false);
  });
  it('runClock: время, круги, доп. круги, прошло', () => {
    expect(runClock({[F.FINISH_TYPE]:'finishByTime', [F.TIME_TO_GO]:600}, 5, fmtClock)).toEqual(['осталось', '9:55']);
    expect(runClock({[F.FINISH_TYPE]:'finishByLaps', [F.TOTAL_LAPS]:20, [F.LAPS_TO_GO]:5}, 0, fmtClock)).toEqual(['круг', '16/20']);
    expect(runClock({[F.FINISH_TYPE]:'finishByLaps', [F.TOTAL_LAPS]:20, [F.LAPS_TO_GO]:0}, 0, fmtClock)).toEqual(['круг', '20/20']);
    expect(runClock({[F.FINISH_TYPE]:'finishByLaps', [F.TOTAL_LAPS]:20}, 0, fmtClock)).toEqual(['круг', '20/20']);
    expect(runClock({[F.FINISH_TYPE]:'extraLaps', [F.LAPS_TO_GO]:2}, 0, fmtClock)).toEqual(['осталось кругов', '2']);
    expect(runClock({[F.RACE_TIME]:70}, 3, fmtClock)).toEqual(['прошло', '1:13']);
    expect(runClock({[F.FINISH_TYPE]:'finishByLaps', [F.TOTAL_LAPS]:0, [F.RACE_TIME]:1}, 0, fmtClock)).toEqual(['прошло', '0:01']);
    expect(runClock({}, 0, fmtClock)).toBeNull();
  });
});

describe('judgeLeader', () => {
  const kart = (pos: number, best: number, last: number): Comp => ({[F.POS]:pos, [F.BEST]:best, [F.LAST1]:last});
  const comp = {a:kart(1, 63000, 64000), b:kart(2, 62500, 65000), me:kart(3, 64000, 64100)};
  it('p1best: лучший круг лидера по позиции', () => {
    expect(judgeLeader(comp, 'me', 'p1best', null, 1)).toEqual({leader:63000, raw:63000, lid:'a', me1:false, fresh:true});
  });
  it('p1last: последний круг лидера', () => {
    expect(judgeLeader(comp, 'me', 'p1last', null, 1)).toMatchObject({leader:64000, lid:'a'});
  });
  it('best: лучший круг заезда у кого угодно', () => {
    expect(judgeLeader(comp, 'me', 'best', null, 1)).toMatchObject({leader:62500, lid:'b', me1:false});
    expect(judgeLeader(comp, 'b', 'best', null, 1)).toMatchObject({me1:true});
  });
  it('мы лидер', () => {
    expect(judgeLeader(comp, 'a', 'p1best', null, 1)).toMatchObject({leader:null, lid:'me', me1:true});
  });
  it('нет лидера и нулевые времена', () => {
    expect(judgeLeader({me:kart(2, 0, 0)}, 'me', 'p1best', null, 1)).toMatchObject({leader:null, lid:null, me1:false});
    expect(judgeLeader({a:kart(1, 0, 0), me:kart(2, 0, 0)}, 'me', 'p1best', null, 1)).toMatchObject({leader:null, raw:0, lid:'a'});
    expect(judgeLeader({a:kart(2, 0, 0)}, 'a', 'best', null, 1)).toMatchObject({leader:null, lid:null});
  });
  it('«только когда улучшил»: тот же лидер с тем же временем — не свежо', () => {
    const said = {epoch:1, lid:'a', val:63000};
    expect(judgeLeader(comp, 'me', 'p1best', said, 1).fresh).toBe(false);
    expect(judgeLeader(comp, 'me', 'p1best', {...said, val:63500}, 1).fresh).toBe(true);
    expect(judgeLeader(comp, 'me', 'p1best', {...said, val:62000}, 1).fresh).toBe(false);
    expect(judgeLeader(comp, 'me', 'p1best', {...said, lid:'b'}, 1).fresh).toBe(true);
    expect(judgeLeader(comp, 'me', 'p1best', said, 2).fresh).toBe(true);
    expect(judgeLeader(comp, 'me', 'p1best', {...said, val:null}, 1).fresh).toBe(false);
  });
  it('p1last: свежо, когда последний круг лидера стал его лучшим', () => {
    const c2 = {a:kart(1, 63000, 63000), me:kart(2, 64000, 64000)};
    expect(judgeLeader(c2, 'me', 'p1last', {epoch:1, lid:'a', val:64000}, 1).fresh).toBe(true);
    expect(judgeLeader(c2, 'me', 'p1last', {epoch:1, lid:'a', val:63000}, 1).fresh).toBe(false);
    expect(judgeLeader(comp, 'me', 'p1last', {epoch:1, lid:'a', val:1}, 1).fresh).toBe(false);
  });
});

describe('план симулятора', () => {
  it('разворачивает повторы', () => {
    expect(parsePlan('13*3 5 x r')).toEqual(['13', '13', '13', '5', 'x', 'r']);
    expect(parsePlan('X*2, R;7')).toEqual(['x', 'x', 'r', '7']);
  });
  it('пусто — случайные позиции', () => {
    expect(parsePlan('')).toEqual([]);
    expect(parsePlan(null)).toEqual([]);
    expect(parsePlan('  ')).toEqual([]);
  });
  it('непонятное слово возвращается как есть', () => {
    expect(parsePlan('13*3 abc 5')).toBe('abc');
    expect(parsePlan('5*')).toBe('5*');
    expect(parsePlan('*5')).toBe('*5');
  });
  it('*0 — ни одного круга', () => {
    expect(parsePlan('5*0 7')).toEqual(['7']);
  });
});

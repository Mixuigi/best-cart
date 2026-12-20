// Режимы озвучки, разрывы до соперников, фраза на круге, предупреждения о финише
import {describe, expect, it} from 'vitest';
import {DEF_SAY, PRESETS, modeIds, modeName, normModes, normSay, sameSay, type Say} from '../voice/src/modes.js';
import {DEF, normCfg, sayOf} from '../voice/src/cfg.js';
import {bestGap, lapSeq, newHist, rivalKeys, trackGap, type LapInfo, type Rival} from '../voice/src/lapsay.js';
import {F, finishCue, type Comp} from '../voice/src/kc.js';
import {MODE_CLIPS, MODE_PHR, gapVal, keyText, lapWord, seqText} from '../voice/src/text.js';
import {VOICES} from '../voice/src/voices.js';

const V = Object.keys(VOICES);
const say = (o: Partial<Say> = {}): Say => ({...DEF_SAY, sayPos:true, sayPb:true, leaderMode:'p1best', ...o});   // прежние умолчания: тесты про сборку фразы

describe('normSay', () => {
  it('мусор и чужие значения — из base', () => {
    expect(normSay(null)).toEqual(DEF_SAY);
    expect(normSay({lapAs:'x', ahead:'x', behind:1, gapBy:'x', leaderMode:'x', leaderWhen:'x', rep:'abc', every:'', trend:'yes'})).toEqual(DEF_SAY);
    const base = say({ahead:'time', rep:3});
    expect(normSay({}, base)).toEqual(base);
  });
  it('каждое поле своим типом', () => {
    const raw = {rep:'1', every:'3', lapAs:'pb', ahead:'both', behind:'gap', gapBy:'best', leaderMode:'best', leaderWhen:'each',
      lapNum:true, sayPos:false, sayGap:true, sayPb:false, trend:true, blue:true, finish:true, kartCmp:'last'};
    expect(normSay(raw)).toEqual({...raw, rep:1, every:3, karts:[]});
  });
  it('номера картов: пустые и битые выкидываются, what по умолчанию — отставание', () => {
    expect(normSay({karts:[{num:'12', what:'time'}, {num:''}, {num:5}, null, 'x', {num:'7д', what:'zzz'}, {num:'3'}]}).karts)
      .toEqual([{num:'12', what:'time'}, {num:'7д', what:'gap'}, {num:'3', what:'gap'}]);
    expect(normSay({karts:'12'}).karts).toEqual([]);
  });
  it('base не портится правкой результата', () => {
    const base = say({karts:[{num:'1', what:'gap'}]}), s = normSay({}, base);
    s.karts[0]!.what = 'time';
    expect(base.karts[0]!.what).toBe('gap');
  });
});

describe('режимы', () => {
  it('готовые: тренировка, квалификация, гонка, дуэль, тихий', () => {
    expect(Object.values(PRESETS).map(p => p.name)).toEqual(['Тренировка', 'Квалификация', 'Sprint race', 'Iron kart', 'Дуэль', 'Тихий']);
    expect(PRESETS['race']?.say).toMatchObject({lapNum:true, ahead:'gap', behind:'gap', trend:true, blue:true, finish:true, leaderMode:'off'});
    expect(PRESETS['iron']?.say).toMatchObject({lapNum:true, sayGap:true, every:2});
    expect(PRESETS['quali']?.say).toMatchObject({gapBy:'best', sayGap:true, ahead:'gap'});
    expect(PRESETS['quiet']?.say).toMatchObject({lapAs:'pb', sayPos:false, finish:true});
    expect(PRESETS['train']?.say).toMatchObject({lapAs:'both', sayPos:false, leaderMode:'off'});
    for(const p of Object.values(PRESETS)) expect(normSay(p.say)).toEqual(p.say);   // все поля валидные
    expect(PRESETS['quali']?.say).toMatchObject({sayPos:true, sayPb:true, leaderMode:'p1best'});   // готовые — от прежних умолчаний
    expect(DEF_SAY).toMatchObject({sayPos:false, sayPb:false, leaderMode:'off', sayGap:false, lapNum:false, ahead:'off', behind:'off', karts:[]});   // по умолчанию — только время
  });
  it('normModes: свои u<число> и правки готовых, имя обрезается, мусор выкидывается', () => {
    const m = normModes({u1:{name:'  Мой  ', say:{ahead:'time'}}, race:{name:'X', say:{rep:3}}, hack:{name:'x'}, u2:null, u3:{name:'', say:null}, u4:{name:'a'.repeat(50)}});
    expect(Object.keys(m)).toEqual(['u1', 'race', 'u3', 'u4']);
    expect(m['u1']).toEqual({name:'Мой', say:{...DEF_SAY, ahead:'time'}});
    expect(m['race']?.say).toEqual({...PRESETS['race']?.say, rep:3});   // недостающее — из готового
    expect(m['u3']?.name).toBe('Мой режим');
    expect(m['u4']?.name).toHaveLength(30);
    expect(normModes(null)).toEqual({});
    expect(normModes('x')).toEqual({});
  });
  it('имена и порядок', () => {
    const m = normModes({u5:{name:'Свой'}, race:{name:'X'}});
    expect(modeIds(m)).toEqual(['train', 'quali', 'race', 'iron', 'duel', 'quiet', 'u5']);
    expect(modeName(m, 'race')).toBe('Sprint race');
    expect(modeName(m, 'u5')).toBe('Свой');
    expect(modeName(m, '')).toBe('Без режима');
  });
  it('sameSay', () => {
    expect(sameSay(say(), say())).toBe(true);
    expect(sameSay(say(), say({trend:true}))).toBe(false);
  });
});

describe('cfg и режим', () => {
  it('mode — только существующий', () => {
    expect(normCfg({mode:'race'}, V).mode).toBe('race');
    expect(normCfg({mode:'u9'}, V).mode).toBe('');
    expect(normCfg({mode:'u9', modes:{u9:{name:'a'}}}, V).mode).toBe('u9');
    expect(normCfg({mode:5}, V).mode).toBe('');
  });
  it('sayOf: без режима — поля cfg, готовый — его, изменённый — запись', () => {
    expect(sayOf(normCfg({rep:3, ahead:'gap'}, V))).toEqual({...DEF_SAY, rep:3, ahead:'gap'});
    expect(sayOf(normCfg({mode:'quiet', rep:3}, V))).toEqual(PRESETS['quiet']?.say);
    expect(sayOf(normCfg({mode:'quiet', modes:{quiet:{say:{rep:3}}}}, V))).toEqual({...PRESETS['quiet']?.say, rep:3});
    expect(sayOf({...DEF, mode:'nope'})).toEqual(DEF_SAY);
  });
});

const C = (pos: number, laps: number, extra: Comp = {}): Comp => ({[F.POS]:pos, [F.LAPS]:laps, ...extra});
describe('разрывы', () => {
  it('на трассе: по DIFF одного и того же круга', () => {
    const h = newHist(); h.diff = {a:{5:1000, 6:1500}, b:{5:1800, 6:2300}};
    const comp = {a:C(2, 6), b:C(3, 6)};
    expect(trackGap(h, comp, 'a', 'b')).toBe(800);
    h.diff['b']![6] = 2000;
    expect(trackGap(h, comp, 'a', 'b')).toBe(500);
    expect(trackGap(h, comp, 'a', 'b', 1)).toBe(800);      // круг назад — для «как меняется»
  });
  it('задний ещё не доехал круг — берётся последний общий', () => {
    const h = newHist(); h.diff = {me:{5:1000, 6:900}, b:{5:2500}};
    expect(trackGap(h, {me:C(2, 6), b:C(3, 5)}, 'me', 'b')).toBe(1500);
  });
  it('круговые (DIFF в кругах) — по моментам пересечения', () => {
    const h = newHist(); h.diff = {a:{4:-1}, b:{4:-1}}; h.at = {a:{4:10000}, b:{4:12500}};
    expect(trackGap(h, {a:C(5, 4), b:C(6, 4)}, 'a', 'b')).toBe(2500);
  });
  it('на круг и больше — в кругах', () => {
    const h = newHist(); h.diff = {a:{9:0}, b:{7:-2}};
    expect(trackGap(h, {a:C(1, 9), b:C(4, 7)}, 'a', 'b')).toBe(-2);
    expect(trackGap(h, {a:C(1, 9), b:C(4, 9)}, 'a', 'b')).toBe(null);
    expect(trackGap(h, {a:C(1, 9), b:C(4, 7)}, 'a', 'b', 1)).toBe(null);
    expect(trackGap(newHist(), {}, 'a', 'b')).toBe(null);
  });
  it('нулевой и отрицательный разрыв — не разрыв', () => {
    const h = newHist(); h.diff = {a:{3:1000}, b:{3:1000}}; h.at = {a:{3:5}, b:{3:5}};
    expect(trackGap(h, {a:C(1, 3), b:C(2, 3)}, 'a', 'b')).toBe(null);
  });
  it('по лучшему кругу', () => {
    const comp = {a:{[F.BEST]:60000}, b:{[F.BEST]:60750}, c:{[F.BEST]:0}};
    expect(bestGap(comp, 'a', 'b')).toBe(750);
    expect(bestGap(comp, 'b', 'a')).toBe(null);
    expect(bestGap(comp, 'a', 'c')).toBe(null);
  });
});

describe('больше минуты и в кругах', () => {
  it('отставание 1:05.30 — как время круга', () => {
    expect(gapVal(65300)).toEqual(['f1', ',', 'z5', ',', 'n30']);
    expect(gapVal(800)).toEqual(['n0', ',', 'n80']);
    expect(gapVal(-2)).toEqual(['n2', 'lap2']);
    expect(gapVal(-10000)).toEqual([]);
    expect(gapVal(0)).toEqual([]);
    expect([1, 2, 5, 11, 21, 22, 25, 111].map(lapWord)).toEqual(['lap1', 'lap2', 'lap5', 'lap5', 'lap1', 'lap2', 'lap5', 'lap5']);
  });
});

const R = (o: Partial<Rival> = {}): Rival => ({lead:[], kart:false, side:'ahead', what:'gap', gap:800, prev:null, lt:64100, cmp:'track', ...o});
const txt = (k: ReturnType<typeof rivalKeys>): string => seqText(k);
describe('фраза про соперника', () => {
  it('впереди/позади: отставание, время, оба', () => {
    expect(txt(rivalKeys(R(), say()))).toBe('От пилота впереди отстаёшь на, ноль, восемьдесят.');
    expect(txt(rivalKeys(R({side:'behind', gap:1200}), say()))).toBe('Пилот позади отстаёт от тебя на, один, двадцать.');
    expect(txt(rivalKeys(R({gap:-2}), say()))).toBe('От пилота впереди отстаёшь на, два круга.');
    expect(txt(rivalKeys(R({what:'time'}), say()))).toBe('Пилот впереди, его круг, одна, ноль четыре, десять.');
    expect(txt(rivalKeys(R({side:'behind', what:'time'}), say()))).toBe('Пилот позади, его круг, одна, ноль четыре, десять.');
    expect(txt(rivalKeys(R({what:'both'}), say()))).toBe('От пилота впереди отстаёшь на, ноль, восемьдесят, его круг, одна, ноль четыре, десять.');
    expect(rivalKeys(R({gap:null}), say())).toEqual([]);
    expect(rivalKeys(R({what:'time', lt:null}), say())).toEqual([]);
  });
  it('впереди/позади по лучшему кругу', () => {
    expect(txt(rivalKeys(R(), say({gapBy:'best'})))).toBe('Пилот впереди, лучший круг быстрее твоего на, ноль, восемьдесят.');
    expect(txt(rivalKeys(R({side:'behind'}), say({gapBy:'best'})))).toBe('Пилот позади, лучший круг медленнее твоего на, ноль, восемьдесят.');
  });
  it('карт из списка: время, оба, тренда нет', () => {
    const k = R({lead:['n2'], kart:true, gap:1340, cmp:'last'}), F = 'Карт два, последний круг быстрее твоего на, один, тридцать четыре.';
    expect(txt(rivalKeys(k, say()))).toBe(F);
    expect(txt(rivalKeys({...k, what:'time', lt:65670}, say()))).toBe('Карт два, его круг, одна, ноль пять, шестьдесят семь.');
    expect(txt(rivalKeys({...k, what:'both'}, say()))).toBe(F + ' Карт два, его круг, одна, ноль четыре, десять.');
    expect(txt(rivalKeys({...k, prev:2000}, say({trend:true})))).toBe(F);
    expect(rivalKeys({...k, gap:null}, say())).toEqual([]);
    expect(rivalKeys({...k, what:'time', lt:null}, say())).toEqual([]);
  });
  it('карт из списка: по кругам', () => {
    const k = R({lead:['n2'], kart:true, gap:340, cmp:'best'});
    expect(txt(rivalKeys(k, say()))).toBe('Карт два, лучший круг быстрее твоего на, ноль, тридцать четыре.');
    expect(txt(rivalKeys({...k, side:'behind'}, say()))).toBe('Карт два, лучший круг медленнее твоего на, ноль, тридцать четыре.');
    expect(txt(rivalKeys({...k, cmp:'last'}, say()))).toBe('Карт два, последний круг быстрее твоего на, ноль, тридцать четыре.');
    expect(txt(rivalKeys({...k, side:'behind', cmp:'last'}, say()))).toBe('Карт два, последний круг медленнее твоего на, ноль, тридцать четыре.');
  });
  it('как меняется разрыв: впереди', () => {
    const s = say({trend:true}), A = 'От пилота впереди отстаёшь на, ', C = 'Догоняешь пилота впереди на, ';
    expect(txt(rivalKeys(R({gap:800, prev:1100}), s))).toBe(A + 'ноль, восемьдесят. ' + C + 'ноль, тридцать, за круг. Догонишь через три круга.');
    expect(txt(rivalKeys(R({gap:2000, prev:2300}), s))).toBe(A + 'два, ноль ноль. ' + C + 'ноль, тридцать, за круг.');   // через 7 — не говорим
    expect(txt(rivalKeys(R({gap:300, prev:600}), s))).toBe(A + 'ноль, тридцать. ' + C + 'ноль, тридцать, за круг. Догонишь через один круг.');
    expect(txt(rivalKeys(R({gap:1100, prev:800}), s))).toBe(A + 'один, десять. Разрыв растёт на, ноль, тридцать, за круг.');
    expect(txt(rivalKeys(R({gap:800, prev:850}), s))).toBe(A + 'ноль, восемьдесят.');   // меньше 0.1 — шум
    expect(txt(rivalKeys(R({gap:800, prev:900}), s))).toBe(A + 'ноль, восемьдесят. ' + C + 'ноль, десять, за круг.');
    expect(txt(rivalKeys(R({gap:800, prev:1100}), say()))).toBe(A + 'ноль, восемьдесят.');            // выключено
    expect(txt(rivalKeys(R({gap:800, prev:1100}), say({trend:true, gapBy:'best'})))).toBe('Пилот впереди, лучший круг быстрее твоего на, ноль, восемьдесят.');
    expect(txt(rivalKeys(R({gap:-1, prev:1100}), s))).toBe(A + 'один круг.');
    expect(txt(rivalKeys(R({gap:800, prev:-1}), s))).toBe(A + 'ноль, восемьдесят.');
  });
  it('как меняется разрыв: позади', () => {
    const s = say({trend:true}), B = 'Пилот позади отстаёт от тебя на, ';
    expect(txt(rivalKeys(R({side:'behind', gap:800, prev:1100}), s))).toBe(B + 'ноль, восемьдесят. Пилот позади догоняет на, ноль, тридцать, за круг.');
    expect(txt(rivalKeys(R({side:'behind', gap:1100, prev:800}), s))).toBe(B + 'один, десять. Отрываешься на, ноль, тридцать, за круг.');
  });
});

const L = (o: Partial<LapInfo> = {}): LapInfo => ({n:6, lt:64320, pb:false, prevBest:null, pos:3, gap:null, me1:false, leader:null, sayLeader:false,
  leaderKey:'ldbest', taunt:null, rivals:[], doRivals:true, blue:false, finish:null, ...o});
const line = (s: Say, x: LapInfo): string => seqText(lapSeq(s, x).flat());
describe('фраза на круге', () => {
  it('как раньше: время ×N, позиция', () => {
    expect(line(say(), L())).toBe('одна, ноль четыре, тридцать два. одна, ноль четыре, тридцать два. Позиция три.');
    expect(line(say({rep:1, sayPos:false}), L())).toBe('одна, ноль четыре, тридцать два.');
  });
  it('счёт кругов перед временем', () => {
    expect(line(say({rep:1, sayPos:false, lapNum:true}), L())).toBe('Проехал шесть кругов. одна, ноль четыре, тридцать два.');
    expect(line(say({rep:1, sayPos:false, lapNum:true}), L({n:1}))).toBe('Проехал один круг. одна, ноль четыре, тридцать два.');
    expect(line(say({rep:1, sayPos:false, lapNum:true}), L({n:22}))).toBe('Проехал двадцать два круга. одна, ноль четыре, тридцать два.');
    expect(line(say({rep:1, sayPos:false, lapNum:true}), L({n:null}))).toBe('одна, ноль четыре, тридцать два.');
    expect(line(say({rep:1, sayPos:false, lapNum:true}), L({n:150}))).toBe('одна, ноль четыре, тридцать два.');
    expect(line(say({rep:1, sayPos:false}), L())).toBe('одна, ноль четыре, тридцать два.');
  });
  it('своё время: плюс к лучшему, оба, только лучший', () => {
    const x = L({prevBest:64000});
    expect(line(say({rep:1, sayPos:false, lapAs:'delta'}), x)).toBe('Ты медленнее лучшего на, ноль, тридцать два.');
    expect(line(say({rep:2, sayPos:false, lapAs:'delta'}), x)).toBe('Ты медленнее лучшего на, ноль, тридцать два. Ты медленнее лучшего на, ноль, тридцать два.');
    expect(line(say({rep:1, sayPos:false, lapAs:'both'}), x)).toBe('одна, ноль четыре, тридцать два. Ты медленнее лучшего на, ноль, тридцать два.');
    expect(line(say({rep:1, sayPos:false, lapAs:'delta'}), L())).toBe('одна, ноль четыре, тридцать два.');           // лучшего ещё нет
    expect(line(say({rep:1, sayPos:false, sayPb:false, lapAs:'delta'}), L({pb:true, prevBest:65000}))).toBe('одна, ноль четыре, тридцать два.');
    expect(line(say({rep:1, sayPos:false, lapAs:'delta'}), L({prevBest:64320}))).toBe('одна, ноль четыре, тридцать два.');   // ровно лучший
    expect(line(say({rep:1, sayPos:false, lapAs:'pb'}), x)).toBe('');
    expect(line(say({rep:1, sayPos:false, lapAs:'pb'}), L({pb:true}))).toBe('одна, ноль четыре, тридцать два. Твой лучший круг!');
  });
  it('порядок: время, приколдес, рекорд, позиция, финиш, лидер-отставание, синий, соперники, лидер', () => {
    const s = say({rep:1, sayGap:true});
    const x = L({pb:true, taunt:['report1', '.'], finish:'min1', gap:1500, blue:true, rivals:[R()], sayLeader:true, leader:63000});
    expect(line(s, x)).toBe('одна, ноль четыре, тридцать два. Я запишу в свой отчёт твои результаты. Твой лучший круг! Позиция три. Осталась минута. '
      + 'Отставание от лидера, один, пятьдесят. Сзади лидер, пропусти. От пилота впереди отстаёшь на, ноль, восемьдесят. Лучший круг лидера: одна, ноль три, ноль ноль.');
  });
  it('соперники — только на нужном круге; лидер и «ты лидер»', () => {
    expect(line(say({rep:1, sayPos:false}), L({rivals:[R()], doRivals:false}))).toBe('одна, ноль четыре, тридцать два.');
    expect(line(say({rep:1, sayPos:false}), L({sayLeader:true, me1:true}))).toBe('одна, ноль четыре, тридцать два. Ты лидер!');
    expect(line(say({rep:1, sayPos:false, leaderMode:'off'}), L({sayLeader:true, me1:true}))).toBe('одна, ноль четыре, тридцать два.');
    expect(line(say({rep:1, sayPos:false, sayGap:true}), L({pos:1, gap:1500}))).toBe('одна, ноль четыре, тридцать два.');
  });
  it('куски отдельно: приложение выкидывает кусок без записанных фраз', () => {
    const parts = lapSeq(say({rep:1, sayPos:false}), L({rivals:[R()]}));
    expect(parts).toEqual([['f1', ',', 'z4', ',', 'n32', '.'], ['ahdgap', ',', 'na', ',', 'n0', ',', 'n80', '.']]);
  });
});

describe('финиш', () => {
  const T = (ttg: number, at?: number): Record<number, string | number> & {at?: number} => ({[F.FINISH_TYPE]:'finishByTime', [F.TIME_TO_GO]:ttg, ...(at != null ? {at} : {})});
  it('по времени: пять минут и минута, «последний круг» — нет (флаг бывает позже нуля)', () => {
    expect(finishCue(T(290), 0)).toBe('min5');
    expect(finishCue(T(241), 0)).toBe('min5');
    expect(finishCue(T(240), 0)).toBe(null);
    expect(finishCue(T(301), 0)).toBe(null);
    expect(finishCue(T(60), 0)).toBe('min1');
    expect(finishCue(T(1), 0)).toBe('min1');
    expect(finishCue(T(61), 0)).toBe(null);
    expect(finishCue(T(0), 0)).toBe(null);
    expect(finishCue(T(70, 1000), 11000)).toBe('min1');   // 10 с прошло с обновления
    expect(finishCue({[F.FINISH_TYPE]:'finishByTime'}, 0)).toBe(null);
  });
  it('по кругам — пока молчим', () => {
    expect(finishCue({[F.FINISH_TYPE]:'finishByLaps', [F.LAPS_TO_GO]:1}, 0)).toBe(null);
    expect(finishCue({[F.FINISH_TYPE]:'extraLaps', [F.LAPS_TO_GO]:'1'}, 0)).toBe(null);
  });
});

describe('тексты фраз режимов', () => {
  it('все ключи с текстом', () => {
    expect(MODE_CLIPS).toEqual(Object.keys(MODE_PHR));
    expect(MODE_PHR['min1']).toBe('Осталась минута.');
    for(const k of MODE_CLIPS) expect(keyText(k)).toBe(MODE_PHR[k]);
  });
});

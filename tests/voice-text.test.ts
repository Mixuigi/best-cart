import {describe, expect, it} from 'vitest';
import {CLIP_KEYS, GL, HI, PHR, esc, fmt, fmtClock, fmtGap, cleanKart, gapKeys, kartKeys, keyText, lapKeys, normKart, numKey, sameKart, pick, seqLines, seqText, words} from '../voice/src/text.js';

describe('words', () => {
  it('числа до 19 и десятки', () => {
    expect(words(0)).toBe('ноль');
    expect(words(19)).toBe('девятнадцать');
    expect(words(20)).toBe('двадцать');
    expect(words(32)).toBe('тридцать два');
    expect(words(99)).toBe('девяносто девять');
  });
  it('женский род только для 1 и 2', () => {
    expect(words(1, true)).toBe('одна');
    expect(words(2, true)).toBe('две');
    expect(words(21, true)).toBe('двадцать одна');
    expect(words(3, true)).toBe('три');
    expect(words(1)).toBe('один');
  });
  it('вне 0..99 и дробные — цифрами', () => {
    expect(words(100)).toBe('100');
    expect(words(-1)).toBe('-1');
    expect(words(1.5)).toBe('1.5');
  });
});

describe('lapKeys', () => {
  it('минуты, секунды с нулём, сотые', () => {
    expect(lapKeys(64326)).toEqual(['f1', ',', 'z4', ',', 'n32']);
    expect(lapKeys(125070)).toEqual(['f2', ',', 'z5', ',', 'z7']);
    expect(lapKeys(185990)).toEqual(['n3', ',', 'z5', ',', 'n99']);
  });
  it('без минут — секунды без «ноль»', () => {
    expect(lapKeys(59999)).toEqual(['n59', ',', 'n99']);
    expect(lapKeys(5000)).toEqual(['n5', ',', 'z0']);
  });
  it('тысячные отбрасываются, ровно 10 секунд — n10', () => {
    expect(lapKeys(10009)).toEqual(['n10', ',', 'z0']);
    expect(lapKeys(60000)).toEqual(['f1', ',', 'z0', ',', 'z0']);
  });
  it('100+ минут — n0 вместо числа', () => {
    expect(lapKeys(100*60000)[0]).toBe('n0');
  });
});

describe('gapKeys', () => {
  it('мс — как время круга', () => {
    expect(gapKeys(1500)).toEqual(['gap', ',', 'n1', ',', 'n50', '.']);
  });
  it('круги со склонением', () => {
    expect(gapKeys(-1)).toEqual(['gap', ',', 'n1', 'lap1', '.']);
    expect(gapKeys(-3)).toEqual(['gap', ',', 'n3', 'lap2', '.']);
    expect(gapKeys(-4)).toEqual(['gap', ',', 'n4', 'lap2', '.']);
    expect(gapKeys(-5)).toEqual(['gap', ',', 'n5', 'lap5', '.']);
    expect(gapKeys(-11)).toEqual(['gap', ',', 'n11', 'lap5', '.']);
    expect(gapKeys(-14)).toEqual(['gap', ',', 'n14', 'lap5', '.']);
    expect(gapKeys(-21)).toEqual(['gap', ',', 'n21', 'lap1', '.']);
    expect(gapKeys(-22)).toEqual(['gap', ',', 'n22', 'lap2', '.']);
    expect(gapKeys(-20)).toEqual(['gap', ',', 'n20', 'lap5', '.']);
  });
  it('100+ кругов, ноль и мусор — молчим', () => {
    expect(gapKeys(-100)).toEqual([]);
    expect(gapKeys(-9999)).toEqual([]);
    expect(gapKeys(-10000)).toEqual([]);
    expect(gapKeys(0)).toEqual([]);
    expect(gapKeys(NaN)).toEqual([]);
  });
});

describe('форматирование', () => {
  it('fmt', () => {
    expect(fmt(64326)).toBe('1:04.32');
    expect(fmt(59999)).toBe('59.99');
    expect(fmt(5000)).toBe('5.00');
    expect(fmt(0)).toBe('—');
    expect(fmt(-5)).toBe('—');
    expect(fmt(null)).toBe('—');
    expect(fmt(undefined)).toBe('—');
    expect(fmt(NaN)).toBe('—');
  });
  it('fmtGap', () => {
    expect(fmtGap(1700)).toBe('+1.70');
    expect(fmtGap(-2)).toBe('+2 кр.');
    expect(fmtGap(-9999)).toBe('+9999 кр.');
    expect(fmtGap(-10000)).toBe('—');
    expect(fmtGap(0)).toBe('—');
    expect(fmtGap(null)).toBe('—');
  });
  it('fmtClock', () => {
    expect(fmtClock(0)).toBe('0:00');
    expect(fmtClock(65)).toBe('1:05');
    expect(fmtClock(3600)).toBe('1:00:00');
    expect(fmtClock(5*3600 - 1)).toBe('4:59:59');
    expect(fmtClock(-10)).toBe('0:00');
    expect(fmtClock(59.6)).toBe('1:00');
  });
  it('esc', () => {
    expect(esc('<b a="1">&</b>')).toBe('&lt;b a=&quot;1&quot;&gt;&amp;&lt;/b&gt;');
    expect(esc(null)).toBe('');
    expect(esc(5)).toBe('5');
  });
});

describe('ключи и тексты', () => {
  it('numKey', () => {
    expect(numKey(0)).toBe('n0');
    expect(numKey(99)).toBe('n99');
    expect(numKey(100)).toBeNull();
    expect(numKey(-1)).toBeNull();
    expect(numKey(2.5)).toBeNull();
  });
  it('CLIP_KEYS: числа, «ноль N», одна/две и все слова', () => {
    expect(CLIP_KEYS).toHaveLength(100 + 10 + 2 + Object.keys(PHR).length);
    expect(new Set(CLIP_KEYS).size).toBe(CLIP_KEYS.length);
    expect(CLIP_KEYS).toContain('z9');
    expect(CLIP_KEYS).toContain('mybest');
  });
  it('keyText', () => {
    expect(keyText('n32')).toBe('тридцать два');
    expect(keyText('z4')).toBe('ноль четыре');
    expect(keyText('f1')).toBe('одна');
    expect(keyText('f2')).toBe('две');
    expect(keyText('pos')).toBe('Позиция');
    expect(keyText('hi_dmitry')).toBe(HI['hi_dmitry']);
    expect(keyText('gl_turn')).toBe(GL['gl_turn']);
  });
  it('seqText — как в логе симулятора', () => {
    expect(seqText(['f1', ',', 'z4', ',', 'n32', '.', 'pos', 'n5', '.'])).toBe('одна, ноль четыре, тридцать два. Позиция пять.');
    expect(seqText([1.6, 'report1', 1.0, 'report2', '.'])).toBe('… Я запишу в свой отчёт твои результаты. … Их никто не увидит.');
    expect(seqText(['mybest', '.'])).toBe('Твой лучший круг!');
  });
  it('seqLines — фразы для системного голоса', () => {
    expect(seqLines(['f1', ',', 'z4', '.', 'leader', ',', 'n5'])).toEqual(['одна, ноль четыре', 'Лидер:, пять']);
    expect(seqLines([0.6, 'gl_turn', '.'])).toEqual([GL['gl_turn']]);
    expect(seqLines(['.', '.'])).toEqual([]);
  });
  it('pick не повторяет прошлый', () => {
    expect(pick(['a', 'b'], 'a', () => 0)).toBe('b');
    expect(pick(['a', 'b'], 'a', () => 0.99)).toBe('b');
    expect(pick(['a', 'b', 'c'], 'b', () => 0.99)).toBe('c');
    expect(pick(['a'], 'a', () => 0)).toBe('a');
    expect(pick([], null, () => 0)).toBeUndefined();
  });
});

describe('номер карта с буквой', () => {
  it('латиница-двойник, регистр и пробелы не мешают сравнению', () => {
    expect(normKart(' 12a ')).toBe('12А');
    expect(sameKart('12А', '12a')).toBe(true);
    expect(sameKart('12B', '12в')).toBe(true);
    expect(sameKart('12Ё', '12е')).toBe(true);
    expect(sameKart('12', '12А')).toBe(false);
    expect(sameKart('12D', '12Д')).toBe(false);
    expect(sameKart('', '')).toBe(false);
  });
  it('ввод: только цифры и русские буквы', () => {
    expect(cleanKart(' 12а ')).toBe('12А');
    expect(cleanKart('12b')).toBe('12');
    expect(cleanKart('1-2ё')).toBe('12Ё');
  });
  it('ключи: число целиком, русские буквы названиями, латиница молчит, длинное число по цифрам', () => {
    expect(kartKeys('12А')).toEqual(['n12', 'b_a']);
    expect(kartKeys('а7')).toEqual(['b_a', 'n7']);
    expect(kartKeys('07')).toEqual(['n7']);
    expect(kartKeys('12В')).toEqual(['n12', 'b_v']);
    expect(kartKeys('12Ё')).toEqual(['n12', 'b_e']);
    expect(kartKeys('12B')).toEqual(['n12']);
    expect(kartKeys('105')).toEqual(['n1', 'n0', 'n5']);
    expect(kartKeys('1-2')).toEqual(['n1', 'n2']);
    expect(keyText('b_b')).toBe('бэ');
    expect(seqText(['watch', ...kartKeys('5х')])).toBe('Слежу за картом пять ха');
  });
});

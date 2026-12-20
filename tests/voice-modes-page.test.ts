// @vitest-environment jsdom
/// <reference types="node" />
// Режимы на странице: выбор, правка, сброс готового, свои (до 10), номера картов, соперники в симуляторе
import {describe, expect, it, vi} from 'vitest';
import {MODE_CLIPS} from '../voice/src/text.js';
import {$, boot, heard, hooks, log} from './page-env.js';

hooks();
const saved = (): Record<string, unknown> => JSON.parse(localStorage.getItem('lapvoice.v1') ?? '{}');
const sel = (s: string): HTMLSelectElement => $(s) as HTMLSelectElement;
const pickMode = (v: string): void => { const m = sel('#mode'); m.value = v; m.dispatchEvent(new Event('change')); };
const on = (s: string): string | null => $(s).getAttribute('aria-checked');

describe('режимы: экран', () => {
  it('без режима правки идут в поля как раньше; готовый показывает свои настройки', async () => {
    await boot({ahead: 'off'}, {});
    expect(sel('#mode').value).toBe('');
    expect([...sel('#mode').options].map(o => o.textContent)).toEqual(['Без режима', 'Тренировка', 'Квалификация', 'Sprint race', 'Iron kart', 'Дуэль', 'Тихий']);
    expect($('#modeHint').textContent).toContain('как раньше');
    expect($('#modeReset').hidden).toBe(true);
    expect($('#modeDel').hidden).toBe(true);
    const hid = (id: string): boolean => ($(id).closest('.set') as HTMLElement).hidden;
    expect([hid('#gapBy'), hid('#trend'), hid('#kartCmp'), hid('#every')]).toEqual([true, true, true, true]);   // соперников нет — подробностей не видно
    $('#ahead [data-v="time"]').click();
    expect(saved()).toMatchObject({ahead: 'time', mode: ''});
    expect([hid('#gapBy'), hid('#trend'), hid('#kartCmp'), hid('#every')]).toEqual([false, false, true, false]);
    pickMode('race');
    expect(saved()['mode']).toBe('race');
    expect(on('#ahead [data-v="gap"]')).toBe('true');
    expect($('#modeHint').textContent).toContain('Готовый режим');
    expect($('#modeNameRow').hidden).toBe(true);
    expect($('#trendRow').hidden).toBe(false);
    $('#gapBy [data-v="best"]').click();                 // по лучшему кругу — тренд и синий флаг не к месту
    expect($('#trendRow').hidden).toBe(true);
    expect($('#blueRow').hidden).toBe(true);
    expect($('#modeReset').hidden).toBe(false);
    expect($('#modeHint').textContent).toContain('изменён');
    expect(saved()['ahead']).toBe('time');               // «Без режима» не тронут
    $('#modeReset').click();
    expect($('#modeReset').hidden).toBe(true);
    expect(on('#gapBy [data-v="track"]')).toBe('true');
    expect(saved()['modes']).toEqual({});
    pickMode('');
    expect(on('#ahead [data-v="time"]')).toBe('true');
  });

  it('свои режимы: новый из текущих, имя, удаление в два нажатия, максимум 10', async () => {
    await boot({rep: 3}, {});
    $('#modeNew').click();
    const id = sel('#mode').value;
    expect(id).toMatch(/^u\d+$/);
    expect(sel('#mode').selectedOptions[0]?.textContent).toBe('Мой режим 1');
    expect($('#modeNameRow').hidden).toBe(false);
    expect(on('#rep [data-v="3"]')).toBe('true');        // скопированы текущие настройки
    const nm = $('#modeName') as HTMLInputElement;
    nm.value = 'Прокат Маяк'; nm.dispatchEvent(new Event('input'));
    expect(sel('#mode').selectedOptions[0]?.textContent).toBe('Прокат Маяк');
    nm.value = '  '; nm.dispatchEvent(new Event('input'));
    expect(sel('#mode').selectedOptions[0]?.textContent).toBe('Мой режим');
    $('#rep [data-v="1"]').click();
    expect(saved()['rep']).toBe(3);
    $('#modeDel').click();
    expect($('#modeDel').textContent).toBe('Точно удалить?');
    expect(sel('#mode').value).toBe(id);
    $('#modeDel').click();
    expect(sel('#mode').value).toBe('');
    expect(saved()['modes']).toEqual({});
    for(let i = 0; i < 10; i++){ vi.advanceTimersByTime(5); $('#modeNew').click(); }
    expect(Object.keys(saved()['modes'] as object)).toHaveLength(10);
    expect($('#modeNew').hasAttribute('disabled')).toBe(true);
    expect($('#modeHint').textContent).toContain('максимум 10');
    $('#modeNew').click();
    expect(Object.keys(saved()['modes'] as object)).toHaveLength(10);
    expect(sel('#mode').selectedOptions[0]?.textContent).toBe('Мой режим 10');
  });

  it('номера картов: добавить, без повторов и латиницы, что говорить, убрать', async () => {
    await boot({}, {});
    expect($('#kartList').textContent).toContain('Пока никого');
    const k = $('#kartAdd') as HTMLInputElement;
    k.value = '12a'; k.dispatchEvent(new Event('input'));
    expect(k.value).toBe('12');
    $('#kartAddBtn').click();
    expect(($('#kartCmp').closest('.set') as HTMLElement).hidden).toBe(false);   // в списке есть номер — видно, с чем сравнивать
    k.value = '7д'; k.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'}));
    k.value = '12'; $('#kartAddBtn').click();
    k.value = ''; $('#kartAddBtn').click();
    expect(saved()['karts']).toEqual([{num: '12', what: 'gap'}, {num: '7Д', what: 'gap'}]);
    ($('#kartList [data-i="1"] [data-v="both"]')).click();
    expect(saved()['karts']).toEqual([{num: '12', what: 'gap'}, {num: '7Д', what: 'both'}]);
    expect(on('#kartList [data-i="1"] [data-v="both"]')).toBe('true');
    $('#kartList [data-del="0"]').click();
    expect(saved()['karts']).toEqual([{num: '7Д', what: 'both'}]);
    $('#kartList').click();                               // мимо кнопок — ничего
    expect(saved()['karts']).toEqual([{num: '7Д', what: 'both'}]);
  });
});

describe('режимы: заезд', () => {
  it('карт из списка по лучшему кругу — только когда лучший обновился', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await boot({num: '7', voice: 'nn:dmitry', simPlan: '5 5 5', karts: [{num: '2', what: 'gap'}], kartCmp: 'best', sayPos: false, rep: 1}, {clips: false, tts: []});
    $('#test').click();
    await vi.advanceTimersByTimeAsync(5000);
    const l = log().filter(x => x.startsWith('круг '));
    expect(l).toHaveLength(3);
    expect(l[0]).toContain('«одна, ноль пять, двадцать пять. Карт два, лучший круг быстрее твоего на, ноль, шестьдесят. Лучший круг');
    expect(l[1]).not.toContain('Карт два');            // лучшие не изменились
    expect(l[2]).not.toContain('Карт два');
  });

  it('гонка: впереди/позади, в логе симулятора', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await boot({num: '7', voice: 'nn:dmitry', simPlan: '5 4 4', mode: 'race'}, {clips: false, tts: []});
    $('#test').click();
    await vi.advanceTimersByTimeAsync(4000);
    const l = log().join('\n');
    expect(l).toContain('«Проехал один круг. одна, ноль пять, двадцать пять. Позиция пять. От пилота впереди отстаёшь на, один, семьдесят. Пилот позади отстаёт от тебя на, один, семьдесят.»');
    expect(l).toContain('Позиция четыре. От пилота впереди отстаёшь на, один, семьдесят. Догоняешь пилота впереди на, один, семьдесят, за круг. Догонишь через один круг. Пилот позади отстаёт от тебя на, один, семьдесят.');
    expect(l.split('Догоняешь')).toHaveLength(2);        // только после обгона: новый передний был на 3.40 впереди
  });

  it('у нейроголоса без записанных фраз режима — эти куски молчат, остальное звучит', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await boot({num: '7', voice: 'nn:dmitry', simPlan: '5 4', simEvery: 6, mode: 'race'}, {drop: MODE_CLIPS});
    $('#test').click();
    await vi.advanceTimersByTimeAsync(13000);
    const h = heard();
    expect(h).not.toContain('ahdgap');
    expect(h.slice(4)).toEqual(['f1', 'z5', 'n25', 'pos', 'n5', 'f1', 'z5', 'n25', 'mybest', 'pos', 'n4']);   // «Проехал N кругов» тоже молчит
  });

  it('Димка говорит фразы режима своими фрагментами', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await boot({num: '7', voice: 'nn:dmitry', simPlan: '5 4', simEvery: 6, mode: 'race'}, {});
    $('#test').click();
    await vi.advanceTimersByTimeAsync(13000);
    expect(heard()).toEqual(expect.arrayContaining(['done', 'ahdgap', 'na', 'bhdgap', 'catch', 'perlap', 'catchin']));
  });

  it('дуэль: карт из списка', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await boot({num: '7', voice: 'nn:dmitry', simPlan: '5 5', mode: 'duel', modes: {duel: {say: {karts: [{num: '2', what: 'both'}]}}}}, {clips: false, tts: []});
    $('#test').click();
    await vi.advanceTimersByTimeAsync(4000);
    expect(log().join('\n')).toContain('Карт два, последний круг быстрее твоего на, ноль, шестьдесят. Карт два, его круг, одна, ноль четыре, шестьдесят пять.');
  });
});

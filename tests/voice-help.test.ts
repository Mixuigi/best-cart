// @vitest-environment jsdom
/// <reference types="node" />
// Справка по настройкам: «?» у каждой настройки, лист с описанием и примерами, подсказка о «?» один раз
import {readFileSync} from 'node:fs';
import {describe, expect, it, vi} from 'vitest';
import {HELP} from '../voice/src/help.js';
import {seqText} from '../voice/src/text.js';
import {$, boot, heard, hooks} from './page-env.js';

hooks();
const html = readFileSync(process.cwd() + '/voice/index.html', 'utf8');

describe('справка: тексты', () => {
  it('у каждой метки data-help есть справка и наоборот', () => {
    const marks = [...html.matchAll(/data-help="(\w+)"/g)].map(m => m[1]);
    expect(new Set(marks).size).toBe(marks.length);
    expect([...marks].sort()).toEqual(Object.keys(HELP).sort());
  });
  it('примеры — настоящие фразы', () => {
    const ex = (k: string, i: number): string => { const s = HELP[k]?.ex[i]?.seq; return s ? seqText(s) : ''; };
    expect(ex('lapAs', 1)).toBe('Ты медленнее лучшего на, ноль, двадцать.');
    expect(ex('lapAs', 2)).toBe('одна, ноль четыре, тридцать два.');
    expect(HELP['lapAs']?.ex[5]?.seq).toBeNull();
    expect(ex('lapNum', 0)).toBe('Проехал шесть кругов. одна, ноль четыре, тридцать два.');
    expect(ex('gapBy', 1)).toBe('Пилот впереди, лучший круг быстрее твоего на, ноль, восемьдесят.');
    expect(ex('trend', 0)).toContain('Догоняешь пилота впереди на, ноль, тридцать, за круг. Догонишь через три круга.');
    expect(ex('kartCmp', 3)).toBe('Карт двенадцать, лучший круг медленнее твоего на, ноль, тридцать четыре.');
    for(const h of Object.values(HELP)) expect(h.d.length).toBeGreaterThan(10);
  });
});

describe('справка: экран', () => {
  it('«?» открывает лист, ▶ говорит пример голосом, подсказка — один раз', async () => {
    await boot({num: '7', voice: 'nn:dmitry'}, {});
    await vi.advanceTimersByTimeAsync(3000);
    expect($('#helpTip').hidden).toBe(false);
    const q = $('[data-help="lapAs"] .qh');
    expect(q.getAttribute('aria-label')).toBe('Что это: Время круга');
    q.click();
    expect($('#help').hidden).toBe(false);
    expect($('#helpT').textContent).toBe('Время круга');
    expect($('#helpTip').hidden).toBe(true);
    expect(localStorage.getItem('lapvoice.tipHelp')).toBe('1');
    expect($('#helpEx').querySelectorAll('.ex')).toHaveLength(6);
    expect($('#helpEx').querySelector('.ex.mute')?.textContent).toContain('голос молчит');
    ($('#helpEx').querySelector('[data-ex="1"]') as HTMLElement).click();
    await vi.advanceTimersByTimeAsync(4000);
    expect(heard()).toEqual(expect.arrayContaining(['slowpb', 'na', 'n0', 'n20']));
    $('#helpOk').click();
    expect($('#help').hidden).toBe(true);
  });
  it('нет записанных фраз у голоса — предупреждение', async () => {
    await boot({num: '7', voice: 'nn:glados', sayTaunt: false}, {store: {'lapvoice.glados': '1', 'lapvoice.tipHelp': '1'}});
    await vi.advanceTimersByTimeAsync(10000);
    expect($('#helpTip').hidden).toBe(true);
    $('[data-help="gapBy"] .qh').click();
    expect($('#helpMiss').hidden).toBe(false);
    $('[data-help="rep"] .qh').click();
    expect($('#helpMiss').hidden).toBe(true);
  });
});

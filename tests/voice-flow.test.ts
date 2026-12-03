// @vitest-environment jsdom
/// <reference types="node" />
// Страница целиком, сценарии заезда: фейковый WebAudio, фрагменты озвучки берутся с диска.
// Заезд гонит встроенный симулятор: json → diff → lap → Streak → announce.
import {describe, expect, it, vi} from 'vitest';
import {MODE_CLIPS} from '../voice/src/text.js';
import {$, FakeWS, boot, heard, hooks, log, missing, played, sockets} from './page-env.js';

hooks();
// фразы режимов пока не записаны — необязательные, их отсутствие не ошибка
const notMode = (u: string): boolean => !MODE_CLIPS.some(k => u.endsWith('/' + k + '.mp3'));

describe('Голос круга: заезд', () => {
  it('озвучка круга: время ×2, позиция, лидер; личный рекорд; повтор с наушников', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);   // круги: я 65.25, лидер 64.45
    await boot({num: '7', voice: 'nn:dmitry', simPlan: '5*2', simEvery: 6});
    $('#test').click();
    await vi.advanceTimersByTimeAsync(13000);
    const lap = ['f1', 'z5', 'n25'];
    expect(heard()).toEqual(['watch', 'n7', 'seen', 'n7',
      ...lap, ...lap, 'pos', 'n5', 'ldbest', 'f1', 'z4', 'n45',
      ...lap, ...lap, 'mybest', 'pos', 'n5']);
    played.length = 0;
    window.repeatLast?.();
    expect(heard()).toEqual([...lap, ...lap, 'mybest', 'pos', 'n5', 'ldbest', 'f1', 'z4', 'n45']);
    expect($('#lap').textContent).toBe('1:05.25');
    expect($('#pos').textContent).toBe('5');
    expect($('#leader').textContent).toBe('1:04.45');
  });

  it('режимы лидера, отставание, один повтор', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await boot({num: '7', voice: 'nn:svetlana', simPlan: '1 3', simEvery: 6, rep: 1, sayGap: true, sayPb: false, leaderMode: 'best', leaderWhen: 'each'});
    $('#test').click();
    await vi.advanceTimersByTimeAsync(13000);
    expect(heard().slice(4)).toEqual(['f1', 'z5', 'n25', 'pos', 'n1', 'runbest', 'f1', 'z4', 'n45',
      'f1', 'z5', 'n25', 'pos', 'n3', 'gap', 'n3', 'n40', 'runbest', 'f1', 'z4', 'n45']);
  });

  it('тайминг: заезда нет, потеря и возврат связи, свой карт и круг из сообщений сервера', async () => {
    const tts: string[] = [];
    await boot({num: '12', voice: 'nn:svetlana', track: '0a7e400059d7cea2bc8504c3788753c0'}, {clips: false, tts});
    $('#go').click();
    const ws = (i: number): FakeWS => { const w = sockets[i]; if(!w) throw new Error('нет сокета ' + i); return w; };
    ws(0).onopen?.();
    expect(ws(0).sent).toEqual(['{"trackId":"0a7e400059d7cea2bc8504c3788753c0"}']);
    ws(0).readyState = 3; ws(0).onclose?.();                       // сервер сразу закрыл: заезда нет
    expect($('#run').textContent).toBe('Маяк: активного заезда нет');
    await vi.advanceTimersByTimeAsync(10000);
    expect(sockets).toHaveLength(2);
    for(let i = 1; i < 7; i++){ ws(i).readyState = 3; ws(i).onclose?.(); await vi.advanceTimersByTimeAsync(4000); }   // сеть пропала
    expect(tts).not.toContain('Нет связи с таймингом.');            // первые 20 с молчим
    ws(7).readyState = 3; ws(7).onclose?.();
    expect($('#run').textContent).toBe('нет связи, переподключаюсь…');
    await vi.advanceTimersByTimeAsync(4000);
    expect($('#run').textContent).toBe('подключаюсь…');
    expect(tts.filter(t => t === 'Нет связи с таймингом.')).toHaveLength(1);
    const w = sockets.at(-1); if(!w) throw new Error();
    w.onopen?.();
    expect(tts.at(-1)).toBe('Связь с таймингом есть.');
    const row = (lap: number, last: number) => ({1: 2, 3: 12, 4: 'Я', 6: 64000, 10: last, 13: lap, 14: 1500});
    w.onmessage?.({data: JSON.stringify({command: 'clear', 104: 'Заезд 3', 105: 'Гонка', 108: 'finishByTime', 101: 600,
      results: {'1': {1: 1, 3: 5, 4: 'Лидер', 6: 63000, 10: 63500, 13: 3}, '2': row(3, 64500)}})});
    expect(tts.at(-1)).toBe('Вижу карт двенадцать');
    expect($('#raceName').textContent).toBe('Гонка');
    expect($('#ttg').textContent).toBe('10:00');
    w.onmessage?.({data: JSON.stringify({results: {'2': {10: 63900, 13: 4, 6: 63900}}})});
    expect(tts.at(-1)).toBe('Вижу карт двенадцать');              // ждём 700 мс, пока доедут остальные поля
    await vi.advanceTimersByTimeAsync(700);
    expect(tts.slice(-5)).toEqual(['одна, ноль три, девяносто', 'одна, ноль три, девяносто', 'Твой лучший круг!', 'Позиция два',
      'Лучший круг лидера:, одна, ноль три, ноль ноль']);
    w.onmessage?.({data: 'не json'});
    w.onmessage?.({data: JSON.stringify([1, 2])});
    expect($('#lap').textContent).toBe('1:03.90');
    $('#go').click();
    expect($('#goTxt').textContent).toBe('СТАРТ');
  });

  it('номер с буквой: латиница не вводится, русская буква совпадает с латинским двойником тайминга и озвучивается', async () => {
    const tts: string[] = [];
    await boot({voice: 'nn:svetlana'}, {clips: false, tts});
    const n = $('#num') as HTMLInputElement;
    n.value = ' 12b '; n.dispatchEvent(new Event('input'));
    expect(n.value).toBe('12');
    n.value = '12а'; n.dispatchEvent(new Event('input'));
    expect(JSON.parse(localStorage.getItem('lapvoice.v1') ?? '{}').num).toBe('12А');
    $('#go').click();
    expect(tts.at(-1)).toBe('Слежу за картом двенадцать а');
    const w = sockets.at(-1); if(!w) throw new Error();
    w.onopen?.();
    w.onmessage?.({data: JSON.stringify({command: 'clear', results: {'1': {1: 1, 3: '12', 4: 'Чужой', 10: 63000, 13: 3}, '2': {1: 2, 3: '12A', 4: 'Я', 10: 64500, 13: 3}, '3': {1: 3, 3: '12D', 4: 'Латиница', 10: 65000, 13: 3}}})});
    expect(tts.at(-1)).toBe('Вижу карт двенадцать а');
    w.onmessage?.({data: JSON.stringify({results: {'1': {10: 62000, 13: 4}}})});
    await vi.advanceTimersByTimeAsync(700);
    expect(tts.at(-1)).toBe('Вижу карт двенадцать а');            // круг карта 12 без буквы — не наш
    w.onmessage?.({data: JSON.stringify({results: {'2': {10: 63900, 13: 4}}})});
    await vi.advanceTimersByTimeAsync(700);
    expect(tts).toContain('одна, ноль три, девяносто');
    expect($('#kNum').textContent).toBe('12А');
    expect(document.querySelector<HTMLElement>('#chips .sel')?.dataset['n']).toBe('12A');
    document.querySelector<HTMLElement>('#chips [data-n="12D"]')?.click();
    expect(n.value).toBe('12D');                                  // карт из табло выбирается как есть, латиница просто не звучит
  });

  it('буква в номере: голос говорит её своим фрагментом, без фрагмента — пропускает', async () => {
    for(const [num, voice, want] of [['7д', 'nn:svetlana', ['watch', 'n7', 'b_d']], ['7д', 'nn:dmitry', ['watch', 'n7', 'b_d']], ['7д', 'nn:glados', ['watch', 'n7', 'b_d']], ['12м', 'nn:svetlana', ['watch', 'n12', 'b_m']], ['7ж', 'nn:dmitry', ['watch', 'n7']]] as const){
      await boot({num, voice, sayTaunt: false}, {store: {'lapvoice.glados': '1'}});
      expect($('#bgHint').textContent).toBe('');           // голос готов, отсутствие буквы не ошибка
      played.length = 0;
      $('#go').click();
      expect(heard()).toEqual(want);
      $('#go').click();
    }
  });

  it('пока фрагменты не скачались — системный голос тем же текстом', async () => {
    const tts: string[] = [];
    await boot({num: '12', voice: 'nn:glados'}, {clips: false, tts, store: {'lapvoice.glados': '1'}});
    expect($('#bgHint').textContent).toContain('Загружаю голос «GLaDOS»: 0/');
    $('#go').click();
    expect(tts).toEqual(['Слежу за картом двенадцать']);
    $('#again').click();
    expect(tts.at(-1)).toBe('Кругов пока нет.');
  });

  it('в APK без Web Speech говорит Android через мост', async () => {
    const app: string[] = [];
    await boot({num: '', voice: 'nn:svetlana'}, {clips: false, app});
    $('#go').click();
    expect(app).toContain('Укажи номер карта.');
    expect($('#bgHint').textContent).toContain('Загружаю голос');
  });

  it('GLaDOS: все фрагменты на месте, приколдес на 5-м круге на 13-м месте', async () => {
    await boot({num: '7', voice: 'nn:glados', simPlan: '13*6'}, {store: {'lapvoice.glados': '1'}});
    expect(missing.filter(notMode)).toEqual([]);
    expect($('#bgHint').textContent).toBe('');           // голос загружен, системный не нужен
    expect($('#tauntRow').hidden).toBe(false);
    $('#test').click();
    expect(played.length).toBeGreaterThan(0);             // «Слежу за картом семь» + фраза GLaDOS
    await vi.advanceTimersByTimeAsync(8000);
    const l = log();
    expect(l[0]).toBe('Симуляция без голоса: смотри текст ниже.');
    const laps = l.filter(x => x.startsWith('круг '));
    expect(laps).toHaveLength(6);
    expect(laps[0]).toMatch(/^круг 1 · P13 · 1:0\d\.\d\d · серии: report 1\/5«(одна, ноль \S+, [^.]+\. ?){2}Позиция тринадцать\. Лучший круг лидера: [^»]+»$/);   // в логе — фраза целиком
    expect(laps[3]).not.toContain('приколдес');
    expect(laps[4]).toContain('серии: report 5/5 · приколдес «report»');
    expect(laps[4]).toContain('… Я запишу в свой отчёт твои результаты. … Их никто не увидит.');
    expect(laps[5]).not.toContain('приколдес');
    expect(l.at(-1)).toBe('Сценарий закончился.');
    expect($('#goTxt').textContent).toBe('СТАРТ');
  });

  it('Светик: приколдес молчит, связь и переподключение не рвут серию', async () => {
    await boot({num: '3', voice: 'nn:svetlana', simPlan: '9*2 r 9*2 x 9*5'});
    expect(missing.filter(notMode)).toEqual([]);
    expect($('#tauntRow').hidden).toBe(true);
    $('#test').click();
    await vi.advanceTimersByTimeAsync(13000);
    const laps = log().filter(x => x.startsWith('круг '));
    expect(laps.map(x => /серии: report (\d)/.exec(x)?.[1])).toEqual(['1', '2', '3', '4', '1', '2', '3', '4', '5']);
    expect(laps[8]).toContain('приколдес «report» (молчит: только голосом GLaDOS)');
    expect(laps[8]).not.toContain('Я запишу');
    expect(log()).toContain('Круг 5 — нет связи, не дошёл.');
  });

  it('номер карта из табло и настройки переживают перезагрузку', async () => {
    await boot({num: '5', voice: 'nn:dmitry', rep: '3'});
    expect($('#kNum').textContent).toBe('5');
    expect($('#rep [data-v="3"]').getAttribute('aria-checked')).toBe('true');
    expect((document.querySelector('#voice') as HTMLSelectElement).value).toBe('nn:dmitry');
    const num = document.querySelector('#num') as HTMLInputElement;
    num.value = ' 12 '; num.dispatchEvent(new Event('input'));
    expect(JSON.parse(localStorage.getItem('lapvoice.v1') ?? '{}')).toMatchObject({num: '12', rep: 3, voice: 'nn:dmitry'});
  });

  it('поиск трассы выбирает trackId', async () => {
    await boot({});
    const q = document.querySelector('#trackQ') as HTMLInputElement;
    q.value = 'маяк'; q.dispatchEvent(new Event('input'));
    const btn = document.querySelector<HTMLElement>('#tlist [data-id="0a7e400059d7cea2bc8504c3788753c0"]');
    expect(btn?.textContent).toContain('Маяк');
    btn?.click();
    expect($('#trackCur').textContent).toBe('Маяк');
    expect(JSON.parse(localStorage.getItem('lapvoice.v1') ?? '{}').track).toBe('0a7e400059d7cea2bc8504c3788753c0');
  });
});

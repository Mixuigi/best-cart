// @vitest-environment jsdom
/// <reference types="node" />
// Страница целиком: настоящий HTML и app.ts, фейковый WebAudio, фрагменты озвучки берутся с диска.
// Заезд гонит встроенный симулятор: json → diff → lap → Streak → announce.
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {existsSync, readFileSync} from 'node:fs';

const root = process.cwd() + '/voice/';   // vitest запускается из корня репозитория
const html = readFileSync(root + 'index.html', 'utf8');

class FakeBuffer {
  readonly length: number; readonly numberOfChannels: number; readonly sampleRate: number; private data: Float32Array[];
  constructor(o: {length: number; numberOfChannels: number; sampleRate: number}){
    this.length = o.length; this.numberOfChannels = o.numberOfChannels; this.sampleRate = o.sampleRate;
    this.data = Array.from({length: o.numberOfChannels}, () => new Float32Array(o.length));
  }
  get duration(): number { return this.length / this.sampleRate; }
  getChannelData(ch: number): Float32Array { const d = this.data[ch]; if(!d) throw new Error('канал'); return d; }
  copyToChannel(src: Float32Array, ch: number): void { this.getChannelData(ch).set(src); }
}
const node = (): Record<string, unknown> => {
  const param = {value: 0, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){}};
  const n: Record<string, unknown> = {connect: (x: unknown) => x, disconnect(){}, gain: param, frequency: param, Q: param, threshold: param, knee: param, ratio: param, attack: param, release: param};
  return n;
};
const played: number[] = [];
class FakeCtx {
  state = 'running'; currentTime = 0; sampleRate = 44100; destination = node();
  resume(): Promise<void> { return Promise.resolve(); }
  decodeAudioData(): Promise<FakeBuffer> {
    const b = new FakeBuffer({length: 4410, numberOfChannels: 1, sampleRate: 44100});
    b.getChannelData(0).fill(0.5, 500, 3000);   // звук посередине, тишина по краям — trimSilence её срежет
    return Promise.resolve(b);
  }
  createBufferSource(): Record<string, unknown> { return {...node(), buffer: null, start: (t: number) => { played.push(t); }, stop(){}, onended: null}; }
  createOscillator(): Record<string, unknown> { return {...node(), start(){}, stop(){}, onended: null}; }
  createBuffer(ch: number, len: number, sr: number): FakeBuffer { return new FakeBuffer({length: len, numberOfChannels: ch, sampleRate: sr}); }
  createGain = node; createBiquadFilter = node; createWaveShaper = node; createDynamicsCompressor = node;
}
const missing: string[] = [];
async function boot(cfg: Record<string, unknown>): Promise<void> {
  vi.resetModules();
  document.documentElement.innerHTML = html.replace(/<script[\s\S]*?<\/script>/g, '');
  localStorage.setItem('lapvoice.v1', JSON.stringify({keep: 0, simEvery: 1, ...cfg}));
  Object.assign(globalThis, {AudioContext: FakeCtx, AudioBuffer: FakeBuffer});
  vi.stubGlobal('fetch', (url: string) => {
    const ok = existsSync(root + url);
    if(!ok) missing.push(url);
    return Promise.resolve({ok, status: ok ? 200 : 404, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8))});
  });
  await import('../voice/src/app.js');
  await vi.advanceTimersByTimeAsync(3000);   // докачать фрагменты
}
const $ = (s: string): HTMLElement => { const e = document.querySelector<HTMLElement>(s); if(!e) throw new Error(s); return e; };
const log = (): string[] => [...$('#simLog').children].map(e => e.textContent ?? '');

beforeEach(() => { vi.useFakeTimers(); missing.length = 0; played.length = 0; localStorage.clear(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('Голос круга: страница', () => {
  it('GLaDOS: все фрагменты на месте, приколдес на 5-м круге на 13-м месте', async () => {
    await boot({num: '7', voice: 'nn:glados', simPlan: '13*6'});
    expect(missing).toEqual([]);
    expect($('#bgHint').textContent).toBe('');           // голос загружен, системный не нужен
    expect($('#tauntRow').hidden).toBe(false);
    $('#test').click();
    expect(played.length).toBeGreaterThan(0);             // «Слежу за картом семь» + фраза GLaDOS
    await vi.advanceTimersByTimeAsync(8000);
    const l = log();
    expect(l[0]).toBe('Симуляция без голоса: смотри текст ниже.');
    const laps = l.filter(x => x.startsWith('круг '));
    expect(laps).toHaveLength(6);
    expect(laps[0]).toMatch(/^круг 1 · P13 · 1:0\d\.\d\d · серии: report 1\/5«(одна, ноль \S+, [^.]+\. ?){2}»$/);
    expect(laps[3]).not.toContain('приколдес');
    expect(laps[4]).toContain('серии: report 5/5 · приколдес «report»');
    expect(laps[4]).toContain('… Я запишу в свой отчёт твои результаты. … Их никто не увидит.');
    expect(laps[5]).not.toContain('приколдес');
    expect(l.at(-1)).toBe('Сценарий закончился.');
    expect($('#go').textContent).toBe('▶ СТАРТ');
  });

  it('Светик: приколдес молчит, связь и переподключение не рвут серию', async () => {
    await boot({num: '3', voice: 'nn:svetlana', simPlan: '9*2 r 9*2 x 9*5'});
    expect(missing).toEqual([]);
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
    expect((document.querySelector('#rep') as HTMLSelectElement).value).toBe('3');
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

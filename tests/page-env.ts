/// <reference types="node" />
// Окружение для страниц в jsdom: фейковый WebAudio (длина звука = номер фрагмента), сокет без сети, mp3 с диска
import {afterEach, beforeEach, vi} from 'vitest';
import {existsSync, readFileSync} from 'node:fs';

const root = process.cwd() + '/voice/';   // vitest запускается из корня репозитория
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
// Каждому фрагменту — своя длина звука, по длине после trimSilence узнаём, какой ключ запланирован
const ids: string[] = [];
const keyOf = (b: unknown): string => {
  const n = b instanceof FakeBuffer ? (b.length - 1823) / 20 : NaN;
  return ids[n - 1] ?? '?';
};
export const played: Array<{t: number; key: string}> = [];
export const heard = (): string[] => played.slice().sort((a, b) => a.t - b.t).map(p => p.key).filter(k => k !== '?');
class FakeCtx {
  state = 'running'; currentTime = 0; sampleRate = 44100; destination = node();
  resume(): Promise<void> { return Promise.resolve(); }
  decodeAudioData(ab: ArrayBuffer): Promise<FakeBuffer> {
    const n = ab.byteLength, b = new FakeBuffer({length: 500 + n*20 + 3000, numberOfChannels: 1, sampleRate: 44100});
    b.getChannelData(0).fill(0.5, 500, 500 + n*20);   // звук посередине, тишина по краям — trimSilence её срежет
    return Promise.resolve(b);
  }
  createBufferSource(): Record<string, unknown> {
    const s: Record<string, unknown> = {...node(), buffer: null, stop(){}, onended: null};
    s['start'] = (t: number) => { played.push({t, key: keyOf(s['buffer'])}); };
    return s;
  }
  createOscillator(): Record<string, unknown> { return {...node(), start(){}, stop(){}, onended: null}; }
  createBuffer(ch: number, len: number, sr: number): FakeBuffer { return new FakeBuffer({length: len, numberOfChannels: ch, sampleRate: sr}); }
  createGain = node; createBiquadFilter = node; createWaveShaper = node; createDynamicsCompressor = node;
}
export const missing: string[] = [];
export class FakeWS {
  readyState = 0; sent: string[] = [];
  onopen: (() => void) | null = null; onmessage: ((e: {data: unknown}) => void) | null = null; onclose: (() => void) | null = null; onerror: (() => void) | null = null;
  constructor(){ sockets.push(this); }
  send(d: string): void { this.sent.push(d); }
  close(): void { this.readyState = 3; }
}
export const sockets: FakeWS[] = [];
export interface Env { clips?: boolean; tts?: string[]; app?: Array<string>; page?: 'index' | 'classic'; store?: Record<string, string>; bridge?: Record<string, unknown> }
const html = {index: readFileSync(root + 'index.html', 'utf8'), classic: readFileSync(root + 'classic.html', 'utf8')};
export async function boot(cfg: Record<string, unknown>, env: Env = {}): Promise<void> {
  vi.resetModules();
  const page = env.page ?? 'index';
  document.documentElement.innerHTML = html[page].replace(/<script[\s\S]*?<\/script>/g, '');
  localStorage.setItem('lapvoice.v1', JSON.stringify({keep: 0, simEvery: 1, ...cfg}));
  for(const [k, v] of Object.entries(env.store ?? {})) localStorage.setItem(k, v);
  Object.assign(globalThis, {AudioContext: FakeCtx, AudioBuffer: FakeBuffer});
  vi.stubGlobal('fetch', (url: string) => {
    const ok = env.clips !== false && existsSync(root + url);
    if(!ok && env.clips !== false) missing.push(url);
    const k = url.split('/').pop()?.replace('.mp3', '') ?? '';
    if(!ids.includes(k)) ids.push(k);
    return Promise.resolve({ok, status: ok ? 200 : 404, arrayBuffer: () => Promise.resolve(new ArrayBuffer(ids.indexOf(k) + 1))});
  });
  // в сеть тесты не ходят: сокет «подключается», пока тест сам не вызовет onopen/onmessage/onclose
  sockets.length = 0;
  vi.stubGlobal('WebSocket', FakeWS);
  const tts = env.tts;
  if(tts){
    vi.stubGlobal('SpeechSynthesisUtterance', class { lang = ''; rate = 1; volume = 1; voice: unknown = null; onend: unknown = null; onerror: unknown = null; constructor(readonly text: string){} });
    vi.stubGlobal('speechSynthesis', {getVoices: () => [], speak: (u: {text: string}) => { tts.push(u.text); }, resume(){}, cancel(){}, speaking: false});
  }
  const app = env.app;
  if(app) vi.stubGlobal('GolosApp', {speak: (t: string) => { app.push(t); }, stopSpeak(){}, setStatus: (t: string) => { app.push('status: ' + t); }, ...env.bridge});
  if(page === 'classic') await import('../voice/src/classic.js'); else await import('../voice/src/app.js');
  await vi.advanceTimersByTimeAsync(3000);   // докачать фрагменты
}
export const bootClassic = (cfg: Record<string, unknown>, env: Env = {}): Promise<void> => boot(cfg, {...env, page: 'classic'});
export const $ = (s: string): HTMLElement => { const e = document.querySelector<HTMLElement>(s); if(!e) throw new Error(s); return e; };
export const log = (): string[] => [...$('#simLog').children].map(e => e.textContent ?? '');

export function hooks(): void {
  beforeEach(() => { vi.useFakeTimers(); missing.length = 0; played.length = 0; localStorage.clear(); });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });   // таймеры прошлой копии страницы не должны трогать следующую
}


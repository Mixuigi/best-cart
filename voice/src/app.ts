/* Голос круга — озвучка времени круга своего карта по live-таймингу Kart Chrono (index.html, его грузит и APK).
   Вкладки Заезд · Табло · Настройки или одна страница, темы, секретная GLaDOS. */
import {CLIP_KEYS, LETTER_CLIPS, MODE_CLIPS, isTimeKey, cleanKart, esc, fmt, fmtClock, fmtGap, kartKeys, lapKeys, normKart, pick, sameKart, seqLines, seqText, type Seq} from './text.js';
import {STAYKI, searchTracks, trackName} from './tracks.js';
import {Streak, STREAKS} from './streak.js';
import {loadCfg, normCfg, saveCfg, sayOf, type BoolKey, type Cfg} from './cfg.js';
import {F, KC_WS, finishCue, isMsg, judgeLeader, num, runClock, str, type Comp, type FinishCue, type Msg, type RunState, type SaidLeader, type Val} from './kc.js';
import {PRESETS, SAY_BOOLS, modeIds, modeName, normSay, sameSay, type Say} from './modes.js';
import {bestGap, lapSeq, newHist, trackGap, type Rival} from './lapsay.js';
import {HELP, exOn, isOn, type Ex} from './help.js';
import {parsePlan, type PlanStep} from './plan.js';
import {VOICES, type VoiceDef} from './voices.js';
import {stretch} from './stretch.js';


const $ = <T extends HTMLElement = HTMLElement>(s: string): T => {
  const e = document.querySelector<T>(s);
  if(!e) throw new Error('Нет элемента ' + s);
  return e;
};
const $in = (s: string): HTMLInputElement => $<HTMLInputElement>(s);
const numOrNull = (v: Val): number | null => v == null || v === '' ? null : Number(v);
const isMe = (c: Comp): boolean => sameKart(str(c[F.NUM]), cfg.num);

const cfg: Cfg = loadCfg(Object.keys(VOICES));
const save = (): void => saveCfg(cfg);

interface Lap {
  cid: string; epoch: number; taunt: string | null; run: string; n: number | null; lt: number; pos: number | null;
  gap: number | null; best: number | null; pb: boolean; leader: number | null; me1: boolean; sayLeader: boolean; at: number;
  prevBest: number | null; rivals: Rival[]; doRivals: boolean; blue: boolean; finish: FinishCue | null;
}
let running = false, last: Lap | null = null;
const laps: Lap[] = [];

const curVoice = (): VoiceDef | null => cfg.voice.startsWith('nn:') ? VOICES[cfg.voice.slice(3)] ?? null : null;
const MAX_RATE = 1.5;
const voiceRate = (): number => Math.min(cfg.rate, curVoice()?.maxRate ?? MAX_RATE);

const Clips = {                              // нейроголос: заранее скачанные фрагменты, склейка через WebAudio
  ctx: null as AudioContext | null, buf: {} as Record<string, AudioBuffer>, name: null as string | null, ready: false, loading: false,
  errs: [] as string[], miss: new Set<string>(), until: 0, live: new Set<AudioScheduledSourceNode>(),
  fast: new Map<string, AudioBuffer>(), warmT: undefined as ReturnType<typeof setTimeout> | undefined,
  audio(): AudioContext {
    if(!this.ctx){ const AC = window.AudioContext ?? window.webkitAudioContext; if(!AC) throw new Error('Нет WebAudio'); this.ctx = new AC(); }
    return this.ctx;
  },
  track<T extends AudioScheduledSourceNode>(s: T): T { this.live.add(s); s.onended = () => this.live.delete(s); return s; },   // всё запланированное — чтобы cancel мог заглушить
  // Качаем по 6 фрагментов, каждый до 3 попыток; не докачалось — пробуем снова через 15 с.
  // Раньше один сбой на мобильном интернете навсегда переключал на системный голос.
  async load(name: string): Promise<void> {
    if(this.name === name && (this.ready || this.loading)) return;
    if(this.name !== name){ this.buf = {}; this.fast.clear(); }
    this.name = name; this.ready = false; this.loading = true; this.errs = []; this.miss.clear();
    const own = Object.values(VOICES).filter(v => v.clips === name);
    const opt = [...own.flatMap(v => [...(v.unlock ?? []), ...(v.back ?? [])]), ...LETTER_CLIPS, ...MODE_CLIPS];   // необязательные: нет файла — не ошибка
    const hi = own.flatMap(v => [...(v.unlock ?? []), ...(v.back ?? []), ...(v.hi ?? []), ...(v.start ?? [])]);   // свои фразы голоса первыми — приветствие ждут сразу после выбора
    const ctx = this.audio(), buf = this.buf, todo = [...new Set([...hi, ...CLIP_KEYS, ...opt])].filter(k => !buf[k]);
    let next = 0;
    const worker = async (): Promise<void> => {
      while(next < todo.length && this.name === name){
        const k = todo[next++];
        if(k == null) break;
        const isOpt = opt.includes(k);
        for(let a = 0; a < 3 && !buf[k]; a++){
          try{
            const r = await fetch(`snd/${name}/${k}.mp3`);
            if(!r.ok) throw new Error('HTTP ' + r.status);
            buf[k] = trimSilence(await ctx.decodeAudioData(await r.arrayBuffer()));
            Greet.check();
          }catch(e){
            if(isOpt){ this.miss.add(k); Greet.check(); break; }
            if(a === 2) this.errs.push(k + ': ' + (e instanceof Error ? e.message : String(e)));
            else await new Promise(res => setTimeout(res, 600 * (a + 1)));
          }
        }
        ui();
      }
    };
    await Promise.all(Array.from({length: 6}, worker));
    if(this.name !== name) return;
    this.loading = false; this.ready = CLIP_KEYS.every(k => buf[k]); this.warm();
    if(!this.ready) setTimeout(() => { if(this.name === name && !this.ready) void this.load(name); }, 15000);
    ui();
  },
  progress(): number { return CLIP_KEYS.filter(k => this.buf[k]).length; },
  // «Темп» у нейроголоса: время (числа) ускоряется без смены тона (stretch), фразы — как записаны. Считается один раз на темп
  get(k: string): AudioBuffer | undefined {
    const b = this.buf[k], r = voiceRate();
    if(!b || Math.abs(r - 1) < 1e-3 || !isTimeKey(k)) return b;
    const id = k + '@' + r, hit = this.fast.get(id); if(hit) return hit;
    const chans = Array.from({length: b.numberOfChannels}, (_, ch) => stretch(b.getChannelData(ch), r, b.sampleRate));
    const o = new AudioBuffer({length: chans[0]?.length ?? 1, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate});
    chans.forEach((d, ch) => o.copyToChannel(d, ch));
    this.fast.set(id, o); return o;
  },
  warm(): void {                             // досчитываем ускоренные числа заранее, по 4 за раз — чтобы на трассе фраза не ждала
    clearTimeout(this.warmT);
    const todo = Object.keys(this.buf).filter(k => isTimeKey(k) && !this.fast.has(k + '@' + voiceRate()));
    if(!todo.length || Math.abs(voiceRate() - 1) < 1e-3) return;
    const step = (): void => { for(const k of todo.splice(0, 4)) this.get(k); if(todo.length) this.warmT = setTimeout(step, 30); };
    this.warmT = setTimeout(step, 30);
  },
  play(seq: Seq): void {
    const c = this.audio(); if(c.state !== 'running') void c.resume();
    const r = voiceRate(), gap = 0.1 / r, stop = 0.45 / r;
    const fx = curVoice()?.fx ?? '', start = Math.max(c.currentTime + (fx === 'radio' ? .2 : .05), this.until);
    let t = start;
    this.out();
    for(const k of seq){
      if(typeof k === 'number'){ t += k; continue; }      // явная пауза в секундах
      if(k === ','){ t += gap; continue; }
      if(k === '.'){ t += stop; continue; }
      const b = this.get(k); if(!b) continue;
      const s = this.track(c.createBufferSource()); s.buffer = b;   // скорость не трогаем — playbackRate меняет и высоту голоса
      s.connect(this.out()); s.start(t); t += b.duration;
    }
    if(this.fxFor === 'radio'){ radioClick(c, start - .12, true); radioClick(c, t + .05, false); t += .3; }
    this.until = t;
  },
  // Глушим каждый запланированный фрагмент. Раньше здесь был ctx.suspend(): фрагменты оставались в очереди
  // и доигрывали поверх следующей фразы, как только контекст снова запускался (тест голоса, новая симуляция).
  cancel(): void {
    for(const s of this.live) try{ s.stop(); }catch{ /* уже остановлен */ }
    this.live.clear(); this.until = 0;
  },
  fxFor: null as string | null, fxIn: null as AudioNode | null, mFor: null as number | null, mIn: null as AudioNode | null,
  out(): AudioNode {                         // вход цепочки эффектов текущего голоса
    const c = this.audio(), fx = curVoice()?.fx ?? '', m = this.master();
    if(this.fxIn && this.fxFor === fx) return this.fxIn;
    this.fxFor = fx;
    return this.fxIn = fx === 'radio' ? radioChain(c, m) : m;
  },
  // «Громкость голоса» сверх 100 %: усиление → ограничитель → мягкий срез. Нужна, когда Discord
  // переводит телефон в режим звонка и Android приглушает остальные приложения.
  master(): AudioNode {
    const c = this.audio(), b = Math.max(1, cfg.boost || 1);
    if(this.mIn && this.mFor === b) return this.mIn;
    if(this.mIn && this.mIn !== c.destination) try{ this.mIn.disconnect(); }catch{ /* уже отключён */ }
    this.mFor = b; this.fxIn = null;                          // эффекты переподключатся к новому мастеру
    if(b === 1) return this.mIn = c.destination;
    const g = c.createGain(), lim = c.createDynamicsCompressor(), clip = c.createWaveShaper();
    g.gain.value = b;
    lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .12;
    const curve = new Float32Array(2049); for(let i = 0; i < curve.length; i++){ const x = i/1024 - 1; curve[i] = Math.tanh(1.5*x) / Math.tanh(1.5) * .97; }
    clip.curve = curve;
    g.connect(lim); lim.connect(clip); clip.connect(c.destination);
    return this.mIn = g;
  }
};
// «Гоночное радио»: узкая полоса как у рации, лёгкий перегруз и щелчки в начале и конце фразы
function radioChain(c: AudioContext, dest: AudioNode): AudioNode {
  const input = c.createGain(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), sh = c.createWaveShaper(), pk = c.createBiquadFilter(), out = c.createGain();
  hp.type = 'highpass'; hp.frequency.value = 450; lp.type = 'lowpass'; lp.frequency.value = 3200;
  pk.type = 'peaking'; pk.frequency.value = 1700; pk.gain.value = 6; pk.Q.value = 1.2;
  const curve = new Float32Array(1025); for(let i = 0; i < curve.length; i++){ const x = i/512 - 1; curve[i] = Math.tanh(2.2*x) / Math.tanh(2.2); }
  sh.curve = curve; out.gain.value = .65;
  input.connect(hp); hp.connect(lp); lp.connect(pk); pk.connect(sh); sh.connect(out); out.connect(dest);
  return input;
}
function radioClick(c: AudioContext, at: number, open: boolean): void {   // писк открытия канала / шипение закрытия
  const t = Math.max(at, c.currentTime);
  if(open){
    const o = Clips.track(c.createOscillator()), g = c.createGain(); o.frequency.value = 1250; g.gain.value = 0;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .01); g.gain.setValueAtTime(.12, t + .07); g.gain.linearRampToValueAtTime(0, t + .09);
    o.connect(g); g.connect(Clips.master()); o.start(t); o.stop(t + .1);
  } else {
    const n = c.createBuffer(1, Math.floor(c.sampleRate*.18), c.sampleRate), d = n.getChannelData(0);
    for(let i = 0; i < d.length; i++) d[i] = (Math.random()*2 - 1) * (1 - i/d.length);
    const s = Clips.track(c.createBufferSource()), bp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = n; bp.type = 'bandpass'; bp.frequency.value = 2500; bp.Q.value = .7; g.gain.value = .09;
    s.connect(bp); bp.connect(g); g.connect(Clips.master()); s.start(t);
  }
}
function trimSilence(b: AudioBuffer): AudioBuffer {   // у mp3 от TTS тишина по краям — без неё фрагменты звучат слитно
  const d = b.getChannelData(0), th = 0.008, sr = b.sampleRate;
  let i = 0, j = d.length - 1;
  while(i < j && Math.abs(d[i] ?? 0) < th) i++;
  while(j > i && Math.abs(d[j] ?? 0) < th) j--;
  i = Math.max(0, i - Math.floor(sr*0.015)); j = Math.min(d.length - 1, j + Math.floor(sr*0.03));
  const o = new AudioBuffer({length: j - i + 1, numberOfChannels: b.numberOfChannels, sampleRate: sr});
  for(let ch = 0; ch < b.numberOfChannels; ch++) o.copyToChannel(b.getChannelData(ch).subarray(i, j + 1), ch);
  return o;
}

const Voice = {
  keep: [] as SpeechSynthesisUtterance[],    // ссылки на фразы: Chrome на Android иначе теряет их до озвучки
  neural(): boolean { const v = curVoice(); return !!v && Clips.ready && Clips.name === v.clips; },
  say(seq: Seq): void {
    if(this.neural()){ Clips.play(seq); return; }
    const lines = seqLines(seq);
    // в Android-приложении (android/) нет Web Speech — говорит системный синтезатор через мост
    const app = window.GolosApp;
    if(app && !('speechSynthesis' in window)){ lines.forEach(l => app.speak(l)); return; }
    if(!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang)), v = vs.find(x => x.voiceURI === cfg.voice) ?? vs[0];
    for(const l of lines){
      const u = new SpeechSynthesisUtterance(l);
      u.lang = 'ru-RU'; if(v) u.voice = v; u.rate = cfg.rate; u.volume = 1;
      u.onend = u.onerror = () => { this.keep = this.keep.filter(x => x !== u); };
      this.keep.push(u); speechSynthesis.speak(u);
    }
    speechSynthesis.resume();
  },
  cancel(): void { Clips.cancel(); if('speechSynthesis' in window) speechSynthesis.cancel(); window.GolosApp?.stopSpeak(); },
  fill(): void {
    const sel = $<HTMLSelectElement>('#voice');
    sel.innerHTML = Object.entries(VOICES).filter(([, v]) => !v.secret || Secret.open()).map(([k, v]) => `<option value="nn:${k}">${v.name}</option>`).join('');
    sel.value = cfg.voice;
    if(sel.value !== cfg.voice) sel.value = 'nn:dmitry';
  }
};
function loadVoice(): void { const v = curVoice(); if(v) void Clips.load(v.clips); }
// Приветствие при выборе голоса — его же голосом, как только фрагмент докачался; не успел за 20 с — молчим
// extra — необязательные фразы (открытие секрета, возврат): только они (only) или вместе с приветствиями; пока выбранная грузится — ждём,
// нет её файла — звучит обычное приветствие
const Greet = {
  want: null as {clips: string; ks: string[]; until: number} | null, lastK: null as string | null,
  ask(extra: readonly string[] = [], only = false): void {
    const v = curVoice(); if(!v?.hi) return;
    const k = pick(only && extra.length ? extra : [...v.hi, ...extra], this.lastK); if(!k) return;
    const fb = v.hi.includes(k) ? k : pick(v.hi, this.lastK) ?? k;
    this.lastK = k;
    this.want = {clips:v.clips, ks:k === fb ? [k] : [k, fb], until:Date.now() + 20000};
    void Clips.audio().resume(); this.check();
  },
  check(): void {
    const w = this.want; if(!w) return;
    if(Date.now() > w.until || curVoice()?.clips !== w.clips){ this.want = null; return; }
    if(Clips.name !== w.clips) return;
    const k = w.ks.find(k => !Clips.miss.has(k));
    if(!k){ this.want = null; return; }
    if(!Clips.buf[k]) return;
    this.want = null; Voice.cancel(); Clips.play([k, '.']);
  }
};
// Пробная фраза («Проверить голос», ползунок громкости): пока она звучит, повторные нажатия игнорируются, а не встают в очередь
const Sample = {
  end: 0, endMs: 0,
  busy(): boolean {
    if(Voice.neural()) return Clips.live.size > 0 && Clips.audio().currentTime < this.end;
    if('speechSynthesis' in window) return speechSynthesis.speaking;
    return Date.now() < this.endMs;          // системный голос в APK: конца фразы не узнать — ждём её примерную длину
  },
  say(seq: Seq): void {
    if(this.busy()) return;
    void Clips.audio().resume(); Voice.say(seq);
    this.end = Clips.until; this.endMs = Date.now() + 5000;
  }
};

/* ---------- Приколдесы ---------- */
const streak = new Streak();
// Приколдесы говорит только голос с taunts (GLaDOS) и только своими фрагментами: пока они грузятся — молчим
function tauntOff(): string {
  return !cfg.sayTaunt ? 'выключены в настройках' : !curVoice()?.taunts ? 'только голосом GLaDOS' : !Voice.neural() ? 'голос GLaDOS ещё грузится' : '';
}

const LEADER_KEY = {p1best:'ldbest', p1last:'ldlast', best:'runbest', off:'leader'} as const;
const MODE_SET = new Set(MODE_CLIPS);
function announce(lap: Lap): void {
  const s = sayOf(cfg), r = !tauntOff() && STREAKS.find(r => r.id === lap.taunt);
  const parts = lapSeq(s, {...lap, leaderKey: LEADER_KEY[s.leaderMode], taunt: r ? r.say : null});
  // фраз режимов голос ещё не записал — такой кусок молчит целиком, а не обрывком «…ноль, восемьдесят»
  const seq = parts.filter(p => !Voice.neural() || p.every(k => typeof k !== 'string' || !MODE_SET.has(k) || !!Clips.buf[k])).flat();
  if(Sim.on){ Sim.said(lap, seq); if(Sim.mute) return; }
  Voice.say(seq);
}

/* ---------- Фоновый звук + Media Session: страница не засыпает при выключенном экране ---------- */
const Keep = {
  a: null as HTMLAudioElement | null,
  wav(amp: number): string {                 // 2 с белого шума на 8 кГц, 16 бит
    const sr = 8000, n = sr*2, b = new ArrayBuffer(44 + n*2), d = new DataView(b);
    const s4 = (o: number, s: string): void => { for(let i = 0; i < s.length; i++) d.setUint8(o+i, s.charCodeAt(i)); };
    s4(0,'RIFF'); d.setUint32(4, 36 + n*2, true); s4(8,'WAVEfmt '); d.setUint32(16,16,true); d.setUint16(20,1,true); d.setUint16(22,1,true);
    d.setUint32(24,sr,true); d.setUint32(28,sr*2,true); d.setUint16(32,2,true); d.setUint16(34,16,true); s4(36,'data'); d.setUint32(40,n*2,true);
    for(let i = 0; i < n; i++) d.setInt16(44 + i*2, Math.round((Math.random()*2 - 1) * amp), true);
    return URL.createObjectURL(new Blob([b], {type:'audio/wav'}));
  },
  start(): void {
    this.stop();
    if(cfg.keep === 0) return;
    const a = this.a = new Audio(this.wav(cfg.keep === 2 ? 90 : 25));
    a.loop = true;
    a.play().catch(() => {});
    // другое приложение (звонок, Discord) может забрать звук и поставить фон на паузу — тогда браузер
    // в фоне засыпает. Мягко возобновляем, не чаще раза в 10 с, чтобы не воевать за звук.
    a.onpause = () => setTimeout(() => { if(running && this.a === a && a.paused) a.play().catch(() => {}); }, 10000);
    if('mediaSession' in navigator){
      const again = (): void => { this.a?.play().catch(() => {}); repeatLast(); };
      for(const k of ['play','pause','stop','nexttrack','previoustrack'] as const) try{ navigator.mediaSession.setActionHandler(k, again); }catch{ /* не поддерживается */ }
      navigator.mediaSession.playbackState = 'playing';
      this.meta();
    }
  },
  stop(): void { if(this.a){ this.a.pause(); URL.revokeObjectURL(this.a.src); this.a = null; } },
  meta(): void {
    const title = last ? fmt(last.lt) + (last.pos ? '  P' + last.pos : '') : 'Ждём круг';
    window.GolosApp?.setStatus('Карт ' + (cfg.num || '?') + ':  ' + title);
    if(!('mediaSession' in navigator) || !this.a) return;
    navigator.mediaSession.metadata = new MediaMetadata({title, artist: 'Карт ' + (cfg.num || '?'), album: 'Голос круга'});
  }
};

let wake: WakeLockSentinel | null = null;
async function lockScreenOn(): Promise<void> { try{ if(running && document.visibilityState === 'visible' && 'wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); }catch{ /* не дали */ } }
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible'){ void lockScreenOn(); if(running && Keep.a?.paused) Keep.a.play().catch(()=>{}); } });

/* ---------- Kart Chrono ---------- */
type Status = 'off' | 'wait' | 'idle' | 'on';
const KC = {
  // status: off — не подключались/нет сети, wait — подключаемся, idle — сервер отвечает, но заезда нет, on — идут данные
  // epoch растёт с каждым снимком clear: номера кругов сравниваются только внутри одного снимка
  ws: null as WebSocket | null, status: 'off' as Status, comp: {} as Record<string, Comp>, primed: false, rs: {} as RunState, epoch: 0,
  saidLeader: null as SaidLeader | null, guid: null as Val, seenFor: null as string | null, run: '', raceName: '', runName: '', flag: null as Val,
  lostAt: 0, saidLost: false, timer: {} as Record<string, ReturnType<typeof setTimeout>>,
  hist: newHist(), finSaid: new Set<string>(), kSaid: {} as Record<string, string>,
  open(): void {
    if(Sim.on || this.ws && this.ws.readyState <= 1) return;
    let ws: WebSocket; try{ ws = new WebSocket(KC_WS); }catch{ return; }
    let opened = false, got = false;
    this.ws = ws; if(this.status === 'off') this.status = 'wait'; ui();
    ws.onopen = () => {
      opened = true; ws.send(JSON.stringify({trackId: cfg.track || STAYKI}));
      if(this.saidLost && cfg.sayConn) Voice.say(['back', '.']);
      this.saidLost = false; this.lostAt = 0;
    };
    ws.onmessage = (e: MessageEvent) => {
      got = true;
      if(typeof e.data !== 'string') return;
      let m: unknown; try{ m = JSON.parse(e.data); }catch{ return; }
      if(isMsg(m)) this.json(m);
    };
    ws.onclose = () => {
      if(this.ws === ws) this.ws = null;
      if(!running){ this.status = 'off'; ui(); return; }
      // Kart Chrono сразу закрывает соединение, если на треке нет активного заезда: это не обрыв связи
      if(opened && !got){ this.status = 'idle'; ui(); setTimeout(() => { if(running) this.open(); }, 10000); return; }
      if(!opened){                           // сервер недоступен: нет интернета или упал тайминг
        this.status = 'off';
        if(!this.lostAt) this.lostAt = Date.now();
        if(cfg.sayConn && !this.saidLost && Date.now() - this.lostAt > 20000){ this.saidLost = true; Voice.say(['lost', '.']); }
      } else this.status = 'wait';           // данные шли и оборвались — переподключаемся сразу
      ui();
      setTimeout(() => { if(running) this.open(); }, opened ? 1000 : 4000);
    };
    ws.onerror = () => {};
  },
  close(): void { const ws = this.ws; this.ws = null; if(ws) try{ ws.close(); }catch{ /* уже закрыт */ } this.status = 'off'; },
  json(m: Msg): void {
    this.status = 'on';
    if(m.command === 'clear'){ this.comp = {}; this.primed = false; this.epoch++; this.hist = newHist(); }
    if(m[F.RUN_GUID] != null) this.guid = m[F.RUN_GUID];
    if(m[F.RACE_NAME] != null) this.raceName = str(m[F.RACE_NAME]);
    if(m[F.RUN_NAME] != null) this.runName = str(m[F.RUN_NAME]);
    this.run = [this.raceName, this.runName].filter(Boolean).join(' · ');
    if(m[F.FLAG] != null) this.flag = m[F.FLAG];
    // состояние заезда для «осталось»: как на табло Kart Chrono (doUpdateFinishParam в их dataPullerWS2.js)
    if(m.command === 'clear') this.rs = {};
    for(const k of [F.RACE_TIME, F.TIME_TO_GO, F.TOTAL_LAPS, F.LAPS_TO_GO, F.FINISH_TYPE]) if(m[k] != null) this.rs[k] = m[k];
    if(m[F.RACE_TIME] != null || m[F.TIME_TO_GO] != null) this.rs.at = Date.now();
    for(const sec of [m.results, m.pitlane]) if(sec) for(const cid in sec){ const d = sec[cid]; if(d) this.diff(cid, d); }
    if(m.command === 'clear') this.primed = true;   // круги из снимка не озвучиваем, только новые
    // карт появляется в тайминге только после первого пересечения линии — сообщаем об этом голосом один раз за заезд
    const seenKey = str(this.guid || this.run) + '|' + cfg.num;
    if(running && cfg.num && this.seenFor !== seenKey && Object.values(this.comp).some(isMe)){
      this.seenFor = seenKey; Voice.say(['seen', ...kartKeys(cfg.num), '.']);
    }
    ui();
  },
  diff(cid: string, d: Comp): void {
    const prev = this.comp[cid] ?? {}, c = this.comp[cid] = {...prev, ...d};
    const n = num(c[F.LAPS]), lapped = F.LAPS in d && d[F.LAPS] !== prev[F.LAPS];
    if(n > 0 && (lapped || F.DIFF in d)){            // для разрывов до соперников
      const g = c[F.POS] === 1 ? 0 : num(c[F.DIFF]);
      if(isFinite(g)) (this.hist.diff[cid] ??= {})[n] = g;
      if(lapped) (this.hist.at[cid] ??= {})[n] = Date.now();
    }
    if(!this.primed || !isMe(c)) return;
    if(!(F.LAPS in d && d[F.LAPS] !== prev[F.LAPS]) && !(F.LAST1 in d && d[F.LAST1] !== prev[F.LAST1])) return;
    // поля круга, позиции и лидера могут прийти разными диффами — ждём, пока всё доедет
    clearTimeout(this.timer[cid]);
    this.timer[cid] = setTimeout(() => this.lap(cid), 700);
  },
  rivals(cid: string, s: Say): Rival[] {
    const c = this.comp[cid], pos = num(c?.[F.POS]), out: Rival[] = [], ents = Object.entries(this.comp);
    const near = (oc: string, what: Rival['what']): void => {
      const o = this.comp[oc], op = num(o?.[F.POS]); if(!o || !(op > 0) || !(pos > 0) || op === pos) return;
      const side = op < pos ? 'ahead' : 'behind', [a, b] = side === 'ahead' ? [oc, cid] : [cid, oc];
      const best = s.gapBy === 'best';
      out.push({lead: [], kart: false, side, what, cmp: 'track', lt: numOrNull(o[F.LAST1]),
        gap: best ? bestGap(this.comp, a, b) : trackGap(this.hist, this.comp, a, b), prev: best ? null : trackGap(this.hist, this.comp, a, b, 1)});
    };
    const at = (p: number): string | undefined => ents.find(([, x]) => num(x[F.POS]) === p)?.[0];
    const ah = at(pos - 1), bh = at(pos + 1);
    if(s.ahead !== 'off' && ah) near(ah, s.ahead);
    if(s.behind !== 'off' && bh) near(bh, s.behind);
    for(const k of s.karts){
      const e = ents.find(([oc, x]) => oc !== cid && sameKart(str(x[F.NUM]), k.num)); if(!e || !c) continue;
      const [, o] = e, lead = kartKeys(k.num), cmp = s.kartCmp;
      // круги: последние или лучшие; по лучшим — только когда у кого-то из двоих он обновился
      const f = cmp === 'best' ? F.BEST : F.LAST1, mine = num(c[f]), his = num(o[f]);
      if(!(mine > 0) || !(his > 0)) continue;
      if(cmp === 'best'){ const key = mine + '|' + his; if(this.kSaid[k.num] === key) continue; this.kSaid[k.num] = key; }
      const d = his - mine;
      out.push({lead, kart: true, side: d < 0 ? 'ahead' : 'behind', what: k.what, cmp, gap: d ? Math.abs(d) : null, prev: null, lt: his});
    }
    return out;
  },
  // лидер вот-вот обгонит на круг: он пересечёт линию меньше чем через 3 с после нас (в гонке позади нас на трассе может быть только он)
  blue(cid: string, n: number | null, s: Say): boolean {
    const L = Object.entries(this.comp).find(([, x]) => x[F.POS] === 1);
    if(!s.blue || s.gapBy !== 'track' || !L || L[0] === cid || n == null) return false;
    const tL = this.hist.at[L[0]]?.[num(L[1][F.LAPS])], tMe = this.hist.at[cid]?.[n] ?? Date.now(), lt = num(L[1][F.LAST1]);
    if(tL == null || !(lt > 0)) return false;
    const dt = tL + lt - tMe;
    return dt > 0 && dt < 3000;
  },
  lap(cid: string): void {
    const c = this.comp[cid]; if(!c) return;
    const lt = num(c[F.LAST1]), n = numOrNull(c[F.LAPS]);
    if(!(lt > 0)) return;
    if(last && last.cid === cid && last.epoch === this.epoch && (n != null ? last.n != null && n <= last.n : lt === last.lt)) return;
    const s = sayOf(cfg), same = !!last && last.cid === cid && last.run === this.run;
    const j = judgeLeader(this.comp, cid, s.leaderMode, this.saidLeader, this.epoch);
    if(j.fresh) this.saidLeader = {epoch:this.epoch, lid:j.lid, val:j.raw};
    // серии считаются по заезду, а не по epoch: переподключение посреди гонки их не сбрасывает
    const pos = numOrNull(c[F.POS]), best = numOrNull(c[F.BEST]);
    const taunt = streak.lap(str(this.guid || this.run) + '|' + cid, n, pos);
    pushLap({cid, epoch:this.epoch, taunt, run:this.run, n, lt, pos, gap:numOrNull(c[F.DIFF]), best,
      pb: best != null && best > 0 && lt <= best && (n != null ? n > 1 : laps.some(l => l.run === this.run)),
      leader:j.leader, me1:j.me1, sayLeader: s.leaderWhen !== 'new' || j.fresh, at: Date.now(),
      prevBest: same ? last?.best ?? null : null,
      rivals: this.rivals(cid, s), doRivals: s.every <= 1 || n == null || n % s.every === 0,
      blue: this.blue(cid, n, s), finish: this.finish(s)});
  },
  finish(s: Say): FinishCue | null {
    const f = s.finish ? finishCue(this.rs, Date.now()) : null, key = str(this.guid || this.run) + '|' + f;
    if(!f || this.finSaid.has(key)) return null;
    this.finSaid.add(key); return f;
  }
};

function pushLap(lap: Lap): void {
  last = lap; laps.unshift(lap); if(laps.length > 60) laps.pop();
  announce(lap); Keep.meta(); ui();
}
function repeatLast(): void { if(last) announce({...last, sayLeader:true, taunt:null, blue:false, finish:null}); else Voice.say(['nolaps', '.']); }
window.repeatLast = repeatLast;   // зовёт Android-приложение по кнопке наушников

/* ---------- Симулятор: фейковый заезд через настоящий разбор KC (json → diff → lap → Streak → announce) ---------- */
interface SimKart { num: string | number; name: string; base: number; best: number; last: number; laps: number }
const Sim = {
  on: false, t: null as ReturnType<typeof setInterval> | null, mute: false,
  plan: [] as PlanStep[], i: 0, lapN: 0, lost: false, guid: '', me: '', k: {} as Record<string, SimKart>, order: [] as string[],
  toggle(): void { if(this.on) this.end(); else this.begin(); },
  begin(): void {
    $('#simLog').innerHTML = '';
    if(!cfg.num){ this.note('Укажи номер карта в Настройках → «Карт и трасса».'); return; }
    const plan = parsePlan(cfg.simPlan);
    if(typeof plan === 'string'){ this.note(`Не понял «${plan}». Пример: 13*3 5*4 7 x r`); return; }
    if(running) stop();
    this.plan = plan; this.i = 0; this.lapN = 0; this.lost = false; this.guid = 'sim-' + Date.now();
    const N = Math.max(14, ...plan.filter(p => /\d/.test(p)).map(Number));
    this.me = 'sim' + cfg.num; this.k = {};
    for(let i = 1; i < N; i++){ const n = String(i) === cfg.num ? 90 + i : i; this.k['s' + i] = {num:n, name:'Пилот ' + n, base:63000 + i*200, best:0, last:0, laps:0}; }
    this.k[this.me] = {num:cfg.num, name:'Ты', base:64000, best:0, last:0, laps:0};
    this.order = Object.keys(this.k);
    this.on = true; this.mute = cfg.simEvery < 2;
    KC.close(); KC.comp = {}; last = null;
    start();
    this.note(this.mute ? 'Симуляция без голоса: смотри текст ниже.' : 'Симуляция: круги идут, голос включён.');
    this.snap();
    this.t = setInterval(() => this.tick(), cfg.simEvery * 1000);
    ui();
  },
  end(msg?: string, soft?: boolean): void {
    if(this.t) clearInterval(this.t);
    this.t = null; this.on = false;
    for(const k in KC.timer) clearTimeout(KC.timer[k]);   // круг, ждущий 700 мс, не должен доехать до следующего запуска
    if(msg) this.note(msg);
    stop(soft); KC.comp = {}; ui();
  },
  rows(): Record<string, Comp> {
    const r: Record<string, Comp> = {};
    this.order.forEach((id, i) => { const c = this.k[id]; if(!c) return;
      r[id] = {[F.POS]:i + 1, [F.NUM]:c.num, [F.NAME]:c.name, [F.BEST]:c.best, [F.LAST1]:c.last, [F.LAPS]:c.laps, [F.DIFF]:i ? i*1700 : 0}; });
    return r;
  },
  ttg(): number { return Math.max(0, 5*3600 - this.lapN*65); },
  snap(): void { KC.json({command:'clear', [F.RUN_GUID]:this.guid, [F.RACE_NAME]:'Симуляция', [F.RUN_NAME]:'Заезд', [F.FINISH_TYPE]:'finishByTime', [F.TIME_TO_GO]:this.ttg(), results:this.rows()}); },
  tick(): void {
    let tok: PlanStep;
    if(this.plan.length){ const p = this.plan[this.i++]; if(p == null){ this.end('Сценарий закончился.', true); return; } tok = p; }
    else tok = String(Math.max(1, Math.min(this.order.length, this.order.indexOf(this.me) + 1 + Math.round(Math.random()*2 - 1))));
    if(tok === 'r'){ this.note('Переподключение (новый снимок, круги не пропали).'); this.snap(); return; }
    if(this.lost && tok !== 'x'){ this.lost = false; this.note('Связь вернулась.'); this.snap(); }
    this.lapN++;
    for(const c of Object.values(this.k)){ c.laps++; c.last = c.base + Math.floor(Math.random()*2500); if(!c.best || c.last < c.best) c.best = c.last; }
    if(tok !== 'x'){ const p = Math.max(1, Math.min(+tok, this.order.length)); this.order = this.order.filter(id => id !== this.me); this.order.splice(p - 1, 0, this.me); }
    if(tok === 'x'){ this.lost = true; this.note(`Круг ${this.lapN} — нет связи, не дошёл.`); return; }
    KC.json({[F.TIME_TO_GO]:this.ttg(), results:this.rows()});
  },
  said(lap: Lap, seq: Seq): void {
    const txt = seqText(seq);
    const st = STREAKS.map(r => `${r.id} ${streak.s[r.id]?.n ?? 0}/${r.laps}`).join(', ');
    const off = tauntOff(), tag = lap.taunt ? ` · приколдес «${lap.taunt}»${off ? ` (молчит: ${off})` : ''}` : '';
    this.add(`<b>круг ${lap.n ?? '?'}</b> · P${lap.pos ?? '—'} · ${fmt(lap.lt)} · серии: ${esc(st)}${esc(tag)}<br>«${esc(txt)}»`, lap.taunt ? 'hit' : '');
  },
  note(t: string): void { this.add(esc(t), 'sys'); },
  add(html: string, cls: string): void { const el = $('#simLog'), d = document.createElement('div'); d.className = cls; d.innerHTML = html; el.append(d); el.scrollTop = el.scrollHeight; }
};

/* ---------- Старт/стоп ---------- */
let startLast: string | null = null;
function start(): void {
  running = true;
  Keep.start();                       // в обработчике нажатия — иначе браузер не даст играть звук
  // iPhone: без этого беззвучный режим (переключатель сбоку) глушит WebAudio, Safari 17+
  try{ if(navigator.audioSession) navigator.audioSession.type = 'playback'; }catch{ /* нет API */ }
  void Clips.audio().resume();        // AudioContext оживает только по нажатию
  // GLaDOS с «Приколдесами»: после «Слежу за картом N» — пауза ~1 с (0.45 «.» + 0.6) и случайная фраза из start
  const v = curVoice();
  const sp = cfg.num && v?.start && !tauntOff() ? startLast = pick(v.start.filter(k => Clips.buf[k]), startLast) ?? null : null;
  Voice.say(!cfg.num ? ['setnum', '.'] : ['watch', ...kartKeys(cfg.num), '.', ...(sp ? [0.6, sp, '.'] : [])]);
  KC.open(); void lockScreenOn(); ui();
}
function stop(soft?: boolean): void {   // soft — не обрывать то, что сейчас говорится (конец симуляции)
  running = false; KC.close(); Keep.stop();
  if(Sim.on){ Sim.end(); return; }
  try{ void wake?.release(); }catch{ /* уже отпущен */ } wake = null;
  if(!soft) Voice.cancel();
  ui();
}

/* ---------- Карманный режим: Chrome на Android теряет мобильный интернет при выключенном экране,
   поэтому экран остаётся включённым (wake lock), но чёрным и глухим к случайным касаниям ---------- */
const Pocket = {
  hold: undefined as ReturnType<typeof setTimeout> | undefined, hide: undefined as ReturnType<typeof setTimeout> | undefined,
  on(): void {
    if(!running) start();
    $('#pocket').hidden = false; void lockScreenOn();
    try{ document.documentElement.requestFullscreen().catch(() => {}); }catch{ /* нет API */ }
  },
  off(): void {
    $('#pocket').hidden = true; $('#pkExit').hidden = true;
    try{ if(document.fullscreenElement) void document.exitFullscreen(); }catch{ /* нет API */ }
  },
  bind(): void {
    const el = $('#pocket'), block = (e: Event): void => { e.preventDefault(); e.stopPropagation(); };
    const isExit = (e: Event): boolean => e.target instanceof Element && e.target.id === 'pkExit';
    $('#pocketOn').onclick = () => this.on();
    el.addEventListener('pointerdown', e => {
      if(isExit(e)) return;
      block(e); clearTimeout(this.hold);
      this.hold = setTimeout(() => { $('#pkExit').hidden = false; clearTimeout(this.hide); this.hide = setTimeout(() => { $('#pkExit').hidden = true; }, 4000); }, 3000);
    });
    for(const ev of ['pointerup','pointercancel','pointerleave']) el.addEventListener(ev, () => clearTimeout(this.hold));
    for(const ev of ['click','contextmenu','touchstart','touchmove']) el.addEventListener(ev, e => { if(!isExit(e)) block(e); }, {passive:false});
    $('#pkExit').onclick = () => this.off();
  }
};

/* ---------- Секрет: GLaDOS открывается удержанием «Проверить голос» 5 с ---------- */
// Отдельный ключ: normCfg и классическая страница его не трогают
const SECRET_KEY = 'lapvoice.glados';
const Secret = {
  open(): boolean { try{ return localStorage.getItem(SECRET_KEY) === '1'; }catch{ return false; } },
  set(on: boolean): void { try{ if(on) localStorage.setItem(SECRET_KEY, '1'); else localStorage.removeItem(SECRET_KEY); }catch{ /* приватный режим */ } },
  unlock(): void {
    this.set(true);
    const g = document.createElement('div'); g.id = 'glitch'; document.body.append(g); setTimeout(() => g.remove(), 800);
    cfg.voice = 'nn:glados'; save(); Voice.fill(); loadVoice();
    Greet.ask(curVoice()?.unlock, true);     // одна фраза: открытие, а без её фрагмента — обычное приветствие
    ui();
  },
  reset(): void {
    this.set(false);
    if(curVoice()?.secret){ cfg.voice = 'nn:dmitry'; save(); loadVoice(); }
    Voice.fill(); ui();
  },
  // с 2 с кнопка едва заметно «глючит», с 3.5 с — сильнее, на 5 с — открытие; отпустил раньше — молча сброс
  hold(btn: HTMLElement, tap: () => void): void {
    let t: Array<ReturnType<typeof setTimeout>> = [], fired = false;
    const reset = (): void => { t.forEach(clearTimeout); t = []; btn.classList.remove('g1', 'g2'); };
    btn.addEventListener('pointerdown', () => {
      reset(); fired = false;
      if(this.open()) return;
      t = [setTimeout(() => btn.classList.add('g1'), 2000),
        setTimeout(() => { btn.classList.remove('g1'); btn.classList.add('g2'); }, 3500),
        setTimeout(() => { reset(); fired = true; this.unlock(); }, 5000)];
    });
    for(const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, reset);
    btn.addEventListener('contextmenu', e => e.preventDefault());
    btn.addEventListener('click', () => { if(fired){ fired = false; return; } tap(); });
  }
};

/* ---------- «Для разработчика»: скрыт, открывается 7 быстрыми нажатиями на строку версии (как в Android) ---------- */
const DEV_KEY = 'lapvoice.dev';
const Dev = {
  n: 0, at: 0,
  on(): boolean { try{ return localStorage.getItem(DEV_KEY) === '1'; }catch{ return false; } },
  set(on: boolean): void {
    try{ if(on) localStorage.setItem(DEV_KEY, '1'); else localStorage.removeItem(DEV_KEY); }catch{ /* приватный режим */ }
    const d = $<HTMLDetailsElement>('#dev'); d.hidden = !on; d.open = on;
    this.n = 0; this.label();
  },
  tap(): void {
    if(this.on()) return;
    const now = Date.now();
    this.n = now - this.at < 1000 ? this.n + 1 : 1; this.at = now;
    if(this.n >= 7){ this.set(true); $('#ver').textContent = 'Режим разработчика включён'; return; }
    this.label();
  },
  label(): void {
    const left = 7 - this.n;
    $('#ver').textContent = !this.on() && this.n >= 4 ? `Ещё ${left} ${left === 1 ? 'нажатие' : 'нажатия'}` : 'Сборка ' + (new URL(import.meta.url).searchParams.get('v') ?? 'локальная');
  }
};

/* ---------- Тема: Авто (по системе) / Светлая / Тёмная; до отрисовки её ставит inline-скрипт в <head> ---------- */
type ThemeName = 'auto' | 'light' | 'dark';
const THEME_KEY = 'lapvoice.theme';
const Theme = {
  get(): ThemeName { try{ const t = localStorage.getItem(THEME_KEY); return t === 'light' || t === 'dark' ? t : 'auto'; }catch{ return 'auto'; } },
  set(t: ThemeName): void {
    try{ if(t === 'auto') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, t); }catch{ /* приватный режим */ }
    this.apply();
  },
  apply(): void {
    const t = this.get(), h = document.documentElement;
    if(t === 'auto') delete h.dataset['theme']; else h.dataset['theme'] = t;
    const dark = t === 'dark' || t === 'auto' && !(window.matchMedia?.('(prefers-color-scheme: light)')?.matches ?? false);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0d1113' : '#eef2f3');
    window.GolosApp?.setBars?.(dark);        // есть только в новом APK
  }
};

/* ---------- Вкладки. «Назад» (WebView goBack на Android, кнопка браузера): с Табло/Настроек — на Заезд ---------- */
type Tab = 'run' | 'board' | 'set';
const TAB_EL: Readonly<Record<Tab, string>> = {run:'#tabRun', board:'#tabBoard', set:'#tabSet'};
const tabOf = (x: unknown): Tab => x && typeof x === 'object' && 'tab' in x && (x.tab === 'board' || x.tab === 'set') ? x.tab : 'run';
let tabNow: Tab = 'run';
/* ---------- Вид: вкладки или все разделы на одной странице (кнопка вверху), подсказка о ней — один раз ---------- */
const LAYOUT_KEY = 'lapvoice.layout', TIP_KEY = 'lapvoice.tipLayout';
const store = {
  get(k: string): string | null { try{ return localStorage.getItem(k); }catch{ return null; } },
  set(k: string, v: string | null): void { try{ if(v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); }catch{ /* приватный режим */ } }
};
const onePage = (): boolean => store.get(LAYOUT_KEY) === 'one';
function layout(): void {
  const one = onePage(), b = $('#layoutBtn');
  document.documentElement.classList.toggle('one', one);
  b.setAttribute('aria-pressed', String(one));
  b.setAttribute('aria-label', one ? 'Вкладки внизу' : 'Все разделы на одной странице');
  b.querySelector('use')?.setAttribute('href', one ? '#i-tabs' : '#i-one');
  if(one && tabOf(history.state) !== 'run') history.replaceState(null, '');
  show(one ? 'run' : tabNow);
}
function tipDone(): void { store.set(TIP_KEY, '1'); $('#layoutTip').hidden = true; }

function show(t: Tab): void {
  tabNow = t;
  for(const k of ['run', 'board', 'set'] as const) $(TAB_EL[k]).hidden = !onePage() && k !== t;
  for(const b of document.querySelectorAll<HTMLElement>('.nav [data-tab]')) b.setAttribute('aria-selected', String(b.dataset['tab'] === t));
  document.documentElement.scrollTop = 0;
  ui();
}
function goTab(t: Tab): void {
  if(onePage()){ $(TAB_EL[t]).scrollIntoView?.(); return; }
  if(t === tabNow) return;
  if(t === 'run'){ if(tabOf(history.state) !== 'run') history.back(); else show('run'); return; }
  if(tabNow === 'run') history.pushState({tab:t}, ''); else history.replaceState({tab:t}, '');
  show(t);
}
addEventListener('popstate', e => { if(!onePage()) show(tabOf(e.state)); });

/* ---------- UI ---------- */
const byPos = (a: Comp, b: Comp): number => (num(a[F.POS]) || 99) - (num(b[F.POS]) || 99);
const hasNum = (c: Comp): boolean => c[F.NUM] != null && c[F.NUM] !== '';
// Табло всех картов, как на сайте тайминга; строку не нажать — чтобы на ходу случайно не сменить свой карт
function renderBoard(): void {
  const rows = Object.values(KC.comp).filter(hasNum).sort(byPos);
  const best = Math.min(...rows.map(c => num(c[F.BEST]) > 0 ? num(c[F.BEST]) : Infinity));
  $('#boardBody').innerHTML = rows.length ? rows.map(c => `<tr class="${isMe(c) ? 'me' : ''}">
      <td>${c[F.POS] || ''}</td><td><b>${esc(c[F.NUM])}</b></td><td class="nm">${esc(c[F.TEAM] || c[F.NAME] || '')}</td>
      <td>${fmt(num(c[F.LAST1]))}</td><td class="${num(c[F.BEST]) === best ? 'tb' : ''}">${fmt(num(c[F.BEST]))}</td>
      <td>${c[F.LAPS] ?? ''}</td><td>${c[F.POS] === 1 ? '' : fmtGap(numOrNull(c[F.DIFF])).replace('—', '')}</td></tr>`).join('')
    : `<tr><td colspan="7" class="empty">${running ? 'Ждём данные: таблица заполнится, когда на треке идёт заезд.' : 'Нажми СТАРТ на вкладке «Заезд» — табло подключится к таймингу.'}</td></tr>`;
}

function renderRun(): void {
  $('#tauntRow').hidden = !curVoice()?.taunts;   // «Приколдесы» есть только у GLaDOS
  $('#leaderWhenRow').hidden = sayOf(cfg).leaderMode === 'off';
  const on = running && KC.status === 'on';
  $('#runbar').hidden = !on;
  if(!on) return;
  $('#raceName').textContent = KC.raceName || 'Заезд';
  $('#runName').textContent = KC.runName || '—';
  // между обновлениями сервера время досчитываем сами, но не больше 10 с и не на красном флаге/финише
  const r = KC.rs, dt = KC.flag !== 2 && KC.flag !== 3 && r.at ? Math.min(10, Math.floor((Date.now() - r.at)/1000)) : 0;
  const c = runClock(r, dt, fmtClock), box = $('#ttgBox');
  box.className = 'ttg' + (KC.flag === 2 ? ' red' : KC.flag === 3 ? ' fin' : KC.flag === 4 ? ' warm' : '');
  $('#ttgLbl').textContent = KC.flag === 2 ? 'красный флаг' : KC.flag === 3 ? 'финиш' : KC.flag === 4 ? 'разминка' : c ? c[0] : '';
  $('#ttg').textContent = KC.flag === 3 ? '🏁' : c ? c[1] : '';
}
const LEADER_LBL = {p1best:'Лидер, лучший', p1last:'Лидер, последний', best:'Лучший заезда', off:'Лидер'} as const;
function ui(): void {
  renderRun();
  const st = KC.status, where = trackName(cfg.track) || 'своя трасса';
  $('#dot').className = 'dot ' + (st === 'on' ? 'on' : st === 'off' ? '' : 'wait');
  $('#run').textContent = Sim.on ? 'симуляция заезда' : !running ? where + ' · остановлено' :
    st === 'on' ? [where, KC.runName].filter(Boolean).join(' · ') :
    st === 'idle' ? where + ': активного заезда нет' : st === 'wait' ? 'подключаюсь…' : 'нет связи, переподключаюсь…';
  $('#goTxt').textContent = running ? 'СТОП' : 'СТАРТ';
  $('#go').querySelector('use')?.setAttribute('href', running ? '#i-stop' : '#i-play');
  $('#go').className = 'go' + (running ? ' stop' : '');
  $('#testTxt').textContent = Sim.on ? 'Остановить симуляцию' : 'Запустить симуляцию';
  $('#kNum').textContent = cfg.num || '—';
  $('#rateGl').hidden = !Secret.open();
  $('#kartLinkTxt').textContent = 'Карт ' + (cfg.num || '—') + ' · ' + where;
  const me = Object.values(KC.comp).find(isMe);
  $('#lap').textContent = last ? fmt(last.lt) : me && num(me[F.LAST1]) > 0 ? fmt(num(me[F.LAST1])) : '-:--.--';
  $('#lap').className = 'lap' + (last?.pb ? ' pb' : '');
  $('#pkLap').textContent = last ? fmt(last.lt) : '';
  if(tabNow === 'board' || onePage()) renderBoard();
  $('#best').textContent = fmt(me ? num(me[F.BEST]) : last?.best);
  $('#pos').textContent = String((me ? me[F.POS] : last?.pos) || '—');
  $('#laps').textContent = String((me ? me[F.LAPS] : last?.n) ?? '—');
  $('#gap').textContent = fmtGap(me ? numOrNull(me[F.DIFF]) : last?.gap);
  $('#leaderLbl').textContent = LEADER_LBL[sayOf(cfg).leaderMode];
  $('#leader').textContent = last?.me1 ? 'ты лидер' : fmt(last?.leader);
  const hint = cfg.voice.startsWith('nn:') && !Voice.neural()
      ? `Загружаю голос «${esc(curVoice()?.name ?? '')}»: ${Clips.progress()}/${CLIP_KEYS.length}… пока говорит системный голос.`
        + (Clips.errs.length ? `<br>Не скачалось ${Clips.errs.length}, пробую снова. ${esc(Clips.errs[0])}` : '')
    : running && cfg.keep === 0 && !window.GolosApp ? 'Фоновый звук выключен — при выключенном экране браузер может заснуть.' : '';
  $('#bgHint').innerHTML = hint; $('#bgHint').hidden = !hint;
  const chips = Object.values(KC.comp).filter(hasNum).sort(byPos);
  $('#chips').innerHTML = chips.length
    ? chips.map(c => `<button class="chip${isMe(c) ? ' sel' : ''}" data-n="${esc(c[F.NUM])}">${esc(c[F.NUM])}<i>${esc(c[F.TEAM] || c[F.NAME] || '')}</i></button>`).join('')
    : '<p class="hint">Участники заезда появятся здесь после СТАРТ — можно выбрать себя нажатием.</p>';
  $('#list').innerHTML = laps.length
    ? laps.slice(0, 30).map(l => `<div class="${l.pb ? 'pb' : ''}"><span>${l.n ?? ''}</span><span>${fmt(l.lt)}</span><span>${l.pos ? 'P' + l.pos : ''}</span></div>`).join('')
    : '<p class="hint">Пока нет кругов</p>';
}

const closestData = (e: Event, attr: string): HTMLElement | null => e.target instanceof Element ? e.target.closest<HTMLElement>(`[${attr}]`) : null;
const SEGS = ['rate', 'keep', 'simEvery'] as const;
const SAY_SEGS = ['rep', 'leaderWhen', 'lapAs', 'ahead', 'behind', 'gapBy', 'kartCmp', 'every'] as const;
const SWITCHES: readonly BoolKey[] = ['sayTaunt', 'sayConn'];
const MAX_MODES = 10;
function mark(el: HTMLElement, v: string): void { for(const b of el.querySelectorAll<HTMLElement>('[data-v]')) b.setAttribute('aria-checked', String(b.dataset['v'] === v)); }
/* ---------- Режимы: «Без режима» правит поля cfg, режим — свою копию; готовый после правки можно сбросить ---------- */
const Modes = {
  delAsk: false,
  fill(): void {
    const sel = $<HTMLSelectElement>('#mode');
    sel.innerHTML = `<option value="">Без режима</option>` + modeIds(cfg.modes).map(id => `<option value="${id}">${esc(modeName(cfg.modes, id))}</option>`).join('');
    sel.value = cfg.mode;
  },
  own(): number { return Object.keys(cfg.modes).filter(id => !PRESETS[id]).length; },
  sync(): void {
    const id = cfg.mode, p = PRESETS[id], rec = cfg.modes[id], changed = !!p && !!rec && !sameSay(rec.say, p.say);
    $('#modeReset').hidden = !changed;
    $('#modeDel').hidden = !id || !!p;
    $('#modeNameRow').hidden = !id || !!p;
    $('#modeNew').toggleAttribute('disabled', this.own() >= MAX_MODES);
    $('#modeDel').textContent = this.delAsk ? 'Точно удалить?' : 'Удалить режим';
    if(!id || p) this.delAsk = false;
    $in('#modeName').value = rec && !p ? rec.name : '';
    $('#modeHint').textContent = !id ? 'Настройки ниже — как раньше: зашёл, выставил, поехал.'
      : p ? (changed ? 'Готовый режим изменён — можно вернуть исходные.' : 'Готовый режим. Правки ниже сохраняются в нём.')
      : this.own() >= MAX_MODES ? `Своих режимов — максимум ${MAX_MODES}.` : 'Свой режим. Правки ниже сохраняются в нём.';
  },
  set(id: string): void { cfg.mode = id; this.delAsk = false; save(); this.fill(); syncControls(); ui(); },
  add(): void {
    if(this.own() >= MAX_MODES) return;
    const id = 'u' + Date.now(), names = new Set(Object.values(cfg.modes).map(m => m.name));
    let i = this.own() + 1; while(names.has('Мой режим ' + i)) i++;
    cfg.modes[id] = {name: 'Мой режим ' + i, say: sayOf(cfg)};
    this.set(id);
  },
  del(): void {
    if(!this.delAsk){ this.delAsk = true; this.sync(); return; }
    delete cfg.modes[cfg.mode]; this.set('');
  },
  reset(): void { delete cfg.modes[cfg.mode]; save(); syncControls(); ui(); },
  rename(v: string): void { const rec = cfg.modes[cfg.mode]; if(!rec || PRESETS[cfg.mode]) return; rec.name = v.trim().slice(0, 30) || 'Мой режим'; save(); this.fill(); }
};
// Правка «Что говорить» — в выбранный режим или в «Без режима»
function setSay(patch: Partial<Record<keyof Say, unknown>>): void {
  const cur = sayOf(cfg), next = normSay({...cur, ...patch}, cur);
  if(cfg.mode) cfg.modes[cfg.mode] = {name: modeName(cfg.modes, cfg.mode), say: next};
  else Object.assign(cfg, next);
  save(); syncControls(); ui();
}
const WHAT_LBL = {gap:'отставание', time:'время', both:'оба'} as const;
function renderKarts(s: Say): void {
  $('#kartList').innerHTML = s.karts.map((k, i) => `<div class="krow"><b>${esc(k.num)}</b>
    <div class="seg wrap" data-i="${i}" role="radiogroup" aria-label="Карт ${esc(k.num)}: что говорить">${(['gap', 'time', 'both'] as const).map(w =>
      `<button role="radio" data-v="${w}" aria-checked="${k.what === w}">${WHAT_LBL[w]}</button>`).join('')}</div>
    <button class="kdel" data-del="${i}" aria-label="Убрать карт ${esc(k.num)}">✕</button></div>`).join('')
    || '<p class="hint">Пока никого. Добавь номер соперника или напарника.</p>';
}
/* ---------- Справка: «?» у настройки → лист с описанием и примерами (говорит выбранный голос); подсказка о «?» — один раз ---------- */
const HELP_TIP = 'lapvoice.tipHelp', HELP_SEEN = 'lapvoice.helpSeen';   // подсказка-плашка; «?» пульсируют, пока ни одну не открыли
const Help = {
  cur: null as string | null,
  init(): void {
    for(const row of document.querySelectorAll<HTMLElement>('[data-help]')){
      const k = row.dataset['help'] ?? '', h = HELP[k], lbl = row.querySelector<HTMLElement>('.lbl');
      if(!h || !lbl) continue;
      const wrap = document.createElement('div'), b = document.createElement('button');
      wrap.className = 'lrow'; b.className = 'qh'; b.type = 'button'; b.textContent = '?'; b.dataset['h'] = k; b.setAttribute('aria-label', 'Что это: ' + h.t);
      lbl.replaceWith(wrap); wrap.append(b, lbl);
    }
    $('#tabSet').addEventListener('click', e => { const b = closestData(e, 'data-h'); if(b) this.open(b.dataset['h'] ?? ''); });
    $('#helpOk').onclick = () => this.close();
    $('#help').onclick = e => { if(e.target === e.currentTarget) this.close(); };
    $('#helpEx').onclick = e => {
      const ex = (attr: string): Ex | undefined => { const b = closestData(e, attr); return b && this.cur ? HELP[this.cur]?.ex[Number(b.getAttribute(attr))] : undefined; };
      const on = ex('data-on'), p = on && exOn(on, sayOf(cfg)), x = ex('data-ex');
      if(p){ setSay(p); this.render(); }
      else if(x?.seq){ Voice.cancel(); void Clips.audio().resume(); Voice.say(x.seq); }
    };
    addEventListener('keydown', e => { if(e.key === 'Escape' && !$('#help').hidden) this.close(); });
    $('#helpTipOk').onclick = () => this.tipDone();
    $('#helpTip').hidden = store.get(HELP_TIP) === '1';
    document.documentElement.classList.toggle('helpNew', store.get(HELP_SEEN) !== '1');
  },
  open(k: string): void {
    const h = HELP[k]; if(!h) return;
    this.cur = k; this.tipDone();
    store.set(HELP_SEEN, '1'); document.documentElement.classList.remove('helpNew');
    this.render();
    $('#help').hidden = false; $('#helpOk').focus();
  },
  render(): void {
    const h = this.cur ? HELP[this.cur] : null; if(!h) return;
    const s = sayOf(cfg);
    $('#helpT').textContent = h.t; $('#helpD').textContent = h.d;
    const miss = Voice.neural() && h.ex.some(x => x.seq?.some(q => typeof q === 'string' && q !== ',' && q !== '.' && !Clips.buf[q]));
    $('#helpMiss').hidden = !miss;
    $('#helpMiss').textContent = `У голоса «${curVoice()?.name ?? ''}» часть этих фраз ещё не записана — в заезде они промолчат.`;
    $('#helpEx').innerHTML = h.ex.map((x, i) => `<div class="ex${x.seq ? '' : ' mute'}"><button class="play" data-ex="${i}" aria-label="Послушать: ${esc(x.when)}">▶</button>`
      + `<div><b>${esc(x.when)}</b><span>${x.seq ? esc(seqText(x.seq)) : 'голос молчит'}</span></div>`
      + (x.on ? (isOn(x, s) ? '<span class="onok">включено</span>' : `<button class="on" data-on="${i}">Включить</button>`) : '') + '</div>').join('');
  },
  close(): void { Voice.cancel(); $('#help').hidden = true; this.cur = null; },
  tipDone(): void { store.set(HELP_TIP, '1'); $('#helpTip').hidden = true; }
};
function syncControls(): void {
  const s = sayOf(cfg);
  for(const id of SEGS) mark($('#' + id), String(id === 'rate' ? voiceRate() : cfg[id]));
  for(const id of SAY_SEGS) mark($('#' + id), String(s[id]));
  for(const b of $('#rate').querySelectorAll<HTMLButtonElement>('[data-v]')) b.disabled = +(b.dataset['v'] ?? 1) > (curVoice()?.maxRate ?? MAX_RATE);   // GLaDOS — не быстрее 1.15
  mark($('#theme'), Theme.get());
  for(const id of SWITCHES) $('#' + id).setAttribute('aria-checked', String(cfg[id]));
  for(const id of SAY_BOOLS) $('#' + id).setAttribute('aria-checked', String(s[id]));
  $<HTMLSelectElement>('#voice').value = cfg.voice;
  $<HTMLSelectElement>('#leaderMode').value = s.leaderMode;
  // компактно: подробности видны, только когда есть к чему их применить
  const near = s.ahead !== 'off' || s.behind !== 'off', row = (id: string): HTMLElement => $('#' + id).closest<HTMLElement>('.set') ?? $('#' + id);
  row('gapBy').hidden = !near;
  $('#trendRow').hidden = !near || s.gapBy !== 'track';
  row('kartCmp').hidden = !s.karts.length;
  row('every').hidden = !near && !s.karts.length;
  $('#blueRow').hidden = s.gapBy !== 'track';
  renderKarts(s); Modes.sync();
}
function setCfg(id: 'voice' | 'track' | typeof SEGS[number], v: string): void {
  Object.assign(cfg, normCfg({...cfg, [id]: v}, Object.keys(VOICES)));   // строку из контрола — в тип поля
  save();
  if(id === 'keep' && running) Keep.start();
  if(id === 'voice'){ loadVoice(); Greet.ask(curVoice()?.back); }
  if(id === 'voice' || id === 'rate') Clips.warm();
  if(id === 'track' && running){ KC.close(); KC.comp = {}; KC.open(); }
  syncControls(); ui();
}
function bind(): void {
  const vSel = $<HTMLSelectElement>('#voice'); vSel.onchange = () => setCfg('voice', vSel.value);
  const lSel = $<HTMLSelectElement>('#leaderMode'); lSel.onchange = () => setSay({leaderMode: lSel.value});
  for(const id of SEGS) $('#' + id).onclick = e => { const b = closestData(e, 'data-v'); if(b) setCfg(id, b.dataset['v'] ?? ''); };
  for(const id of SAY_SEGS) $('#' + id).onclick = e => { const b = closestData(e, 'data-v'); if(b) setSay({[id]: b.dataset['v'] ?? ''}); };
  for(const id of SWITCHES){ const el = $('#' + id); el.onclick = () => { cfg[id] = !cfg[id]; save(); syncControls(); }; }
  for(const id of SAY_BOOLS){ const el = $('#' + id); el.onclick = () => setSay({[id]: !sayOf(cfg)[id]}); }
  const mSel = $<HTMLSelectElement>('#mode'); mSel.onchange = () => Modes.set(mSel.value);
  $('#modeNew').onclick = () => Modes.add();
  $('#modeDel').onclick = () => Modes.del();
  $('#modeReset').onclick = () => Modes.reset();
  $in('#modeName').oninput = () => Modes.rename($in('#modeName').value);
  Modes.fill();
  const kIn = $in('#kartAdd');
  kIn.oninput = () => { const v = cleanKart(kIn.value); if(v !== kIn.value) kIn.value = v; };
  const addKart = (): void => {
    const v = cleanKart(kIn.value), s = sayOf(cfg);
    if(v && !s.karts.some(k => sameKart(k.num, v))) setSay({karts: [...s.karts, {num: v, what: 'gap'}]});
    kIn.value = '';
  };
  $('#kartAddBtn').onclick = addKart;
  kIn.onkeydown = e => { if(e.key === 'Enter') addKart(); };
  $('#kartList').onclick = e => {
    const s = sayOf(cfg), del = closestData(e, 'data-del');
    if(del){ setSay({karts: s.karts.filter((_, i) => i !== Number(del.dataset['del']))}); return; }
    const v = closestData(e, 'data-v'), row = v?.closest<HTMLElement>('[data-i]');
    if(v && row) setSay({karts: s.karts.map((k, i) => i === Number(row.dataset['i']) ? {...k, what: v.dataset['v']} : k)});
  };
  $('#theme').onclick = e => { const v = closestData(e, 'data-v')?.dataset['v']; if(v === 'auto' || v === 'light' || v === 'dark'){ Theme.set(v); syncControls(); } };
  window.matchMedia?.('(prefers-color-scheme: light)')?.addEventListener?.('change', () => Theme.apply());
  const numEl = $in('#num'); numEl.value = cfg.num;
  numEl.oninput = () => { cfg.num = cleanKart(numEl.value); if(numEl.value !== cfg.num) numEl.value = cfg.num; save(); last = null; ui(); };
  $('#chips').onclick = e => { const b = closestData(e, 'data-n'); if(!b) return; cfg.num = normKart(b.dataset['n'] ?? ''); numEl.value = cfg.num; save(); last = null; ui(); };
  $('#go').onclick = () => running ? stop() : start();
  $('#again').onclick = repeatLast;
  Pocket.bind();
  $('.nav').onclick = e => { const t = closestData(e, 'data-tab')?.dataset['tab']; if(t === 'run' || t === 'board' || t === 'set') goTab(t); };
  $('#kartLink').onclick = () => { goTab('set'); $('#secKart').scrollIntoView?.(); };
  $('#layoutBtn').onclick = () => { store.set(LAYOUT_KEY, onePage() ? null : 'one'); tipDone(); layout(); };
  $('#layoutTipOk').onclick = tipDone;
  $('#layoutTip').hidden = store.get(TIP_KEY) === '1';
  Help.init();
  const showBoost = (): void => { $('#boostVal').textContent = Math.round(cfg.boost * 100) + ' %'; };
  $in('#boost').value = String(cfg.boost);
  $('#boost').addEventListener('input', () => { cfg.boost = +$in('#boost').value; showBoost(); });
  $('#boost').addEventListener('change', () => { save(); Sample.say([...lapKeys(64326), '.']); });
  showBoost();
  // в Android-приложении: во время звонка Discord кнопки меняют громкость звонка, а не медиа — поднимаем медиа отсюда
  const app = window.GolosApp;
  if(app?.maxVolume){ $('#maxVolRow').hidden = false; $('#maxVol').onclick = () => app.maxVolume?.(); }
  $('#bgApp').hidden = !app; $('#bgWeb').hidden = !!app;
  Secret.hold($('#testV'), () => Sample.say([...lapKeys(64326), '.', 'leader', ',', ...lapKeys(63412), '.']));
  $('#unlockReset').onclick = () => Secret.reset();
  $('#ver').onclick = () => Dev.tap();
  $('#devHide').onclick = () => Dev.set(false);
  // как при первом запуске: все lapvoice.* (настройки, режимы, подсказки, тема, вид, секрет), кроме самого режима разработчика
  let resetAsk = false;
  $('#resetAll').onclick = () => {
    if(!resetAsk){ resetAsk = true; $('#resetAll').textContent = 'Точно? Всё с нуля, кроме этого раздела'; return; }
    try{ for(const k of Object.keys(localStorage)) if(k.startsWith('lapvoice.') && k !== DEV_KEY) localStorage.removeItem(k); }catch{ /* приватный режим */ }
    location.reload();
  };
  $('#dev').hidden = !Dev.on(); Dev.label();
  $('#test').onclick = () => Sim.toggle();
  const plan = $in('#simPlan'); plan.value = cfg.simPlan; plan.oninput = () => { cfg.simPlan = plan.value; save(); };
  const q = $in('#trackQ'), list = $('#tlist');
  let custom = false;
  const showCur = (): void => { $('#trackCur').textContent = trackName(cfg.track) || 'своя (trackId)'; $('#trackRow').hidden = !!trackName(cfg.track) && !custom; };
  const draw = (): void => {
    const has = q.value.trim(), found = has ? searchTracks(q.value).slice(0, 8) : [];
    list.innerHTML = found.map(([id, n, c]) => `<button data-id="${id}" class="${id === cfg.track ? 'sel' : ''}">${esc(n)}<small>${esc(c)}</small></button>`).join('')
      + (has && !found.length ? '<p class="hint">Ничего не нашлось — попробуй часть названия или город.</p>' : '')
      + (has ? '<button data-id="custom">Другая трасса<small>ввести trackId вручную</small></button>' : '');
  };
  q.oninput = draw;
  list.onclick = e => {
    const b = closestData(e, 'data-id'); if(!b) return;
    q.value = ''; draw();
    if(b.dataset['id'] === 'custom'){ custom = true; showCur(); $('#track').focus(); return; }
    custom = false; $in('#track').value = b.dataset['id'] ?? ''; setCfg('track', b.dataset['id'] ?? ''); showCur();
  };
  const tr = $in('#track'); tr.value = cfg.track;
  tr.addEventListener('change', () => { setCfg('track', tr.value.trim()); showCur(); });
  showCur(); syncControls();
}
if(curVoice()?.secret && !Secret.open()){ cfg.voice = 'nn:dmitry'; save(); }   // секретный голос без открытия не достаётся даже тем, у кого был выбран
if(tabOf(history.state) !== 'run') history.replaceState(null, '');   // после перезагрузки — всегда Заезд
Theme.apply();
Voice.fill();
loadVoice(); bind(); layout(); ui();
setInterval(() => { const d = new Date(); $('#clock').textContent = d.toTimeString().slice(0,8); renderRun(); }, 1000);

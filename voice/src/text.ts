/* Фразы: числа словами, ключи фрагментов озвучки, форматирование времени. */

/* Фраза = список ключей фрагментов: n0..n99 числа, z0..z9 «ноль N», f1/f2 «одна/две», слова из PHR;
   ',' — короткая пауза, '.' — конец фразы, число — пауза в секундах. Нейроголос склеивает mp3 из
   snd/<голос>/<ключ>.mp3 (генерирует make_clips.py), системный голос читает тот же текст. */
export type Seq = Array<string | number>;

const U = ['ноль','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять','одиннадцать','двенадцать','тринадцать','четырнадцать','пятнадцать','шестнадцать','семнадцать','восемнадцать','девятнадцать'] as const;
const T = ['','','двадцать','тридцать','сорок','пятьдесят','шестьдесят','семьдесят','восемьдесят','девяносто'] as const;

export function words(n: number, fem = false): string {
  const u1 = (k: number): string => fem && k === 1 ? 'одна' : fem && k === 2 ? 'две' : U[k] ?? String(k);
  if(n >= 100 || n < 0 || n !== Math.floor(n)) return String(n);
  if(n < 20) return u1(n);
  return T[Math.floor(n/10)] + (n % 10 ? ' ' + u1(n % 10) : '');
}

export const PHR: Readonly<Record<string, string>> = {leader:'Лидер:', ldbest:'Лучший круг лидера:', ldlast:'Последний круг лидера:', runbest:'Лучший круг заезда:', mybest:'Твой лучший круг!', report1:'Я запишу в свой отчёт твои результаты.', report2:'Их никто не увидит.', pos:'Позиция', best:'Лучший!', youlead:'Ты лидер!', lost:'Нет связи с таймингом.',
  back:'Связь с таймингом есть.', watch:'Слежу за картом', seen:'Вижу карт', gap:'Отставание', lap1:'круг', lap2:'круга', lap5:'кругов', nolaps:'Кругов пока нет.', setnum:'Укажи номер карта.'};
export const HI: Readonly<Record<string, string>> = {hi_svetlana:'Привет! Я Света, и сегодня я твой мэнеджер.', hi_dmitry:'Здравствуй! Я Дима, и сегодня я твой мэнэджер.', hi_radio:'Здарова! Меня вынудили помочь тебе на трассе.',
  hi_glados1:'Голосовой модуль активирован. Начинаем испытание. Постарайся не разочаровать меня сразу.', hi_glados2:'Привет. Я буду считать твои круги. Все. Даже медленные. Особенно медленные.',
  hi_glados3:'Хронометраж готов. Испытуемый — условно готов.', hi_glados4:'Ты выбрал меня. Разумное решение. Первое за сегодня.'};
export const GL: Readonly<Record<string, string>> = {gl_helmet:'Шлем надет? Хорошо. Наличие мозга внутри шлема проверить не могу.', gl_bones:'Добро пожаловать, мешок с костями. Постарайся вернуться с трассы в том же количестве частей, в каком выехал.',
  gl_count:'Я буду считать твои круги. Все. Даже медленные. Особенно медленные.', gl_turn:'Постарайся, чтобы первый поворот не стал последним.',
  gl_trial:'Начинается испытание на скорость, реакцию и умение проходить повороты. Два пункта из трёх у тебя есть. Не скажу, каких.'};   // фразы GLaDOS (make_glados2_clips.py → RIDE)

// Буквы в номере карта («12А»): ключ фрагмента → как произносится. Латиница — своими названиями (B — «бэ», H — «аш»)
export const LETTER: Readonly<Record<string, string>> = {b_a:'а', b_b:'бэ', b_v:'вэ', b_g:'гэ', b_d:'дэ', b_e:'е', b_yo:'ё', b_zh:'жэ', b_z:'зэ', b_i:'и', b_j:'и краткое',
  b_k:'ка', b_l:'эль', b_m:'эм', b_n:'эн', b_o:'о', b_p:'пэ', b_r:'эр', b_s:'эс', b_t:'тэ', b_u:'у', b_f:'эф', b_h:'ха', b_c:'цэ', b_ch:'че', b_sh:'ша', b_sch:'ща',
  b_y:'ы', b_ee:'э', b_yu:'ю', b_ya:'я', b_ash:'аш', b_x:'икс', b_ig:'игрек', b_q:'ку', b_w:'дубль-вэ', b_dj:'жи', b_zet:'зэт'};
const CHAR_KEY: Readonly<Record<string, string>> = {А:'b_a', Б:'b_b', В:'b_v', Г:'b_g', Д:'b_d', Е:'b_e', Ё:'b_yo', Ж:'b_zh', З:'b_z', И:'b_i', Й:'b_j', К:'b_k', Л:'b_l',
  М:'b_m', Н:'b_n', О:'b_o', П:'b_p', Р:'b_r', С:'b_s', Т:'b_t', У:'b_u', Ф:'b_f', Х:'b_h', Ц:'b_c', Ч:'b_ch', Ш:'b_sh', Щ:'b_sch', Ы:'b_y', Э:'b_ee', Ю:'b_yu', Я:'b_ya',
  A:'b_a', B:'b_b', C:'b_c', D:'b_d', E:'b_e', F:'b_f', G:'b_g', H:'b_ash', I:'b_i', J:'b_dj', K:'b_k', L:'b_l', M:'b_m', N:'b_n', O:'b_o', P:'b_p', Q:'b_q', R:'b_r',
  S:'b_s', T:'b_t', U:'b_u', V:'b_v', W:'b_w', X:'b_x', Y:'b_ig', Z:'b_zet'};

// Номер карта для сравнения: без пробелов, заглавными, латиница-двойник → кириллица (12A и 12А — один карт)
const TWIN: Readonly<Record<string, string>> = {A:'А', B:'В', C:'С', E:'Е', H:'Н', K:'К', M:'М', O:'О', P:'Р', T:'Т', X:'Х', Y:'У'};
export const normKart = (s: string): string => s.replace(/\s+/g, '').toUpperCase().replace(/[ABCEHKMOPTXY]/g, ch => TWIN[ch] ?? ch).replace(/Ё/g, 'Е');
export const sameKart = (a: string, b: string): boolean => !!b && normKart(a) === normKart(b);
// «12А» → n12 b_a; числа до 99 целиком, длиннее — по цифрам
export function kartKeys(s: string): string[] {
  return (s.toUpperCase().match(/\d+|\D/g) ?? []).flatMap(t => /\d/.test(t) ? (t.length <= 2 ? ['n' + +t] : [...t].map(d => 'n' + d)) : CHAR_KEY[t] ? [CHAR_KEY[t]] : []);
}

export const CLIP_KEYS: readonly string[] = [...Array(100).keys()].map(i => 'n' + i).concat([...Array(10).keys()].map(i => 'z' + i), ['f1','f2'], Object.keys(PHR));

export function keyText(k: string): string {
  const t = PHR[k] ?? HI[k] ?? GL[k] ?? LETTER[k];
  if(t) return t;
  if(k === 'f1') return 'одна'; if(k === 'f2') return 'две';
  return k[0] === 'z' ? 'ноль ' + U[+k.slice(1)] : words(+k.slice(1));
}
export const numKey = (n: number): string | null => n >= 0 && n < 100 && n === Math.floor(n) ? 'n' + n : null;
const pairKey = (n: number): string => n < 10 ? 'z' + n : 'n' + n;

export function lapKeys(ms: number): string[] {   // 64326 → «одна, ноль четыре, тридцать два» (тысячные отбрасываются, как на табло)
  const cs = Math.floor(ms/10), m = Math.floor(cs/6000), s = Math.floor(cs % 6000 / 100), h = cs % 100;
  return (m ? [m === 1 ? 'f1' : m === 2 ? 'f2' : numKey(m) || 'n0', ',', pairKey(s)] : ['n' + s]).concat([',', pairKey(h)]);
}
// Поле 14 (DIFF) как на табло Kart Chrono: >0 — отставание в мс, от -9999 до -1 — отставание в кругах
export function gapKeys(g: number): string[] {
  if(g > 0) return ['gap', ',', ...lapKeys(g), '.'];
  if(g < 0 && g > -10000){
    const n = -g, m = n % 100, k = m % 10, nk = numKey(n);
    const w = m >= 11 && m <= 14 ? 'lap5' : k === 1 ? 'lap1' : k >= 2 && k <= 4 ? 'lap2' : 'lap5';
    return nk ? ['gap', ',', nk, w, '.'] : [];
  }
  return [];
}
export function fmt(ms: number | null | undefined): string {
  if(!(ms != null && ms > 0)) return '—';
  const cs = Math.floor(ms/10), m = Math.floor(cs/6000), s = Math.floor(cs % 6000 / 100), h = cs % 100;
  return (m ? m + ':' + String(s).padStart(2,'0') : s) + '.' + String(h).padStart(2,'0');
}
export const fmtGap = (g: number | null | undefined): string => g == null ? '—' : g > 0 ? '+' + fmt(g) : g < 0 && g > -10000 ? '+' + (-g) + ' кр.' : '—';
export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.round(sec)), h = Math.floor(s/3600), m = Math.floor(s%3600/60), x = String(s%60).padStart(2,'0');
  return h ? h + ':' + String(m).padStart(2,'0') + ':' + x : m + ':' + x;
}
// Текст фразы для лога симулятора и системного голоса
export function seqText(seq: Seq): string {
  return seq.map(k => typeof k === 'number' ? ' … ' : k === ',' ? ',' : k === '.' ? '. ' : ' ' + keyText(k)).join('')
    .replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1').replace(/([,.!?:])[,.]+/g, '$1').trim();
}
// Строки для системного TTS: пауза-число и '.' рвут фразу
export function seqLines(seq: Seq): string[] {
  const lines: string[] = []; let txt = '';
  for(const x of seq){
    const k = typeof x === 'number' ? '.' : x;
    if(k !== '.'){ txt += k === ',' ? ', ' : (txt && !txt.endsWith(' ') ? ' ' : '') + keyText(k); continue; }
    if(txt.trim()) lines.push(txt.trim()); txt = '';
  }
  if(txt.trim()) lines.push(txt.trim());
  return lines;
}
export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[ch] ?? ch);
// Случайный элемент, но не тот же, что в прошлый раз
export function pick<T>(list: readonly T[], not?: T | null, rnd: () => number = Math.random): T | undefined {
  const p = list.length > 1 ? list.filter(k => k !== not) : list;
  return p[Math.floor(rnd() * p.length)];
}

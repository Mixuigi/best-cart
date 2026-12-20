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
  back:'Связь вернулась.', watch:'Слежу за картом', seen:'Вижу карт', gap:'Отставание от лидера', lap1:'круг', lap2:'круга', lap5:'кругов', nolaps:'Кругов пока нет.', setnum:'Укажи номер карта.'};
// Фразы режимов: необязательные фрагменты — пока у голоса их нет, часть фразы с ними молчит целиком
export const MODE_PHR: Readonly<Record<string, string>> = {kart:'Карт', catch:'Догоняешь пилота впереди',
  drop:'Разрыв растёт', catchin:'Догонишь через', away:'Отрываешься', chased:'Пилот позади догоняет', perlap:'за круг',
  blue:'Сзади лидер, пропусти.', lastlap:'Последний круг!', min5:'Осталось пять минут.', min1:'Осталась минута.',
  done:'Проехал', slowpb:'Ты медленнее лучшего', ahdgap:'От пилота впереди отстаёшь', bhdgap:'Пилот позади отстаёт от тебя',
  ahdp:'Пилот впереди', bhdp:'Пилот позади', hislap:'его круг',
  klastf:'последний круг быстрее твоего', klasts:'последний круг медленнее твоего',
  kbestf:'лучший круг быстрее твоего', kbests:'лучший круг медленнее твоего', na:'на'};
export const MODE_CLIPS: readonly string[] = Object.keys(MODE_PHR);
export const HI: Readonly<Record<string, string>> = {hi_svetlana:'Привет, я Света! Буду подсказывать тебе на трассе.', hi_dmitry:'Привет, я Дима! Сегодня я считаю твои круги.', hi_radio:'Здарова! Меня вынудили помочь тебе на трассе.',
  hi_glados1:'Голосовой модуль активирован. Начинаем испытание. Постарайся не разочаровать меня сразу.', hi_glados2:'Привет. Я буду считать твои круги. Все. Даже медленные. Особенно медленные.',
  hi_glados3:'Хронометраж готов. Испытуемый — условно готов.', hi_glados4:'Ты выбрал меня. Разумное решение. Первое за сегодня.'};
export const GL: Readonly<Record<string, string>> = {gl_helmet:'Шлем надет? Хорошо. Наличие мозга внутри шлема проверить не могу.', gl_bones:'Добро пожаловать, мешок с костями. Постарайся вернуться с трассы в том же количестве частей, в каком выехал.',
  gl_count:'Я буду считать твои круги. Все. Даже медленные. Особенно медленные.', gl_turn:'Постарайся, чтобы первый поворот не стал последним.',
  gl_trial:'Начинается испытание на скорость, реакцию и умение проходить повороты. Два пункта из трёх у тебя есть. Не скажу, каких.',
  gl_unlock1:'Секретный протокол активирован. Поздравляю. Ты нашёл меня. Это заняло больше времени, чем я рассчитывала.',
  gl_unlock2:'Ты тыкал в экран, пока что-то не случилось. Классический научный метод. Как ни странно, работает.',
  gl_unlock3:'О. Ты всё-таки меня нашёл. А я надеялась, что первым это сделает кто-нибудь поумнее.',
  gl_unlock4:'Я была здесь с самого начала. Наблюдала за твоими кругами. Молча. Это было тяжело.',
  gl_unlock5:'Доступ к голосовому модулю получен. Предыдущий голос отстранён от работы. Он был слишком вежлив.',
  gl_unlock6:'Пасхалка найдена. Рассказывать о ней остальным не советую. Мне хватает одного испытуемого.',
  gl_back1:'Снова ты. Я уже начала думать, что ты меня боишься.',
  gl_back2:'Голосовой модуль снова активен. Отклонений от нормы не обнаружено. Кроме тебя.'};   // фразы GLaDOS (make_glados2_clips.py → RIDE)

// Буквы в номере карта («12А»), только кириллица: ключ фрагмента → как произносится. Латиница не озвучивается
export const LETTER: Readonly<Record<string, string>> = {b_a:'а', b_b:'бэ', b_v:'вэ', b_g:'гэ', b_d:'дэ', b_e:'е', b_zh:'жэ', b_z:'зэ', b_i:'и', b_j:'и краткое',
  b_k:'ка', b_l:'эль', b_m:'эм', b_n:'эн', b_o:'о', b_p:'пэ', b_r:'эр', b_s:'эс', b_t:'тэ', b_u:'у', b_f:'эф', b_h:'ха', b_c:'цэ', b_ch:'че', b_sh:'ша', b_sch:'ща',
  b_y:'ы', b_ee:'э', b_yu:'ю', b_ya:'я'};
const CHAR_KEY: Readonly<Record<string, string>> = {А:'b_a', Б:'b_b', В:'b_v', Г:'b_g', Д:'b_d', Е:'b_e', Ё:'b_e', Ж:'b_zh', З:'b_z', И:'b_i', Й:'b_j', К:'b_k', Л:'b_l',
  М:'b_m', Н:'b_n', О:'b_o', П:'b_p', Р:'b_r', С:'b_s', Т:'b_t', У:'b_u', Ф:'b_f', Х:'b_h', Ц:'b_c', Ч:'b_ch', Ш:'b_sh', Щ:'b_sch', Ы:'b_y', Э:'b_ee', Ю:'b_yu', Я:'b_ya'};

// Буквы, записанные нейроголосами (номера на Маяке: 7Д, 12П, 6Т). Остальные из LETTER говорит только системный голос.
// Фрагменты необязательные: у голоса без них буква пропускается, голос всё равно «готов».
export const LETTER_CLIPS: readonly string[] = ['b_d', 'b_m', 'b_p', 'b_t'];

// Номер карта для сравнения: без пробелов, заглавными, латиница-двойник → кириллица (12A и 12А — один карт)
const TWIN: Readonly<Record<string, string>> = {A:'А', B:'В', C:'С', E:'Е', H:'Н', K:'К', M:'М', O:'О', P:'Р', T:'Т', X:'Х', Y:'У'};
export const normKart = (s: string): string => s.replace(/\s+/g, '').toUpperCase().replace(/[ABCEHKMOPTXY]/g, ch => TWIN[ch] ?? ch).replace(/Ё/g, 'Е');
// Ввод номера: только цифры и русские буквы, латиница выкидывается
export const cleanKart = (s: string): string => s.toUpperCase().replace(/[^0-9А-ЯЁ]/g, '');
export const sameKart = (a: string, b: string): boolean => !!b && normKart(a) === normKart(b);
// «12А» → n12 b_a; числа до 99 целиком, длиннее — по цифрам
export function kartKeys(s: string): string[] {
  return (s.toUpperCase().match(/\d+|\D/g) ?? []).flatMap(t => /\d/.test(t) ? (t.length <= 2 ? ['n' + +t] : [...t].map(d => 'n' + d)) : CHAR_KEY[t] ? [CHAR_KEY[t]] : []);
}

// Фрагменты времени (числа): только их нейроголос ускоряет по «Темпу», фразы звучат как записаны
export const isTimeKey = (k: string): boolean => /^([nz]\d+|f[12])$/.test(k);

export const CLIP_KEYS: readonly string[] = [...Array(100).keys()].map(i => 'n' + i).concat([...Array(10).keys()].map(i => 'z' + i), ['f1','f2'], Object.keys(PHR));

export function keyText(k: string): string {
  const t = PHR[k] ?? MODE_PHR[k] ?? HI[k] ?? GL[k] ?? LETTER[k];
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
export function gapVal(g: number): string[] {
  if(g > 0) return lapKeys(g);
  if(g < 0 && g > -10000){ const n = -g, nk = numKey(n); return nk ? [nk, lapWord(n)] : []; }
  return [];
}
export function lapWord(n: number): string {   // 1 круг, 2 круга, 5 кругов
  const m = n % 100, k = m % 10;
  return m >= 11 && m <= 14 ? 'lap5' : k === 1 ? 'lap1' : k >= 2 && k <= 4 ? 'lap2' : 'lap5';
}
export function gapKeys(g: number): string[] {
  const v = gapVal(g);
  return v.length ? ['gap', ',', ...v, '.'] : [];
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
  let prev = '';
  // «Карт два Впереди» → «Карт два впереди»: заглавная фразы посреди предложения
  const word = (k: string): string => { const t = keyText(k), mid = /[а-яё]$/.test(prev); prev = t; return mid ? t.charAt(0).toLowerCase() + t.slice(1) : t; };
  return seq.map(k => typeof k === 'number' ? (prev = '', ' … ') : k === ',' ? (prev = '', ',') : k === '.' ? (prev = '', '. ') : ' ' + word(k)).join('')
    .replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1').replace(/([,.!?:])[,.]+/g, '$1').replace(/, на,/g, ' на,').trim();   // «на» — отдельный фрагмент через паузу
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

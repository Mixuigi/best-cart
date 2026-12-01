/* Голос круга — озвучка времени круга своего карта по live-таймингу Kart Chrono.
   Протокол тот же, что в пит-радаре (../index.html): WebSocket, JSON-снимок + диффы. */
const F = {POS:1, NUM:3, NAME:4, BEST:6, LAST1:10, LAPS:13, DIFF:14, TEAM:26, RACE_TIME:100, TIME_TO_GO:101, TOTAL_LAPS:102, LAPS_TO_GO:103, RUN_NAME:104, RACE_NAME:105, FLAG:106, FINISH_TYPE:108, RUN_GUID:111};
const KC_WS = 'wss://kartchrono.com:9180';
const STAYKI = 'da5ce291c3fbb8feb31d79bdee1a00b7';
const TRACKS = [   // [trackId, название, город, поддомен] — трассы с live-таймингом Kart Chrono (kartchrono.com/tracks.php)
  ["da5ce291c3fbb8feb31d79bdee1a00b7", "Стайки (Smart Racing)", "Минск", "stayki"],
  ["4e07c10f5f80f79a300047bdfde3960c", "\"Догони\" картинг", "Симферополь", "dogoni"],
  ["6f301a527b9aec2aaf39f4102061191d", "ADM Karting", "Московская обл.", "admkarting"],
  ["375d415c34caf8a57fcc95e08bd8f195", "Adrenalin", "Кемерово", "adrenalin"],
  ["1779469276f42c09b80d6c5d43066b2f", "DIXXODROM", "Москва", "dixxodrom"],
  ["3a17f3719fe7b92b03268518852f05ec", "DIXXODROM — детские соревнования", "Москва", "dixxodrom2"],
  ["7be7fb768f5f2f7e2d99f2610fc5ed4e", "DRM-Karting", "Сириус", "sochidrm2"],
  ["a9471000f243cb6e8bd4228cca4838b0", "Elit Cart F1", "Дагестанские Огни", "elitelights"],
  ["7f00c7c92514ceef81c24ac242c4bf09", "F1-Картинг Веснянка", "Минск", "f1karting-v"],
  ["7e16647b6ebce926d6e1260393ea3ab5", "Fast Track Karting", "Санкт-Петербург", "fasttrack"],
  ["94a7286b1305c4f625df2c53fc4df57b", "Formula 07 Нальчик", "Нальчик", "formula07"],
  ["abcaf65f8570e7e7bd6310f614c8b6e2", "GS", "Московская обл.", "gsracing"],
  ["6ef84c796679a5a2830a1233b9b772e6", "ICE KARTING", "Пермь", "icekarting"],
  ["d9622731b15cceb81ba98989028851c5", "Kart Start", "Екатеринбург", "kartstart"],
  ["b384601d372613f29ef22b42d13bc9cf", "Kart Start электро-картинг", "Екатеринбург", "kartstartelectro"],
  ["62fe9b5f270da625f59729db895d9263", "KartFreedom", "Одесса", "kartfreedom"],
  ["1f3e81fc98c56b12aaeed4a1a4eb91cb", "Kartingu Halle Jekabpils", "Екабпилс, Латвия", "jekabpils"],
  ["28a3a950cd718f9d2a6b5003ad9b7bcd", "Lemar", "Ростов-на-Дону", "lemar"],
  ["4ed1c89a452cbf6c0518951ebfdfef41", "LIBERTY karting", "", "liberty"],
  ["6eceed6a3ee5a29d361baa5c5f9ca42b", "Lisilemans", "Тбилиси", "lisilemans"],
  ["c9c74b65e51b52c0cc430089355422b2", "Live Drive СитиМолл", "Тюмень", "livedrive"],
  ["c142ead2cd265256fffb972989c26475", "Monza Karting", "Беларусь", "monza-karting"],
  ["e248f162dc6575005b6c9f61a2c00da0", "MY76CAMP", "Санкт-Петербург", "my76camp"],
  ["8fd418967a2cb7065ef43d34b55b53c8", "NiTRO KARTiNG", "Екатеринбург", "nitro"],
  ["9e12850fc39f085d938c69d42e6baa13", "NiTRO KARTiNG Мега", "Екатеринбург", "nitro-mega"],
  ["271262534a9c0f37074bc89148e12936", "Plastunkaring", "Сочи", "plastunka"],
  ["bae2c5f16e0766802ac17fc7bb4c3787", "Practika", "", "practika"],
  ["5c359167db567c9c50c249b27d675ffa", "PrimRing Sport", "Артём", "primringsport"],
  ["ae906a612b0c9465af727e21438bb823", "RUMOS RACING", "Тверь", "rumos"],
  ["4083a09821c255307571491e30f721a7", "S1Kart", "Беларусь", "s1kart"],
  ["c9d7627151e7be308267df89d01fe22a", "SILA", "Красноярск", "sila"],
  ["627e0d3ccfefd3d0ae84d4339f7df58a", "Turba Karting Hall", "Екатеринбург", "turbakarting"],
  ["1be7c705756460233793ff919946bf5d", "Turba karting hall (крытая)", "Екатеринбург", "turbakarting2"],
  ["6b136b007aa67c7ec3bcde5de0378118", "X-Ti Лидер", "Московская обл.", "x-ti-leader"],
  ["6e8bd69cb15cf53c97c641c15ffd9ade", "X-Ti Пилот", "Москва", "x-tipilot"],
  ["ebf3c31d6331ba03b56d7866d586145d", "АСК «Трасса 74»", "Челябинск", "track74"],
  ["fa1e0564f0d13cbc6313cc57169be184", "Берёза-Карт", "Берёзовский", "bereza-kart"],
  ["24402f3e08728650f186bfd6a2447ade", "Большой Приз", "Санкт-Петербург", "grandprix"],
  ["2109229b622d90608882c752782d56b2", "Гедуко картинг", "Кишпек", "geduko"],
  ["51bb9efe0410ddcc919304062f9972ea", "Картинг на автодроме", "Сириус", "sochidrm"],
  ["496ad8828a87ecea4e5d828a1378abe5", "Картинг Родео Драйв", "Санкт-Петербург", "rodeodrive"],
  ["8a8b645dac95f1830a2d213178e2178a", "Картинг Центр Благовещенск", "Благовещенск", "kartingbv"],
  ["f281f3a7af85bfe6140e0f0becab5d14", "Картинг-Холл", "Орёл", "kartinghall"],
  ["9414a4f2e041f45ec21a5c4a85a7db68", "Картинг-центр LEVEL", "Липецк", "level"],
  ["6491ed9016a498ac61bd7b6f07069830", "Картинг-центр SEVEN", "Саратов", "seven"],
  ["0a7e400059d7cea2bc8504c3788753c0", "Маяк", "Московская обл.", "mayak"],
  ["e4bf5f3bb52174813791eb324bead9cc", "Маяк 2.0", "Московская обл.", "mayak2"],
  ["507ddcde9077ba740cf9f5c8401d6666", "ОКарт", "Московская обл.", "okart"],
  ["971bcbe6ea25d2b081bfbd870192c86f", "Приморское кольцо", "Артем", "primring"],
  ["f393ad5d3e4eb9d04638863920b14bb4", "Сафари Картинг", "Архангельск", "safari"],
  ["51a0ce74c8690969d43925106c97d0da", "СТК", "Ярославль", "stkmotor"],
  ["7f04c9ce6d10390aa1033811698ec7fa", "Трасса 66, ТРЦ Радуга Парк", "Екатеринбург", "trassa66"],
  ["a4f2a04e6727bb1d2779ba7f3b33adef", "Форсаж - Ярославль", "Ярославль", "forsage-y"],
  ["c032bcc2e03cc2a2495e05c987b7485c", "Форсаж24", "Красноярск", "forsage24"],
  ["901dcc4c39a59a1654a51e400afbe880", "Шикана Картинг", "Москва", "shikana"],
];
const trackName = id => (TRACKS.find(t => t[0] === id) || [, ''])[1];

/* Терпимый поиск трассы: регистр, ё/е, кавычки, латиница↔кириллица («stayki» = «стайки»),
   не та раскладка («cnfqrb» = «стайки»), опечатки (до 1–2 букв), сокращения городов. */
const LAYOUT = {q:'й',w:'ц',e:'у',r:'к',t:'е',y:'н',u:'г',i:'ш',o:'щ',p:'з','[':'х',']':'ъ',a:'ф',s:'ы',d:'в',f:'а',g:'п',h:'р',j:'о',k:'л',l:'д',';':'ж',"'":'э',z:'я',x:'ч',c:'с',v:'м',b:'и',n:'т',m:'ь',',':'б','.':'ю','`':'ё'};
const LAYOUT_BACK = Object.fromEntries(Object.entries(LAYOUT).map(([a, b]) => [b, a]));
const TR = {а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
const ALIAS = {'санкт-петербург':'питер спб петербург','москва':'мск','московская обл.':'подмосковье мо мск москва','екатеринбург':'екб','минск':'беларусь','беларусь':'минск','сириус':'сочи'};
function skey(s){                           // всё в латиницу, без мусора, с упрощением похожих звуков
  s = String(s).toLowerCase().replace(/ё/g, 'е');
  s = [...s].map(ch => TR[ch] ?? ch).join('');
  return s.replace(/[^a-z0-9]+/g, ' ').replace(/kh/g, 'h').replace(/ph/g, 'f').replace(/w/g, 'v').replace(/x/g, 'ks')
    .replace(/ck/g, 'k').replace(/(.)\1+/g, '$1').trim();
}
function lev(a, b){                         // расстояние Дамерау–Левенштейна
  const d = Array.from({length: a.length + 1}, (_, i) => [i]);
  for(let j = 1; j <= b.length; j++) d[0][j] = j;
  for(let i = 1; i <= a.length; i++) for(let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1),
      i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1] ? d[i-2][j-2] + 1 : Infinity);
  return d[a.length][b.length];
}
// как латинские названия произносят по-русски — чтобы находилось и так
const TRACK_ALIAS = {icekarting:'айс', 'x-tipilot':'икс ти xti', 'x-ti-leader':'икс ти xti', 'f1karting-v':'ф1 формула', livedrive:'лайв драйв',
  fasttrack:'фаст трек', kartstart:'карт старт', kartstartelectro:'карт старт', kartfreedom:'карт фридом', lemar:'лемар', rumos:'румос',
  s1kart:'с1 эс1', seven:'севен', sila:'сила', turbakarting:'турба', turbakarting2:'турба', adrenalin:'адреналин', admkarting:'адм',
  elitelights:'элит', dixxodrom:'диксодром', dixxodrom2:'диксодром', lisilemans:'лисилеманс', my76camp:'май кэмп', gsracing:'джи эс гс',
  practika:'практика', plastunka:'пластунка', primring:'примринг', primringsport:'примринг', sochidrm:'дрм', sochidrm2:'дрм', 'monza-karting':'монза',
  liberty:'либерти', jekabpils:'екабпилс', nitro:'нитро', 'nitro-mega':'нитро', stayki:'смарт рейсинг'};
const TRACK_KEYS = TRACKS.map(([id, n, c, sub]) => ({name: skey(n), all: skey([n, c, sub, ALIAS[c.toLowerCase()] || '', TRACK_ALIAS[sub] || ''].join(' '))}));
function tokenScore(t, words){              // 0..1: насколько слово запроса похоже на какое-то слово трассы
  let best = 0;
  for(const w of words){
    if(w.startsWith(t)) return 1;
    if(w.includes(t) && t.length >= 3){ best = Math.max(best, .85); continue; }
    const allow = t.length <= 3 ? 0 : t.length <= 5 ? 1 : 2;
    const d = Math.min(lev(t, w.slice(0, t.length)), lev(t, w.slice(0, t.length + 1)), lev(t, w));
    if(d <= allow) best = Math.max(best, .8 - d * .15);
  }
  return best;
}
function searchTracks(query){
  const low = query.toLowerCase();
  // запрос как есть — с опечатками; в другой раскладке — только точное вхождение, иначе мусорный ввод находит всё подряд
  const main = skey(query), swapped = [[...low].map(ch => LAYOUT[ch] ?? ch).join(''), [...low].map(ch => LAYOUT_BACK[ch] ?? ch).join('')].map(skey).filter(v => v && v !== main);
  const variants = [[main, true], ...swapped.map(v => [v, false])].filter(([v]) => v);
  const res = [];
  TRACKS.forEach((t, i) => {
    const k = TRACK_KEYS[i], words = k.all.split(' ');
    let score = 0;
    for(const [v, fuzzy] of variants){
      let sc;
      if(v.length < 3) sc = k.name.startsWith(v) ? 4 : words.some(w => w.startsWith(v)) ? 2.5 : 0;   // 1–2 буквы — только начало слова
      else if(k.name.includes(v)) sc = 3 + (k.name.startsWith(v) ? 1 : 0);
      else if(k.all.includes(v)) sc = 2.5;
      else if(!fuzzy) sc = 0;
      else { const ts = v.split(' ').map(x => tokenScore(x, words)); sc = ts.every(x => x > 0) ? ts.reduce((a, b) => a + b, 0) / ts.length * 2 : 0; }
      score = Math.max(score, sc);
    }
    if(score > 0) res.push([score, i]);
  });
  return res.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, i]) => TRACKS[i]);
}
const KEY = 'lapvoice.v1';
const DEF = {num:'', track:STAYKI, rep:2, leaderMode:'p1best', leaderWhen:'new', sayPos:true, sayGap:false, sayTaunt:true, sayPb:true, sayConn:true, voice:'nn:svetlana', rate:1, keep:2, board:false, boost:1, simPlan:'13*4 5 13*6 r 9*2 x*2 13*5', simEvery:'1'};
const $ = s => document.querySelector(s);

let cfg = {...DEF};
try{ cfg = {...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; }catch(e){}
if(!cfg.voice) cfg.voice = DEF.voice;
delete cfg.fx;                              // была отдельная настройка «Эффект»
function saveCfg(){ try{ localStorage.setItem(KEY, JSON.stringify(cfg)); }catch(e){} }

let running = false, laps = [], last = null;

/* ---------- Числа словами (чтобы TTS читал одинаково на любом движке) ---------- */
const U = ['ноль','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять','одиннадцать','двенадцать','тринадцать','четырнадцать','пятнадцать','шестнадцать','семнадцать','восемнадцать','девятнадцать'];
const T = ['','','двадцать','тридцать','сорок','пятьдесят','шестьдесят','семьдесят','восемьдесят','девяносто'];
function words(n, fem){
  const u1 = k => fem && k === 1 ? 'одна' : fem && k === 2 ? 'две' : U[k];
  if(n >= 100 || n < 0 || n !== Math.floor(n)) return String(n);
  if(n < 20) return u1(n);
  return T[Math.floor(n/10)] + (n % 10 ? ' ' + u1(n % 10) : '');
}
/* Фраза = список ключей фрагментов: n0..n99 числа, z0..z9 «ноль N», f1/f2 «одна/две», слова из PHR;
   ',' — короткая пауза, '.' — конец фразы. Нейроголос склеивает mp3 из snd/<голос>/<ключ>.mp3
   (генерирует make_clips.py), системный голос читает тот же текст. */
const PHR = {leader:'Лидер:', ldbest:'Лучший круг лидера:', ldlast:'Последний круг лидера:', runbest:'Лучший круг заезда:', mybest:'Твой лучший круг!', report1:'Я запишу в свой отчёт твои результаты.', report2:'Их никто не увидит.', pos:'Позиция', best:'Лучший!', youlead:'Ты лидер!', lost:'Нет связи с таймингом.',
  back:'Связь с таймингом есть.', watch:'Слежу за картом', seen:'Вижу карт', gap:'Отставание', lap1:'круг', lap2:'круга', lap5:'кругов', nolaps:'Кругов пока нет.', setnum:'Укажи номер карта.'};
const CLIP_KEYS = [...Array(100).keys()].map(i => 'n' + i).concat([...Array(10).keys()].map(i => 'z' + i), ['f1','f2'], Object.keys(PHR));
function keyText(k){
  if(PHR[k]) return PHR[k];
  if(HI[k]) return HI[k];
  if(GL[k]) return GL[k];
  if(k === 'f1') return 'одна'; if(k === 'f2') return 'две';
  return k[0] === 'z' ? 'ноль ' + U[+k.slice(1)] : words(+k.slice(1));
}
const numKey = n => n >= 0 && n < 100 && n === Math.floor(n) ? 'n' + n : null;
const pairKey = n => n < 10 ? 'z' + n : 'n' + n;
function lapKeys(ms){                        // 64326 → «одна, ноль четыре, тридцать два» (тысячные отбрасываются, как на табло)
  const cs = Math.floor(ms/10), m = Math.floor(cs/6000), s = Math.floor(cs % 6000 / 100), h = cs % 100;
  return (m ? [m === 1 ? 'f1' : m === 2 ? 'f2' : numKey(m) || 'n0', ',', pairKey(s)] : ['n' + s]).concat([',', pairKey(h)]);
}
// Поле 14 (DIFF) как на табло Kart Chrono: >0 — отставание в мс, от -9999 до -1 — отставание в кругах
function gapKeys(g){
  if(g > 0) return ['gap', ',', ...lapKeys(g), '.'];
  if(g < 0 && g > -10000){ const n = -g, m = n % 100, k = m % 10;
    const w = m >= 11 && m <= 14 ? 'lap5' : k === 1 ? 'lap1' : k >= 2 && k <= 4 ? 'lap2' : 'lap5';
    return numKey(n) ? ['gap', ',', numKey(n), w, '.'] : []; }
  return [];
}
const fmtGap = g => g > 0 ? '+' + fmt(g) : g < 0 && g > -10000 ? '+' + (-g) + ' кр.' : '—';
function fmt(ms){
  if(!(ms > 0)) return '—';
  const cs = Math.floor(ms/10), m = Math.floor(cs/6000), s = Math.floor(cs % 6000 / 100), h = cs % 100;
  return (m ? m + ':' + String(s).padStart(2,'0') : s) + '.' + String(h).padStart(2,'0');
}

/* ---------- Голос ---------- */
// Голоса: clips — папка фрагментов в snd/ (генерирует make_clips.py), fx — обработка при воспроизведении,
// hi — приветствия при выборе голоса, start — фраза после «Слежу за картом» при СТАРТ (только с «Приколдесами»);
// фрагменты hi/start лежат только в папке своего голоса, из нескольких выпадает случайный, тот же два раза подряд — нет
const VOICES = {
  svetlana: {name:'Светик', clips:'svetlana', hi:['hi_svetlana']},
  dmitry:   {name:'Димка', clips:'dmitry', hi:['hi_dmitry']},
  radio:    {name:'Гоночный инженер', clips:'dmitry', fx:'radio', hi:['hi_radio']},
  glados:   {name:'GLaDOS', clips:'glados2', taunts:true, hi:['hi_glados1', 'hi_glados2', 'hi_glados3', 'hi_glados4'],
            start:['gl_helmet', 'gl_bones', 'gl_count', 'gl_turn', 'gl_trial']},   // модель TeraTTS/glados2-g2p-vits (RUTTS), make_glados2_clips.py
};
const HI = {hi_svetlana:'Привет! Я Света, и сегодня я твой мэнеджер.', hi_dmitry:'Здравствуй! Я Дима, и сегодня я твой мэнэджер.', hi_radio:'Здарова! Меня вынудили помочь тебе на трассе.',
  hi_glados1:'Голосовой модуль активирован. Начинаем испытание. Постарайся не разочаровать меня сразу.', hi_glados2:'Привет. Я буду считать твои круги. Все. Даже медленные. Особенно медленные.',
  hi_glados3:'Хронометраж готов. Испытуемый — условно готов.', hi_glados4:'Ты выбрал меня. Разумное решение. Первое за сегодня.'};
const GL = {gl_helmet:'Шлем надет? Хорошо. Наличие мозга внутри шлема проверить не могу.', gl_bones:'Добро пожаловать, мешок с костями. Постарайся вернуться с трассы в том же количестве частей, в каком выехал.',
  gl_count:'Я буду считать твои круги. Все. Даже медленные. Особенно медленные.', gl_turn:'Постарайся, чтобы первый поворот не стал последним.',
  gl_trial:'Начинается испытание на скорость, реакцию и умение проходить повороты. Два пункта из трёх у тебя есть. Не скажу, каких.'};   // фразы GLaDOS (make_glados2_clips.py → RIDE)
const pick = (list, not) => { const p = list.length > 1 ? list.filter(k => k !== not) : list; return p[Math.floor(Math.random() * p.length)]; };
const curVoice = () => cfg.voice.startsWith('nn:') ? VOICES[cfg.voice.slice(3)] : null;
if(cfg.voice === 'nn:gladosSv') cfg.voice = 'nn:glados';          // старая GLaDOS (обработка Светланы) удалена
if(!VOICES[cfg.voice.replace(/^nn:/, '')]) cfg.voice = DEF.voice;   // и системные голоса из списка убраны — они только запасной вариант

const Clips = {                              // нейроголос: заранее скачанные фрагменты, склейка через WebAudio
  ctx:null, buf:{}, name:null, ready:false, loading:false, errs:[], until:0, live:new Set(),
  audio(){ return this.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); },
  track(s){ this.live.add(s); s.onended = () => this.live.delete(s); return s; },   // всё запланированное — чтобы cancel мог заглушить
  // Качаем по 6 фрагментов, каждый до 3 попыток; не докачалось — пробуем снова через 15 с.
  // Раньше один сбой на мобильном интернете навсегда переключал на системный голос.
  async load(name){
    if(this.name === name && (this.ready || this.loading)) return;
    if(this.name !== name) this.buf = {};
    this.name = name; this.ready = false; this.loading = true; this.errs = [];
    const hi = Object.values(VOICES).filter(v => v.clips === name).flatMap(v => [...(v.hi || []), ...(v.start || [])]);   // свои фразы голоса первыми — приветствие ждут сразу после выбора
    const ctx = this.audio(), buf = this.buf, todo = [...new Set([...hi, ...CLIP_KEYS])].filter(k => !buf[k]);
    let next = 0;
    const worker = async () => {
      while(next < todo.length && this.name === name){
        const k = todo[next++];
        for(let a = 0; a < 3 && !buf[k]; a++){
          try{
            const r = await fetch(`snd/${name}/${k}.mp3`);
            if(!r.ok) throw new Error('HTTP ' + r.status);
            buf[k] = trimSilence(await ctx.decodeAudioData(await r.arrayBuffer()));
            Greet.check();
          }catch(e){
            if(a === 2) this.errs.push(k + ': ' + (e && e.message || e));
            else await new Promise(res => setTimeout(res, 600 * (a + 1)));
          }
        }
        ui();
      }
    };
    await Promise.all(Array.from({length: 6}, worker));
    if(this.name !== name) return;
    this.loading = false; this.ready = CLIP_KEYS.every(k => buf[k]);
    if(!this.ready) setTimeout(() => { if(this.name === name && !this.ready) this.load(name); }, 15000);
    ui();
  },
  progress(){ return CLIP_KEYS.filter(k => this.buf[k]).length; },
  play(seq){
    const c = this.audio(); if(c.state !== 'running') c.resume();
    const gap = 0.1 / +cfg.rate, stop = 0.45 / +cfg.rate;
    const fx = (curVoice() || {}).fx || '', start = Math.max(c.currentTime + (fx === 'radio' ? .2 : .05), this.until);
    let t = start;
    this.out();
    for(const k of seq){
      if(typeof k === 'number'){ t += k; continue; }      // явная пауза в секундах
      if(k === ','){ t += gap; continue; }
      if(k === '.'){ t += stop; continue; }
      const s = this.track(c.createBufferSource()); s.buffer = this.buf[k];   // скорость не трогаем — playbackRate меняет и высоту голоса
      s.connect(this.out()); s.start(t); t += this.buf[k].duration;
    }
    if(this.fxFor === 'radio'){ radioClick(c, start - .12, 1); radioClick(c, t + .05, 0); t += .3; }
    this.until = t;
  },
  // Глушим каждый запланированный фрагмент. Раньше здесь был ctx.suspend(): фрагменты оставались в очереди
  // и доигрывали поверх следующей фразы, как только контекст снова запускался (тест голоса, новая симуляция).
  cancel(){
    for(const s of this.live) try{ s.stop(); }catch(e){}
    this.live.clear(); this.until = 0;
  },
  fxFor:null, fxIn:null, mFor:null, mIn:null,
  out(){                                     // вход цепочки эффектов текущего голоса
    const c = this.audio(), fx = (curVoice() || {}).fx || '', m = this.master();
    if(this.fxIn && this.fxFor === fx) return this.fxIn;
    this.fxFor = fx;
    return this.fxIn = fx === 'radio' ? radioChain(c, m) : m;
  },
  // «Громкость голоса» сверх 100 %: усиление → ограничитель → мягкий срез. Нужна, когда Discord
  // переводит телефон в режим звонка и Android приглушает остальные приложения.
  master(){
    const c = this.audio(), b = Math.max(1, +cfg.boost || 1);
    if(this.mIn && this.mFor === b) return this.mIn;
    if(this.mIn && this.mIn !== c.destination) try{ this.mIn.disconnect(); }catch(e){}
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
function radioChain(c, dest){
  const input = c.createGain(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), sh = c.createWaveShaper(), pk = c.createBiquadFilter(), out = c.createGain();
  hp.type = 'highpass'; hp.frequency.value = 450; lp.type = 'lowpass'; lp.frequency.value = 3200;
  pk.type = 'peaking'; pk.frequency.value = 1700; pk.gain.value = 6; pk.Q.value = 1.2;
  const curve = new Float32Array(1025); for(let i = 0; i < curve.length; i++){ const x = i/512 - 1; curve[i] = Math.tanh(2.2*x) / Math.tanh(2.2); }
  sh.curve = curve; out.gain.value = .65;
  input.connect(hp); hp.connect(lp); lp.connect(pk); pk.connect(sh); sh.connect(out); out.connect(dest);
  return input;
}
function radioClick(c, t, open){              // писк открытия канала / шипение закрытия
  t = Math.max(t, c.currentTime);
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
function trimSilence(b){                     // у mp3 от TTS тишина по краям — без неё фрагменты звучат слитно
  const d = b.getChannelData(0), th = 0.008, sr = b.sampleRate;
  let i = 0, j = d.length - 1;
  while(i < j && Math.abs(d[i]) < th) i++;
  while(j > i && Math.abs(d[j]) < th) j--;
  i = Math.max(0, i - Math.floor(sr*0.015)); j = Math.min(d.length - 1, j + Math.floor(sr*0.03));
  const o = new AudioBuffer({length: j - i + 1, numberOfChannels: b.numberOfChannels, sampleRate: sr});
  for(let ch = 0; ch < b.numberOfChannels; ch++) o.copyToChannel(b.getChannelData(ch).subarray(i, j + 1), ch);
  return o;
}

const Voice = {
  keep: [],                                  // ссылки на фразы: Chrome на Android иначе теряет их до озвучки
  neural(){ const v = curVoice(); return !!v && Clips.ready && Clips.name === v.clips; },
  say(seq){
    if(this.neural()){ Clips.play(seq); return; }
    const lines = []; let txt = '';
    for(const k of seq){
      if(typeof k === 'number') k = '.';
      if(k !== '.'){ txt += k === ',' ? ', ' : (txt && !txt.endsWith(' ') ? ' ' : '') + keyText(k); continue; }
      if(txt.trim()) lines.push(txt.trim()); txt = '';
    }
    if(txt.trim()) lines.push(txt.trim());
    // в Android-приложении (android/) нет Web Speech — говорит системный синтезатор через мост
    if(window.GolosApp && !window.speechSynthesis){ lines.forEach(l => GolosApp.speak(l)); return; }
    if(!window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang)), v = vs.find(x => x.voiceURI === cfg.voice) || vs[0];
    for(const l of lines){
      const u = new SpeechSynthesisUtterance(l);
      u.lang = 'ru-RU'; if(v) u.voice = v; u.rate = +cfg.rate; u.volume = 1;
      u.onend = u.onerror = () => { this.keep = this.keep.filter(x => x !== u); };
      this.keep.push(u); speechSynthesis.speak(u);
    }
    speechSynthesis.resume();
  },
  cancel(){ Clips.cancel(); if('speechSynthesis' in window) speechSynthesis.cancel(); if(window.GolosApp) GolosApp.stopSpeak(); },
  fill(){
    const sel = $('#voice');
    sel.innerHTML = Object.entries(VOICES).map(([k, v]) => `<option value="nn:${k}">${v.name}</option>`).join('');
    sel.value = cfg.voice;
    if(sel.value !== cfg.voice) sel.value = 'nn:svetlana';
  }
};
function loadVoice(){ const v = curVoice(); if(v) Clips.load(v.clips); }
// Приветствие при выборе голоса — его же голосом, как только фрагмент докачался; не успел за 20 с — молчим
const Greet = {
  want:null, lastK:null,
  ask(){
    const v = curVoice(); if(!v || !v.hi) return;
    this.want = {clips:v.clips, k:this.lastK = pick(v.hi, this.lastK), until:Date.now() + 20000};
    Clips.audio().resume(); this.check();
  },
  check(){
    const w = this.want; if(!w) return;
    if(Date.now() > w.until || (curVoice() || {}).clips !== w.clips){ this.want = null; return; }
    if(Clips.name !== w.clips || !Clips.buf[w.k]) return;
    this.want = null; Voice.cancel(); Clips.play([w.k, '.']);
  }
};
// Пробная фраза («Проверить голос», ползунок громкости): пока она звучит, повторные нажатия игнорируются, а не встают в очередь
const Sample = {
  end:0, endMs:0,
  busy(){
    if(Voice.neural()) return Clips.live.size > 0 && Clips.audio().currentTime < this.end;
    if(window.speechSynthesis) return speechSynthesis.speaking;
    return Date.now() < this.endMs;          // системный голос в APK: конца фразы не узнать — ждём её примерную длину
  },
  say(seq){
    if(this.busy()) return;
    Clips.audio().resume(); Voice.say(seq);
    this.end = Clips.until; this.endMs = Date.now() + 5000;
  }
};

/* ---------- Приколдесы: фразы за серию кругов подряд на позициях ---------- */
// У каждого правила свой счёт: круг вне pos [от, до] — серия заново. Фраза звучит один раз за серию,
// на laps-м круге; once — один раз за весь заезд. На одном круге звучит одна фраза: первое подходящее
// правило в списке (узкие ставь выше), остальные ждут следующего круга. Числа в say — паузы в секундах.
// Новые слова — в PHR и в CLIPS (make_clips.py), потом запустить генераторы фрагментов.
const STREAKS = [
  {id:'report', pos:[6, Infinity], laps:5, say:[1.6, 'report1', 1.0, 'report2', '.']},   // 6-е место и дальше; ≈2 с после времени, пауза 1 с внутри
];
// Приколдесы говорит только голос с taunts (GLaDOS) и только своими фрагментами: пока они грузятся — молчим
function tauntOff(){
  return !cfg.sayTaunt ? 'выключены в настройках' : !curVoice()?.taunts ? 'только голосом GLaDOS' : !Voice.neural() ? 'голос GLaDOS ещё грузится' : '';
}
const Streak = {
  key:null, n:null, s:{},
  // key — заезд + карт; n — номер круга: пропуск (обрыв связи) или сброс счётчика рвёт все серии, позиции там неизвестны
  lap(key, n, pos){
    if(this.key !== key) this.key = key, this.s = {}, this.n = null;
    const cont = n == null || this.n == null || n === this.n + 1;
    this.n = n;
    let id = null;
    for(const r of STREAKS){
      const s = this.s[r.id] ||= {n:0, said:false, once:false};
      if(pos >= r.pos[0] && pos <= r.pos[1]) s.n = cont ? s.n + 1 : 1; else s.n = 0, s.said = false;
      if(!cont) s.said = false;
      if(!id && s.n >= r.laps && !s.said && !s.once){ id = r.id; s.said = true; s.once = !!r.once; }
    }
    return id;
  }
};

function announce(lap){
  const t = lapKeys(lap.lt), seq = [];
  for(let i = 0; i < +cfg.rep; i++) seq.push(...t, '.');
  const r = !tauntOff() && STREAKS.find(r => r.id === lap.taunt);
  if(r) seq.push(...r.say);
  if(Sim.on){ Sim.said(lap, seq); if(Sim.mute) return; }
  if(cfg.sayPb && lap.pb) seq.push('mybest', '.');
  if(cfg.sayPos && numKey(lap.pos) && lap.pos > 0) seq.push('pos', numKey(lap.pos), '.');
  if(cfg.sayGap && lap.pos !== 1) seq.push(...gapKeys(lap.gap));
  if(lap.sayLeader === false || cfg.leaderMode === 'off');
  else if(lap.me1) seq.push('youlead', '.');
  else if(lap.leader > 0) seq.push({p1best:'ldbest', p1last:'ldlast', best:'runbest'}[cfg.leaderMode] || 'leader', ',', ...lapKeys(lap.leader), '.');
  Voice.say(seq);
}

/* ---------- Фоновый звук + Media Session: страница не засыпает при выключенном экране ---------- */
const Keep = {
  a: null,
  wav(amp){                                  // 2 с белого шума на 8 кГц, 16 бит
    const sr = 8000, n = sr*2, b = new ArrayBuffer(44 + n*2), d = new DataView(b);
    const str = (o, s) => { for(let i = 0; i < s.length; i++) d.setUint8(o+i, s.charCodeAt(i)); };
    str(0,'RIFF'); d.setUint32(4, 36 + n*2, true); str(8,'WAVEfmt '); d.setUint32(16,16,true); d.setUint16(20,1,true); d.setUint16(22,1,true);
    d.setUint32(24,sr,true); d.setUint32(28,sr*2,true); d.setUint16(32,2,true); d.setUint16(34,16,true); str(36,'data'); d.setUint32(40,n*2,true);
    for(let i = 0; i < n; i++) d.setInt16(44 + i*2, Math.round((Math.random()*2 - 1) * amp), true);
    return URL.createObjectURL(new Blob([b], {type:'audio/wav'}));
  },
  start(){
    this.stop();
    if(+cfg.keep === 0) return;
    this.a = new Audio(this.wav(+cfg.keep === 2 ? 90 : 25));
    this.a.loop = true;
    this.a.play().catch(() => {});
    // другое приложение (звонок, Discord) может забрать звук и поставить фон на паузу — тогда браузер
    // в фоне засыпает. Мягко возобновляем, не чаще раза в 10 с, чтобы не воевать за звук.
    const a = this.a;
    a.onpause = () => setTimeout(() => { if(running && this.a === a && a.paused) a.play().catch(() => {}); }, 10000);
    if('mediaSession' in navigator){
      const again = () => { if(this.a) this.a.play().catch(()=>{}); repeatLast(); };
      for(const k of ['play','pause','stop','nexttrack','previoustrack']) try{ navigator.mediaSession.setActionHandler(k, again); }catch(e){}
      navigator.mediaSession.playbackState = 'playing';
      this.meta();
    }
  },
  stop(){ if(this.a){ this.a.pause(); URL.revokeObjectURL(this.a.src); this.a = null; } },
  meta(){
    const title = last ? fmt(last.lt) + (last.pos ? '  P' + last.pos : '') : 'Ждём круг';
    if(window.GolosApp) GolosApp.setStatus('Карт ' + (cfg.num || '?') + ':  ' + title);
    if(!('mediaSession' in navigator) || !this.a) return;
    navigator.mediaSession.metadata = new MediaMetadata({title, artist: 'Карт ' + (cfg.num || '?'), album: 'Голос круга'});
  }
};

let wake = null;
async function lockScreenOn(){ try{ if(running && document.visibilityState === 'visible' && 'wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); }catch(e){} }
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible'){ lockScreenOn(); if(running && Keep.a && Keep.a.paused) Keep.a.play().catch(()=>{}); } });

/* ---------- Kart Chrono ---------- */
const KC = {
  // status: off — не подключались/нет сети, wait — подключаемся, idle — сервер отвечает, но заезда нет, on — идут данные
  // epoch растёт с каждым снимком clear: номера кругов сравниваются только внутри одного снимка
  ws:null, status:'off', comp:{}, primed:false, rs:{}, epoch:0, saidLeader:null, guid:null, seenFor:null, run:'', raceName:'', runName:'', flag:null, lostAt:0, saidLost:false, timer:{},
  open(){
    if(Sim.on || this.ws && this.ws.readyState <= 1) return;
    let ws; try{ ws = new WebSocket(KC_WS); }catch(e){ return; }
    let opened = false, got = false;
    this.ws = ws; if(this.status === 'off') this.status = 'wait'; ui();
    ws.onopen = () => {
      opened = true; ws.send(JSON.stringify({trackId: cfg.track || STAYKI}));
      if(this.saidLost && cfg.sayConn) Voice.say(['back', '.']);
      this.saidLost = false; this.lostAt = 0;
    };
    ws.onmessage = e => { got = true; if(typeof e.data === 'string'){ let m; try{ m = JSON.parse(e.data); }catch(x){ return; } this.json(m); } };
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
  close(){ const ws = this.ws; this.ws = null; if(ws) try{ ws.close(); }catch(e){} this.status = 'off'; },
  json(m){
    this.status = 'on';
    if(m.command === 'clear'){ this.comp = {}; this.primed = false; this.epoch++; }
    if(m[F.RUN_GUID] != null) this.guid = m[F.RUN_GUID];
    if(m[F.RACE_NAME] != null) this.raceName = m[F.RACE_NAME];
    if(m[F.RUN_NAME] != null) this.runName = m[F.RUN_NAME];
    this.run = [this.raceName, this.runName].filter(Boolean).join(' · ');
    if(m[F.FLAG] != null) this.flag = m[F.FLAG];
    // состояние заезда для «осталось»: как на табло Kart Chrono (doUpdateFinishParam в их dataPullerWS2.js)
    if(m.command === 'clear') this.rs = {};
    for(const k of [F.RACE_TIME, F.TIME_TO_GO, F.TOTAL_LAPS, F.LAPS_TO_GO, F.FINISH_TYPE]) if(m[k] != null) this.rs[k] = m[k];
    if(m[F.RACE_TIME] != null || m[F.TIME_TO_GO] != null) this.rs.at = Date.now();
    for(const sec of ['results','pitlane']) if(m[sec]) for(const cid in m[sec]) this.diff(cid, m[sec][cid]);
    if(m.command === 'clear') this.primed = true;   // круги из снимка не озвучиваем, только новые
    // карт появляется в тайминге только после первого пересечения линии — сообщаем об этом голосом один раз за заезд
    const seenKey = (this.guid || this.run) + '|' + cfg.num;
    if(running && cfg.num && this.seenFor !== seenKey && Object.values(this.comp).some(c => String(c[F.NUM] ?? '') === String(cfg.num))){
      this.seenFor = seenKey; Voice.say(['seen', numKey(+cfg.num), '.'].filter(Boolean));
    }
    ui();
  },
  diff(cid, d){
    const prev = this.comp[cid] || {}, c = this.comp[cid] = {...prev, ...d};
    if(!this.primed || String(c[F.NUM] ?? '') !== String(cfg.num)) return;
    if(!(F.LAPS in d && d[F.LAPS] !== prev[F.LAPS]) && !(F.LAST1 in d && d[F.LAST1] !== prev[F.LAST1])) return;
    // поля круга, позиции и лидера могут прийти разными диффами — ждём, пока всё доедет
    clearTimeout(this.timer[cid]);
    this.timer[cid] = setTimeout(() => this.lap(cid), 700);
  },
  lap(cid){
    const c = this.comp[cid]; if(!c) return;
    const lt = c[F.LAST1], n = c[F.LAPS];
    if(!(lt > 0)) return;
    if(last && last.cid === cid && last.epoch === this.epoch && (n != null ? n <= last.n : lt === last.lt)) return;
    const all = Object.values(this.comp), p1 = all.find(x => x[F.POS] === 1);
    let leader = null, lid = null;
    if(cfg.leaderMode === 'best'){
      for(const [k, x] of Object.entries(this.comp)) if(x[F.BEST] > 0 && (leader == null || x[F.BEST] < leader)){ leader = x[F.BEST]; lid = k; }
    } else if(p1 === c) lid = 'me';
    else if(p1){ leader = cfg.leaderMode === 'p1last' ? p1[F.LAST1] : p1[F.BEST]; lid = Object.keys(this.comp).find(k => this.comp[k] === p1); }
    // «только когда улучшил»: лидер сменился или его время лучше уже озвученного;
    // для «последний круг лидера» — когда этот круг стал его лучшим
    const L = this.saidLeader, improved = cfg.leaderMode === 'p1last' ? p1 && p1[F.LAST1] > 0 && p1[F.LAST1] <= p1[F.BEST] && !(L && L.val === leader) : leader > 0 && !(leader >= L?.val);
    const fresh = !L || L.epoch !== this.epoch || L.lid !== lid || improved;
    if(fresh) this.saidLeader = {epoch:this.epoch, lid, val:leader};
    // серии считаются по заезду, а не по epoch: переподключение посреди гонки их не сбрасывает
    const taunt = Streak.lap((this.guid || this.run) + '|' + cid, n, c[F.POS]);
    const lap = {cid, epoch:this.epoch, taunt, run:this.run, n, lt, pos:c[F.POS], gap:c[F.DIFF], best:c[F.BEST], pb: c[F.BEST] > 0 && lt <= c[F.BEST] && (n != null ? n > 1 : laps.some(l => l.run === this.run)),
      leader: leader > 0 ? leader : null, me1: cfg.leaderMode === 'best' ? lid === cid : p1 === c, sayLeader: cfg.leaderWhen !== 'new' || fresh, at: Date.now()};
    pushLap(lap);
  }
};

function pushLap(lap){
  last = lap; laps.unshift(lap); if(laps.length > 60) laps.pop();
  announce(lap); Keep.meta(); ui();
}
function repeatLast(){ if(last) announce({...last, sayLeader:true, taunt:false}); else Voice.say(['nolaps', '.']); }

/* ---------- Симулятор: фейковый заезд через настоящий разбор KC (json → diff → lap → Streak → announce) ---------- */
// План: «13*10» — 10 кругов на 13-м месте, «x» — круг без связи, «r» — переподключение без пропуска; пусто — случайно без конца
const Sim = {
  on:false, t:null, mute:false,
  toggle(){ this.on ? this.end() : this.begin(); },
  parse(s){
    const out = [];
    for(const w of String(s || '').trim().split(/[\s,;]+/).filter(Boolean)){
      const m = /^(\d+|x|r)(?:\*(\d+))?$/i.exec(w); if(!m) return w;
      for(let i = 0; i < (m[2] ? +m[2] : 1); i++) out.push(m[1].toLowerCase());
    }
    return out;
  },
  begin(){
    $('#simLog').innerHTML = '';
    if(!cfg.num){ this.note('Укажи номер карта в «Мой карт».'); return; }
    const plan = this.parse(cfg.simPlan);
    if(typeof plan === 'string'){ this.note(`Не понял «${plan}». Пример: 13*3 5*4 7 x r`); return; }
    if(running) stop();
    this.plan = plan; this.i = 0; this.lapN = 0; this.lost = false; this.guid = 'sim-' + Date.now();
    const N = Math.max(14, ...plan.filter(p => /\d/.test(p)).map(Number));
    this.me = 'sim' + cfg.num; this.k = {};
    for(let i = 1; i < N; i++){ const num = String(i) === String(cfg.num) ? 90 + i : i; this.k['s' + i] = {num, name:'Пилот ' + num, base:63000 + i*200, best:0, last:0, laps:0}; }
    this.k[this.me] = {num:cfg.num, name:'Ты', base:64000, best:0, last:0, laps:0};
    this.order = Object.keys(this.k);
    this.on = true; this.mute = +cfg.simEvery < 2;
    KC.close(); KC.comp = {}; last = null;
    start();
    this.note(this.mute ? 'Симуляция без голоса: смотри текст ниже.' : 'Симуляция: круги идут, голос включён.');
    this.snap();
    this.t = setInterval(() => this.tick(), +cfg.simEvery * 1000);
    ui();
  },
  end(msg, soft){
    clearInterval(this.t); this.t = null; this.on = false;
    for(const k in KC.timer) clearTimeout(KC.timer[k]);   // круг, ждущий 700 мс, не должен доехать до следующего запуска
    if(msg) this.note(msg);
    stop(soft); KC.comp = {}; ui();
  },
  rows(){
    const r = {};
    this.order.forEach((id, i) => { const c = this.k[id];
      r[id] = {[F.POS]:i + 1, [F.NUM]:c.num, [F.NAME]:c.name, [F.BEST]:c.best, [F.LAST1]:c.last, [F.LAPS]:c.laps, [F.DIFF]:i ? i*1700 : 0}; });
    return r;
  },
  ttg(){ return Math.max(0, 5*3600 - this.lapN*65); },
  snap(){ KC.json({command:'clear', [F.RUN_GUID]:this.guid, [F.RACE_NAME]:'Симуляция', [F.RUN_NAME]:'Заезд', [F.FINISH_TYPE]:'finishByTime', [F.TIME_TO_GO]:this.ttg(), results:this.rows()}); },
  tick(){
    let tok;
    if(this.plan.length){ tok = this.plan[this.i++]; if(tok == null){ this.end('Сценарий закончился.', true); return; } }
    else tok = String(Math.max(1, Math.min(this.order.length, this.order.indexOf(this.me) + 1 + Math.round(Math.random()*2 - 1))));
    if(tok === 'r'){ this.note('Переподключение (новый снимок, круги не пропали).'); this.snap(); return; }
    if(this.lost && tok !== 'x'){ this.lost = false; this.note('Связь вернулась.'); this.snap(); }
    this.lapN++;
    for(const c of Object.values(this.k)){ c.laps++; c.last = c.base + Math.floor(Math.random()*2500); if(!c.best || c.last < c.best) c.best = c.last; }
    if(tok !== 'x'){ const p = Math.max(1, Math.min(+tok, this.order.length)); this.order = this.order.filter(id => id !== this.me); this.order.splice(p - 1, 0, this.me); }
    if(tok === 'x'){ this.lost = true; this.note(`Круг ${this.lapN} — нет связи, не дошёл.`); return; }
    KC.json({[F.TIME_TO_GO]:this.ttg(), results:this.rows()});
  },
  said(lap, seq){
    const txt = seq.map(k => typeof k === 'number' ? ' … ' : k === ',' ? ',' : k === '.' ? '. ' : ' ' + keyText(k)).join('')
      .replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1').replace(/([,.!?:])[,.]+/g, '$1').trim();
    const st = STREAKS.map(r => `${r.id} ${Streak.s[r.id]?.n || 0}/${r.laps}`).join(', ');
    const tag = lap.taunt ? ` · приколдес «${lap.taunt}»${tauntOff() ? ` (молчит: ${tauntOff()})` : ''}` : '';
    this.add(`<b>круг ${lap.n ?? '?'}</b> · P${lap.pos ?? '—'} · ${fmt(lap.lt)} · серии: ${esc(st)}${esc(tag)}<br>«${esc(txt)}»`, lap.taunt ? 'hit' : '');
  },
  note(t){ this.add(esc(t), 'sys'); },
  add(html, cls){ const el = $('#simLog'), d = document.createElement('div'); d.className = cls; d.innerHTML = html; el.append(d); el.scrollTop = el.scrollHeight; }
};

/* ---------- Старт/стоп ---------- */
function start(){
  running = true;
  Keep.start();                       // в обработчике нажатия — иначе браузер не даст играть звук
  // iPhone: без этого беззвучный режим (переключатель сбоку) глушит WebAudio, Safari 17+
  try{ if(navigator.audioSession) navigator.audioSession.type = 'playback'; }catch(e){}
  Clips.audio().resume();             // AudioContext оживает только по нажатию
  // GLaDOS с «Приколдесами»: после «Слежу за картом N» — пауза ~1 с (0.45 «.» + 0.6) и случайная фраза из start
  const v = curVoice(), sp = cfg.num && v && v.start && !tauntOff() ? start.last = pick(v.start.filter(k => Clips.buf[k]), start.last) : null;
  Voice.say(!cfg.num ? ['setnum', '.'] : ['watch', numKey(+cfg.num), '.', ...(sp ? [0.6, sp, '.'] : [])].filter(Boolean));
  KC.open(); lockScreenOn(); ui();
}
function stop(soft){                 // soft — не обрывать то, что сейчас говорится (конец симуляции)
  running = false; KC.close(); Keep.stop();
  if(Sim.on){ Sim.end(); return; }
  try{ wake && wake.release(); }catch(e){} wake = null;
  if(!soft) Voice.cancel();
  ui();
}

/* ---------- Карманный режим: Chrome на Android теряет мобильный интернет при выключенном экране,
   поэтому экран остаётся включённым (wake lock), но чёрным и глухим к случайным касаниям ---------- */
const Pocket = {
  hold:null, hide:null,
  on(){
    if(!running) start();
    $('#pocket').hidden = false; lockScreenOn();
    try{ document.documentElement.requestFullscreen().catch(() => {}); }catch(e){}
  },
  off(){
    $('#pocket').hidden = true; $('#pkExit').hidden = true;
    try{ if(document.fullscreenElement) document.exitFullscreen(); }catch(e){}
  },
  bind(){
    const el = $('#pocket'), stop = e => { e.preventDefault(); e.stopPropagation(); };
    $('#pocketOn').onclick = () => this.on();
    el.addEventListener('pointerdown', e => {
      if(e.target.id === 'pkExit') return;
      stop(e); clearTimeout(this.hold);
      this.hold = setTimeout(() => { $('#pkExit').hidden = false; clearTimeout(this.hide); this.hide = setTimeout(() => $('#pkExit').hidden = true, 4000); }, 3000);
    });
    for(const ev of ['pointerup','pointercancel','pointerleave']) el.addEventListener(ev, () => clearTimeout(this.hold));
    for(const ev of ['click','contextmenu','touchstart','touchmove']) el.addEventListener(ev, e => { if(e.target.id !== 'pkExit') stop(e); }, {passive:false});
    $('#pkExit').onclick = () => this.off();
  }
};

/* ---------- UI ---------- */
// Табло всех картов, как на сайте тайминга; строку не нажать — чтобы на ходу случайно не сменить свой карт
function renderBoard(){
  $('#boardBtn').textContent = cfg.board ? '📋 Скрыть табло' : '📋 Табло: все карты';
  if(!cfg.board) return;
  const rows = Object.values(KC.comp).filter(c => c[F.NUM] != null && c[F.NUM] !== '').sort((a, b) => (a[F.POS] || 99) - (b[F.POS] || 99));
  const best = Math.min(...rows.map(c => c[F.BEST] > 0 ? c[F.BEST] : Infinity));
  $('#boardBody').innerHTML = rows.length ? rows.map(c => `<tr class="${String(c[F.NUM]) === String(cfg.num) ? 'me' : ''}">
      <td>${c[F.POS] || ''}</td><td><b>${esc(c[F.NUM])}</b></td><td class="nm">${esc(c[F.TEAM] || c[F.NAME] || '')}</td>
      <td>${fmt(c[F.LAST1])}</td><td class="${c[F.BEST] === best ? 'tb' : ''}">${fmt(c[F.BEST])}</td>
      <td>${c[F.LAPS] ?? ''}</td><td>${c[F.POS] === 1 ? '' : fmtGap(c[F.DIFF]).replace('—', '')}</td></tr>`).join('')
    : `<tr><td colspan="7" class="hint" style="text-align:left;white-space:normal">${running ? 'Ждём данные: таблица заполнится, когда на треке идёт заезд.' : 'Нажми СТАРТ — табло подключится к таймингу.'}</td></tr>`;
}

const fmtClock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s/3600), m = Math.floor(s%3600/60), x = String(s%60).padStart(2,'0'); return h ? h + ':' + String(m).padStart(2,'0') + ':' + x : m + ':' + x; };
function runClock(){                        // [подпись, значение] или null
  const r = KC.rs, ft = r[F.FINISH_TYPE];
  // между обновлениями сервера время досчитываем сами, но не больше 10 с и не на красном флаге/финише
  const dt = KC.flag !== 2 && KC.flag !== 3 && r.at ? Math.min(10, Math.floor((Date.now() - r.at)/1000)) : 0;
  if(ft === 'finishByTime' && r[F.TIME_TO_GO] != null) return ['осталось', fmtClock(r[F.TIME_TO_GO] - dt)];
  if(ft === 'finishByLaps' && r[F.TOTAL_LAPS] > 0){ let e = r[F.TOTAL_LAPS] - (r[F.LAPS_TO_GO] || 0); e = Math.min(r[F.TOTAL_LAPS], e + 1); return ['круг', e + '/' + r[F.TOTAL_LAPS]]; }
  if(ft === 'extraLaps' && r[F.LAPS_TO_GO] != null) return ['осталось кругов', String(r[F.LAPS_TO_GO])];
  if(r[F.RACE_TIME] != null) return ['прошло', fmtClock(r[F.RACE_TIME] + dt)];
  return null;
}
function renderRun(){
  $('#tauntRow').hidden = !(curVoice() || {}).taunts;   // «Приколдесы» есть только у GLaDOS
  const on = running && KC.status === 'on';
  $('#runbar').hidden = !on;
  if(!on) return;
  $('#raceName').textContent = KC.raceName || 'Заезд';
  $('#runName').textContent = KC.runName || '—';
  const c = runClock(), box = $('#ttgBox');
  box.className = 'ttg' + (KC.flag === 2 ? ' red' : KC.flag === 3 ? ' fin' : KC.flag === 4 ? ' warm' : '');
  $('#ttgLbl').textContent = KC.flag === 2 ? 'красный флаг' : KC.flag === 3 ? 'финиш' : KC.flag === 4 ? 'разминка' : c ? c[0] : '';
  $('#ttg').textContent = KC.flag === 3 ? '🏁' : c ? c[1] : '';
}
function ui(){
  renderRun();
  const st = KC.status;
  $('#dot').className = 'dot ' + (st === 'on' ? 'on' : st === 'off' ? '' : 'wait');
  $('#run').textContent = Sim.on ? 'симуляция заезда' : !running ? 'остановлено' :
    KC.status === 'on' ? (trackName(cfg.track) || 'тайминг на связи') :
    KC.status === 'idle' ? (trackName(cfg.track) || 'тайминг на связи') + ': активного заезда нет' : KC.status === 'wait' ? 'подключаюсь…' : 'нет связи, переподключаюсь…';
  $('#go').textContent = running ? '■ СТОП' : '▶ СТАРТ';
  $('#go').className = 'go' + (running ? ' stop' : '');
  $('#test').textContent = Sim.on ? '■ Остановить симуляцию' : '🧪 Запустить симуляцию';
  $('#kNum').textContent = cfg.num || '—';
  const me = Object.values(KC.comp).find(c => String(c[F.NUM]) === String(cfg.num));
  $('#lap').textContent = last ? fmt(last.lt) : me && me[F.LAST1] > 0 ? fmt(me[F.LAST1]) : '-:--.--';
  $('#lap').className = 'lap' + (last && last.pb ? ' pb' : '');
  $('#pkLap').textContent = last ? fmt(last.lt) : '';
  renderBoard();
  $('#best').textContent = fmt(me ? me[F.BEST] : last && last.best);
  $('#pos').textContent = (me ? me[F.POS] : last && last.pos) || '—';
  $('#laps').textContent = (me ? me[F.LAPS] : last && last.n) ?? '—';
  $('#gap').textContent = fmtGap(me ? me[F.DIFF] : last && last.gap);
  $('#leaderLbl').textContent = {p1best:'Лидер, лучший', p1last:'Лидер, последний', best:'Лучший заезда', off:'Лидер'}[cfg.leaderMode];
  $('#leader').textContent = last && last.me1 ? 'ты лидер' : fmt(last && last.leader);
  $('#bgHint').innerHTML = cfg.voice.startsWith('nn:') && !Voice.neural()
      ? `<span class="warn">Загружаю голос «${esc((curVoice() || {}).name || '')}»: ${Clips.progress()}/${CLIP_KEYS.length}… пока говорит системный голос.`
        + (Clips.errs.length ? `<br>Не скачалось ${Clips.errs.length}, пробую снова. ${esc(Clips.errs[0])}` : '') + '</span>'
    : window.GolosApp ? '📱 Приложение: работает в фоне, экран можно выключать.'
    : running && +cfg.keep === 0 ? '<span class="warn">Фоновый звук выключен — при выключенном экране браузер может заснуть.</span>' : '';
  const chips = Object.values(KC.comp).filter(c => c[F.NUM] != null && c[F.NUM] !== '')
    .sort((a, b) => (a[F.POS] || 99) - (b[F.POS] || 99));
  $('#chips').innerHTML = chips.length
    ? chips.map(c => `<button class="chip${String(c[F.NUM]) === String(cfg.num) ? ' sel' : ''}" data-n="${esc(c[F.NUM])}">${esc(c[F.NUM])}<i>${esc(c[F.TEAM] || c[F.NAME] || '')}</i></button>`).join('')
    : '<p class="hint">Участники заезда появятся здесь после СТАРТ — можно выбрать себя нажатием.</p>';
  $('#list').innerHTML = laps.length
    ? laps.slice(0, 30).map(l => `<div class="${l.pb ? 'pb' : ''}"><span>${l.n ?? ''}</span><span>${fmt(l.lt)}</span><span>${l.pos ? 'P' + l.pos : ''}</span></div>`).join('')
    : '<p class="hint">Пока нет кругов</p>';
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));

function bind(){
  const map = {rep:'rep', leaderMode:'leaderMode', leaderWhen:'leaderWhen', voice:'voice', rate:'rate', keep:'keep', track:'track', boost:'boost', simEvery:'simEvery'};
  for(const id in map){ const el = $('#' + id); el.value = cfg[map[id]]; el.onchange = () => { cfg[map[id]] = el.value; saveCfg(); if(id === 'keep' && running) Keep.start(); if(id === 'voice'){ loadVoice(); Greet.ask(); } if(id === 'track' && running){ KC.close(); KC.comp = {}; KC.open(); } ui(); }; }
  for(const id of ['sayPos','sayGap','sayTaunt','sayPb','sayConn']){ const el = $('#' + id); el.checked = cfg[id]; el.onchange = () => { cfg[id] = el.checked; saveCfg(); }; }
  const num = $('#num'); num.value = cfg.num;
  num.oninput = () => { cfg.num = num.value.trim(); saveCfg(); last = null; ui(); };
  $('#chips').onclick = e => { const b = e.target.closest('[data-n]'); if(!b) return; cfg.num = b.dataset.n; num.value = cfg.num; saveCfg(); last = null; ui(); };
  $('#go').onclick = () => running ? stop() : start();
  $('#again').onclick = repeatLast;
  Pocket.bind();
  $('#board').hidden = !cfg.board;
  $('#boardBtn').onclick = () => { cfg.board = !cfg.board; saveCfg(); $('#board').hidden = !cfg.board; ui(); };
  const showBoost = () => { $('#boostVal').textContent = Math.round(+cfg.boost * 100) + ' %'; };
  $('#boost').addEventListener('input', () => { cfg.boost = +$('#boost').value; showBoost(); });
  $('#boost').addEventListener('change', () => { saveCfg(); Sample.say([...lapKeys(64326), '.']); });
  showBoost();
  // в Android-приложении: во время звонка Discord кнопки меняют громкость звонка, а не медиа — поднимаем медиа отсюда
  if(window.GolosApp && GolosApp.maxVolume){ $('#maxVol').hidden = false; $('#maxVol').onclick = () => GolosApp.maxVolume(); }
  $('#testV').onclick = () => Sample.say([...lapKeys(64326), '.', 'leader', ',', ...lapKeys(63412), '.']);
  $('#test').onclick = () => Sim.toggle();
  const plan = $('#simPlan'); plan.value = cfg.simPlan; plan.oninput = () => { cfg.simPlan = plan.value; saveCfg(); };
  const q = $('#trackQ'), list = $('#tlist');
  const showCur = () => { $('#trackCur').textContent = trackName(cfg.track) || 'своя (trackId)'; $('#trackRow').hidden = !!trackName(cfg.track) && !list.custom; };
  const draw = () => {
    const has = q.value.trim(), found = has ? searchTracks(q.value).slice(0, 8) : [];
    list.innerHTML = found.map(([id, n, c]) => `<button data-id="${id}" class="${id === cfg.track ? 'sel' : ''}">${esc(n)}<small>${esc(c)}</small></button>`).join('')
      + (has && !found.length ? '<p class="hint">Ничего не нашлось — попробуй часть названия или город.</p>' : '')
      + (has ? '<button data-id="custom">Другая трасса<small>ввести trackId вручную</small></button>' : '');
  };
  q.oninput = draw;
  list.onclick = e => {
    const b = e.target.closest('[data-id]'); if(!b) return;
    q.value = ''; draw();
    if(b.dataset.id === 'custom'){ list.custom = true; showCur(); $('#track').focus(); return; }
    list.custom = false; cfg.track = b.dataset.id; $('#track').value = cfg.track; saveCfg(); showCur();
    if(running){ KC.close(); KC.comp = {}; KC.open(); }
    ui();
  };
  $('#track').addEventListener('change', showCur);
  showCur();
}
Voice.fill();
loadVoice(); bind(); ui();
setInterval(() => { const d = new Date(); $('#clock').textContent = d.toTimeString().slice(0,8); renderRun(); }, 1000);

/* Справка по настройкам: что делает и как звучит — примеры собраны тем же кодом, что и настоящие фразы. Без DOM. */
import {gapKeys, lapKeys, type Seq} from './text.js';
import {lapSeq, rivalKeys, type LapInfo, type Rival} from './lapsay.js';
import {DEF_SAY, type Say} from './modes.js';

// seq null — в этом случае голос молчит; on — что поставить кнопкой «Включить» (функция — от текущих настроек)
export interface Ex { when: string; seq: Seq | null; on?: Partial<Say> | ((s: Readonly<Say>) => Partial<Say>) }
export interface Help { t: string; d: string; ex: Ex[] }

const T = lapKeys(64320), TT: Seq = [...T, '.'];
const S = (o: Partial<Say> = {}): Say => ({...DEF_SAY, rep: 1, sayPos: false, sayPb: false, leaderMode: 'off', ...o});
const L = (o: Partial<LapInfo> = {}): LapInfo => ({n: 6, lt: 64320, pb: false, prevBest: 64120, pos: 3, gap: null, me1: false, leader: null, sayLeader: false,
  leaderKey: 'ldbest', taunt: null, rivals: [], doRivals: true, blue: false, finish: null, ...o});
const lap = (s: Partial<Say>, x: Partial<LapInfo> = {}): Seq => lapSeq(S(s), L(x)).flat();
const R = (o: Partial<Rival> = {}): Rival => ({lead: [], kart: false, side: 'ahead', what: 'gap', gap: 800, prev: null, lt: 64100, cmp: 'track', ...o});
const K = (o: Partial<Rival> = {}): Rival => R({kart: true, lead: ['n12'], gap: 340, cmp: 'last', ...o});
const riv = (r: Partial<Rival>, s: Partial<Say> = {}): Seq => rivalKeys(R(r), S(s));
const kart = (r: Partial<Rival>): Seq => rivalKeys(K(r), S());
// тренд слышен только после разрыва: соседа без разрыва включаем на «разрыв», «на трассе» — обязательно
const trendOn = (side: 'ahead' | 'behind') => (s: Readonly<Say>): Partial<Say> =>
  ({trend: true, gapBy: 'track', [side]: s[side] === 'off' || s[side] === 'time' ? 'gap' : s[side]});

export const HELP: Readonly<Record<string, Help>> = {
  num: {t: 'Номер карта', d: 'За каким картом следить. Можно с буквой, как на Маяке: 7Д. После СТАРТ участники заезда появятся кнопками — можно выбрать себя нажатием.', ex: []},
  track: {t: 'Трасса', d: 'Трасса, с которой берётся тайминг. Подходит любая трасса Kart Chrono — найди по названию или городу.', ex: []},
  voice: {t: 'Голос', d: 'Кто говорит. «Гоночный инженер» — тот же Димка, но через рацию. Примеры в справке звучат выбранным голосом.', ex: []},
  boost: {t: 'Громкость голоса', d: 'Усиление голоса поверх громкости телефона. Выше 100 % — когда слушаешь через Discord или в шлеме и голос теряется.', ex: [{when: 'Проба', seq: TT}]},
  rate: {t: 'Скорость чтения времени', d: 'Ускоряет только цифры времени и паузы между ними — тон голоса не меняется. Фразы звучат как записаны.', ex: [{when: 'Время круга с выбранной скоростью', seq: TT}]},
  mode: {t: 'Режим озвучки', d: 'Готовый набор настроек под формат заезда: всё, что ниже в «Твой круг», «Место в заезде», «Соперники», синий флаг и финиш. Правки сохраняются в выбранном режиме. «Без режима» — настройки как есть.', ex: []},
  rep: {t: 'Повторов времени', d: 'Сколько раз подряд звучит время круга. 2–3 — если в шлеме шумно и легко прослушать.', ex: [
    {when: '1 раз', seq: TT, on: {rep: 1}}, {when: '2 раза', seq: [...TT, ...TT], on: {rep: 2}}]},
  lapAs: {t: 'Время круга', d: 'Что говорить про твой круг. «Разница с лучшим» — насколько этот круг медленнее твоего лучшего в заезде; на новом лучшем круге звучит само время.', ex: [
    {when: 'Время', seq: lap({}), on: {lapAs: 'time'}},
    {when: 'Разница с лучшим: круг медленнее лучшего на 0.20', seq: lap({lapAs: 'delta'}), on: {lapAs: 'delta'}},
    {when: 'Разница с лучшим: новый лучший круг', seq: lap({lapAs: 'delta'}, {pb: true}), on: {lapAs: 'delta'}},
    {when: 'Оба', seq: lap({lapAs: 'both'}), on: {lapAs: 'both'}},
    {when: 'Только рекорды: новый лучший круг', seq: lap({lapAs: 'pb'}, {pb: true}), on: {lapAs: 'pb'}},
    {when: 'Только рекорды: обычный круг', seq: null, on: {lapAs: 'pb'}}]},
  lapNum: {t: 'Счёт кругов', d: 'Сколько кругов ты проехал — по таймингу, то же число, что на табло. Звучит перед временем.', ex: [
    {when: 'Шестой круг', seq: lap({lapNum: true}), on: {lapNum: true}}]},
  sayPb: {t: '«Твой лучший круг»', d: 'Когда круг стал твоим лучшим в этом заезде.', ex: [{when: 'Новый лучший круг', seq: lap({sayPb: true}, {pb: true}), on: {sayPb: true}}]},
  sayPos: {t: 'Позиция', d: 'Твоё место в заезде сейчас — после каждого круга.', ex: [{when: 'Третье место', seq: lap({sayPos: true}), on: {sayPos: true}}]},
  sayGap: {t: 'Отставание от лидера', d: 'Сколько ты проигрываешь лидеру по таймингу. Если он обогнал тебя на круг и больше — в кругах. Когда лидер ты — молчит.', ex: [
    {when: 'Отстаёшь на 12.45', seq: gapKeys(12450), on: {sayGap: true}}, {when: 'Лидер обогнал на круг', seq: gapKeys(-1), on: {sayGap: true}},
    {when: 'Ты лидер', seq: null, on: {sayGap: true}}]},
  leaderMode: {t: 'Время лидера', d: 'Чьё время назвать для сравнения. Лидер — тот, кто на первом месте; «лучший круг заезда» — самый быстрый круг у кого угодно.', ex: [
    {when: 'Лучший круг лидера', seq: ['ldbest', ',', ...lapKeys(62870), '.'], on: {leaderMode: 'p1best'}},
    {when: 'Последний круг лидера', seq: ['ldlast', ',', ...lapKeys(63150), '.'], on: {leaderMode: 'p1last'}},
    {when: 'Лучший круг заезда', seq: ['runbest', ',', ...lapKeys(62540), '.'], on: {leaderMode: 'best'}},
    {when: 'Лидер — ты (или лучший круг твой)', seq: ['youlead', '.']}]},
  leaderWhen: {t: 'Когда говорить лидера', d: '«Когда улучшил» — только если лидер сменился или его время стало лучше: меньше болтовни. «Каждый круг» — всегда.', ex: []},
  ahead: {t: 'Пилот впереди', d: 'Сосед на позицию выше тебя (по таймингу, не обязательно рядом на трассе). Разрыв — сколько ты ему проигрываешь; его круг — его последнее время.', ex: [
    {when: 'Разрыв', seq: riv({}), on: {ahead: 'gap'}}, {when: 'Разрыв, он обогнал на круг', seq: riv({gap: -1}), on: {ahead: 'gap'}},
    {when: 'Его круг', seq: riv({what: 'time'}), on: {ahead: 'time'}}, {when: 'Оба', seq: riv({what: 'both'}), on: {ahead: 'both'}}]},
  behind: {t: 'Пилот позади', d: 'Сосед на позицию ниже тебя. Разрыв — сколько он тебе проигрывает; его круг — его последнее время.', ex: [
    {when: 'Разрыв', seq: riv({side: 'behind', gap: 1200}), on: {behind: 'gap'}}, {when: 'Его круг', seq: riv({side: 'behind', what: 'time'}), on: {behind: 'time'}},
    {when: 'Оба', seq: riv({side: 'behind', gap: 1200, what: 'both'}), on: {behind: 'both'}}]},
  gapBy: {t: 'Разрыв считать', d: '«На трассе» — сколько секунд между вами на линии, для гонки. «По лучшему кругу» — разница ваших лучших кругов, для квалификации.', ex: [
    {when: 'На трассе', seq: riv({}), on: {gapBy: 'track'}}, {when: 'По лучшему кругу: впереди', seq: riv({}, {gapBy: 'best'}), on: {gapBy: 'best'}},
    {when: 'По лучшему кругу: позади', seq: riv({side: 'behind'}, {gapBy: 'best'}), on: {gapBy: 'best'}}]},
  trend: {t: 'Как меняется разрыв', d: 'На сколько разрыв до соседа изменился за последний круг. Звучит после разрыва, если он изменился хотя бы на 0.1. «Догонишь через…» — если выходит не больше 5 кругов.', ex: [
    {when: 'Догоняешь переднего', seq: riv({gap: 800, prev: 1100}, {trend: true}), on: trendOn('ahead')},
    {when: 'Передний уезжает', seq: riv({gap: 1100, prev: 800}, {trend: true}), on: trendOn('ahead')},
    {when: 'Задний догоняет', seq: riv({side: 'behind', gap: 800, prev: 1100}, {trend: true}), on: trendOn('behind')},
    {when: 'Отрываешься от заднего', seq: riv({side: 'behind', gap: 1100, prev: 800}, {trend: true}), on: trendOn('behind')}]},
  karts: {t: 'Следить за картами', d: 'Номера соперников или напарника — где бы они ни были в заезде. Для каждого: разница кругов, его круг или оба. С чем сравнивать — настройка ниже.', ex: [
    {when: 'Разница: его последний круг быстрее твоего', seq: kart({})},
    {when: 'Его круг', seq: kart({what: 'time', lt: 65670})}]},
  kartCmp: {t: 'Сравнивать с картами из списка', d: '«Последний круг» — кто проехал этот круг быстрее, каждый раз. «Лучший круг» — разница лучших кругов, только когда у кого-то из вас лучший обновился.', ex: [
    {when: 'Последний круг: он быстрее', seq: kart({}), on: {kartCmp: 'last'}}, {when: 'Последний круг: он медленнее', seq: kart({side: 'behind'}), on: {kartCmp: 'last'}},
    {when: 'Лучший круг: его лучше', seq: kart({cmp: 'best'}), on: {kartCmp: 'best'}}, {when: 'Лучший круг: твой лучше', seq: kart({cmp: 'best', side: 'behind'}), on: {kartCmp: 'best'}}]},
  every: {t: 'Про соперников', d: 'Как часто говорить про соседей и карты из списка. Реже — меньше слов, когда круг короткий.', ex: []},
  finish: {t: 'До финиша', d: 'В заезде на время — по разу за заезд, после времени круга.', ex: [
    {when: 'Осталось 4–5 минут', seq: ['min5', '.'], on: {finish: true}}, {when: 'Осталось меньше минуты', seq: ['min1', '.'], on: {finish: true}}]},
  blue: {t: 'Синий флаг', d: 'Лидер пересечёт линию меньше чем через 3 секунды после тебя — скоро обгонит на круг, пропусти. Только при «Разрыв считать: на трассе».', ex: [{when: 'Лидер сзади', seq: ['blue', '.'], on: {blue: true, gapBy: 'track'}}]},
  sayConn: {t: 'Потеря связи', d: 'Если тайминг молчит больше 20 секунд — предупредит, а когда данные пойдут снова — скажет об этом.', ex: [
    {when: 'Связь пропала', seq: ['lost', '.']}, {when: 'Связь вернулась', seq: ['back', '.']}]},
  sayTaunt: {t: 'Приколдесы', d: 'Фразы GLaDOS на старте и на трассе. Например: 5 кругов подряд на 6-м месте и дальше.', ex: [{when: '5 кругов на 6-м месте и дальше', seq: ['report1', 1.0, 'report2', '.']}]},
  keep: {t: 'Фоновый звук', d: 'Тихий звук держит страницу живой при выключенном экране. В приложении Lap Voice не нужен.', ex: []},
  theme: {t: 'Тема', d: '«Авто» — как в системе телефона.', ex: []},
};

// Пример уже включён: все поля из on совпадают с текущими
export const exOn = (x: Ex, s: Readonly<Say>): Partial<Say> | null => !x.on ? null : typeof x.on === 'function' ? x.on(s) : x.on;
export const isOn = (x: Ex, s: Readonly<Say>): boolean => { const p = exOn(x, s); return !!p && Object.entries(p).every(([k, v]) => s[k as keyof Say] === v); };

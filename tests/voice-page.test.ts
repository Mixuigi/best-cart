// @vitest-environment jsdom
// Страница (index.html + app.ts) целиком: вкладки, тема, секретная GLaDOS, симулятор из раздела для разработчика.
import {describe, expect, it, vi} from 'vitest';
import {$, boot, heard, hooks, log, played, sockets} from './page-env.js';

hooks();

const voices = (): string[] => [...document.querySelectorAll<HTMLOptionElement>('#voice option')].map(o => o.value);
const sel = (s: string): HTMLSelectElement => $(s) as HTMLSelectElement;
const press = (ev: string): void => { $('#testV').dispatchEvent(new Event(ev)); };
const tab = (): string => ['#tabRun', '#tabBoard', '#tabSet'].filter(s => !$(s).hidden).join();

describe('Голос круга: страница', () => {
  it('вкладки переключаются без остановки заезда и сокета, «назад» возвращает на Заезд', async () => {
    await boot({num: '7', voice: 'nn:svetlana'}, {});
    expect(tab()).toBe('#tabRun');
    $('#go').click();
    expect($('#goTxt').textContent).toBe('СТОП');
    expect(sockets).toHaveLength(1);
    $('#navBoard').click();
    expect(tab()).toBe('#tabBoard');
    expect($('#navBoard').getAttribute('aria-selected')).toBe('true');
    expect($('#boardBody').textContent).toContain('Ждём данные');
    $('#navSet').click();
    expect(tab()).toBe('#tabSet');
    history.back();                                     // Android: WebView goBack
    await vi.waitFor(() => expect(tab()).toBe('#tabRun'));
    expect(history.state).toBeNull();
    expect($('#goTxt').textContent).toBe('СТОП');
    expect(sockets).toHaveLength(1);                     // соединение то же, не переподключались
    $('#kartLink').click();
    expect(tab()).toBe('#tabSet');
    $('#navRun').click();
    await vi.waitFor(() => expect(tab()).toBe('#tabRun'));
  });

  it('симулятор из раздела для разработчика: вкладки не мешают, табло заполнено', async () => {
    await boot({num: '7', voice: 'nn:svetlana', simPlan: '3*4'}, {});
    $('#test').click();
    expect($('#testTxt').textContent).toBe('Остановить симуляцию');
    $('#navBoard').click();
    await vi.advanceTimersByTimeAsync(2500);
    expect($('#boardBody tr.me').textContent).toContain('Ты');
    $('#navSet').click();
    await vi.advanceTimersByTimeAsync(3500);
    expect(log().filter(x => x.startsWith('круг '))).toHaveLength(4);
    expect(log().at(-1)).toBe('Сценарий закончился.');
  });

  it('тема: выбор сохраняется отдельным ключом, ставит data-theme, theme-color и панели APK', async () => {
    const app: string[] = [], bars: boolean[] = [];
    await boot({}, {app, bridge: {setBars: (d: boolean) => { bars.push(d); }}});
    expect(document.documentElement.dataset['theme']).toBeUndefined();
    expect($('#theme [data-v=auto]').getAttribute('aria-checked')).toBe('true');
    $('#theme [data-v=light]').click();
    expect(localStorage.getItem('lapvoice.theme')).toBe('light');
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(document.querySelector('meta[name=theme-color]')?.getAttribute('content')).toBe('#eef2f3');
    expect(bars.at(-1)).toBe(false);
    $('#theme [data-v=dark]').click();
    expect(bars.at(-1)).toBe(true);
    $('#theme [data-v=auto]').click();
    expect(localStorage.getItem('lapvoice.theme')).toBeNull();
    expect(document.documentElement.dataset['theme']).toBeUndefined();
    expect($('#bgApp').hidden).toBe(false);              // в APK — одна строка вместо советов про Chrome
    expect($('#bgWeb').hidden).toBe(true);
    await boot({}, {store: {'lapvoice.theme': 'light'}});
    expect(document.documentElement.dataset['theme']).toBe('light');
  });

  it('GLaDOS скрыта; удержание 5 с открывает её и звучит одна фраза её голосом', async () => {
    await boot({voice: 'nn:svetlana'}, {});
    expect(voices()).toEqual(['nn:svetlana', 'nn:dmitry', 'nn:radio']);
    played.length = 0;
    press('pointerdown');
    await vi.advanceTimersByTimeAsync(2100);
    expect($('#testV').className).toContain('g1');      // начинает «глючить»
    await vi.advanceTimersByTimeAsync(1500);
    expect($('#testV').className).toContain('g2');
    await vi.advanceTimersByTimeAsync(1500);
    expect(voices()).toContain('nn:glados');
    expect(sel('#voice').value).toBe('nn:glados');
    expect(localStorage.getItem('lapvoice.glados')).toBe('1');
    expect(JSON.parse(localStorage.getItem('lapvoice.v1') ?? '{}').voice).toBe('nn:glados');
    expect(document.getElementById('glitch')).not.toBeNull();
    press('pointerup'); $('#testV').click();              // пробная фраза после открытия не звучит
    await vi.advanceTimersByTimeAsync(3000);
    expect(document.getElementById('glitch')).toBeNull();
    expect($('#testV').className).not.toMatch(/g[12]/);
    const h = heard();
    expect(h).toHaveLength(1);                            // одна фраза открытия, без приветствия и пробной фразы
    expect(h[0]).toMatch(/^gl_unlock[1-6]$/);
    played.length = 0;
    press('pointerdown'); await vi.advanceTimersByTimeAsync(6000); press('pointerup'); $('#testV').click();
    await vi.advanceTimersByTimeAsync(100);
    expect(heard()).toEqual(['f1', 'z4', 'n32', 'leader', 'f1', 'z3', 'n41']);   // уже открыта — удержание как тап
  });

  it('удержание короче 5 с — молча сброс и обычная пробная фраза', async () => {
    await boot({voice: 'nn:svetlana'}, {});
    played.length = 0;
    press('pointerdown');
    await vi.advanceTimersByTimeAsync(3000);
    expect($('#testV').className).toContain('g1');
    press('pointerleave');                               // палец ушёл с кнопки
    expect($('#testV').className).not.toMatch(/g[12]/);
    await vi.advanceTimersByTimeAsync(5000);
    expect(voices()).not.toContain('nn:glados');
    press('pointerdown'); await vi.advanceTimersByTimeAsync(4000); press('pointerup'); $('#testV').click();
    await vi.advanceTimersByTimeAsync(100);
    expect(voices()).not.toContain('nn:glados');
    expect(heard()).toEqual(['f1', 'z4', 'n32', 'leader', 'f1', 'z3', 'n41']);
    const menu = new Event('contextmenu', {cancelable: true});
    $('#testV').dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
  });

  it('выбранная раньше GLaDOS без открытия скрыта и сменяется Светиком', async () => {
    await boot({voice: 'nn:glados'}, {});
    expect(localStorage.getItem('lapvoice.glados')).toBeNull();
    expect(voices()).not.toContain('nn:glados');
    expect($('#rateGl').hidden).toBe(true);     // подсказка про темп не выдаёт секрет
    expect(sel('#voice').value).toBe('nn:svetlana');
    expect(JSON.parse(localStorage.getItem('lapvoice.v1') ?? '{}').voice).toBe('nn:svetlana');
  });

  it('открытая GLaDOS остаётся в списке; повторный выбор — приветствие; сброс секрета возвращает Светика', async () => {
    await boot({voice: 'nn:glados'}, {store: {'lapvoice.glados': '1'}});
    expect(sel('#voice').value).toBe('nn:glados');
    const v = sel('#voice');
    v.value = 'nn:dmitry'; v.dispatchEvent(new Event('change'));
    await vi.advanceTimersByTimeAsync(3000);
    played.length = 0;
    v.value = 'nn:glados'; v.dispatchEvent(new Event('change'));
    await vi.advanceTimersByTimeAsync(3000);
    expect(heard()).toHaveLength(1);
    expect(heard()[0]).toMatch(/^(hi_glados[1-4]|gl_back[1-3])$/);
    expect($('#tauntRow').hidden).toBe(false);
    expect($('#rateGl').hidden).toBe(false);
    $('#unlockReset').click();
    expect($('#rateGl').hidden).toBe(true);
    expect(voices()).not.toContain('nn:glados');
    expect(sel('#voice').value).toBe('nn:svetlana');
    expect(localStorage.getItem('lapvoice.glados')).toBeNull();
    expect(JSON.parse(localStorage.getItem('lapvoice.v1') ?? '{}').voice).toBe('nn:svetlana');
    expect($('#tauntRow').hidden).toBe(true);
  });

  it('темп: ускоряются только числа, у GLaDOS не быстрее 1.15×', async () => {
    await boot({voice: 'nn:svetlana', rate: 1.5}, {});
    expect($('#rate [data-v="1.5"]').getAttribute('aria-checked')).toBe('true');
    played.length = 0;
    $('#testV').click();
    await vi.advanceTimersByTimeAsync(1000);
    expect(played).toHaveLength(7);                       // одна, ноль четыре, тридцать два, лидер, одна, ноль три, сорок один
    expect(heard()).toEqual(['leader']);                  // числа ускорены (другая длина звука), слово — как записано
    await boot({voice: 'nn:glados', rate: 1.5}, {store: {'lapvoice.glados': '1'}});
    expect(($('#rate [data-v="1.5"]') as HTMLButtonElement).disabled).toBe(true);
    expect(($('#rate [data-v="1.3"]') as HTMLButtonElement).disabled).toBe(true);
    expect($('#rate [data-v="1.15"]').getAttribute('aria-checked')).toBe('true');
    const v = sel('#voice'); v.value = 'nn:dmitry'; v.dispatchEvent(new Event('change'));
    expect(($('#rate [data-v="1.5"]') as HTMLButtonElement).disabled).toBe(false);
    expect($('#rate [data-v="1.5"]').getAttribute('aria-checked')).toBe('true');
  }, 120000);   // фоновый расчёт ускоренных чисел; под Stryker в разы медленнее

  it('вид: вкладки или одна страница; подсказка о кнопке — только при первом запуске', async () => {
    await boot({num: '7', simPlan: '3*30'}, {});
    expect($('#layoutTip').hidden).toBe(false);
    $('#layoutTipOk').click();
    expect($('#layoutTip').hidden).toBe(true);
    expect(localStorage.getItem('lapvoice.tipLayout')).toBe('1');
    expect(tab()).toBe('#tabRun');
    $('#test').click();
    await vi.advanceTimersByTimeAsync(2500);
    $('#layoutBtn').click();
    expect(localStorage.getItem('lapvoice.layout')).toBe('one');
    expect(document.documentElement.classList.contains('one')).toBe(true);
    expect(tab()).toBe('#tabRun,#tabBoard,#tabSet');       // всё подряд на одной странице
    expect($('#layoutBtn').getAttribute('aria-pressed')).toBe('true');
    expect($('#boardBody tr.me').textContent).toContain('Ты');
    $('#navSet').click();                                 // кнопки вкладок здесь только прокручивают
    expect(tab()).toBe('#tabRun,#tabBoard,#tabSet');
    expect($('#testTxt').textContent).toBe('Остановить симуляцию');
    await boot({}, {store: {'lapvoice.layout': 'one', 'lapvoice.tipLayout': '1'}});
    expect(tab()).toBe('#tabRun,#tabBoard,#tabSet');
    expect($('#layoutTip').hidden).toBe(true);
    $('#layoutBtn').click();
    expect(localStorage.getItem('lapvoice.layout')).toBeNull();
    expect(tab()).toBe('#tabRun');
    expect(document.documentElement.classList.contains('one')).toBe(false);
  });

  it('подсказка закрывается и нажатием на саму кнопку вида', async () => {
    await boot({}, {});
    $('#layoutBtn').click();
    expect($('#layoutTip').hidden).toBe(true);
    expect(localStorage.getItem('lapvoice.tipLayout')).toBe('1');
  });

  it('настройки: переключатели, сегменты, «когда говорить лидера» скрыт при «не говорить»', async () => {
    await boot({rep: 2, sayGap: false, leaderMode: 'p1best'}, {});
    expect($('#rep [data-v="2"]').getAttribute('aria-checked')).toBe('true');
    $('#rep [data-v="3"]').click();
    $('#sayGap').click();
    expect($('#sayGap').getAttribute('aria-checked')).toBe('true');
    expect($('#leaderWhenRow').hidden).toBe(false);
    const lm = sel('#leaderMode'); lm.value = 'off'; lm.dispatchEvent(new Event('change'));
    expect($('#leaderWhenRow').hidden).toBe(true);
    $('#keep [data-v="1"]').click();
    expect(JSON.parse(localStorage.getItem('lapvoice.v1') ?? '{}')).toMatchObject({rep: 3, sayGap: true, leaderMode: 'off', keep: 1});
    expect($('#rep [data-v="3"]').getAttribute('aria-checked')).toBe('true');
    expect($('#ver').textContent).toMatch(/^Сборка /);
    expect($('#dev').hidden).toBe(true);                // «Для разработчика» скрыт
    for(let i = 0; i < 3; i++) $('#ver').click();
    await vi.advanceTimersByTimeAsync(1500);              // пауза — счёт заново
    for(let i = 0; i < 6; i++){ $('#ver').click(); await vi.advanceTimersByTimeAsync(200); }
    expect($('#ver').textContent).toBe('Ещё 1 нажатие');
    expect($('#dev').hidden).toBe(true);
    $('#ver').click();
    expect($('#dev').hidden).toBe(false);
    expect(localStorage.getItem('lapvoice.dev')).toBe('1');
    $('#devHide').click();
    expect($('#dev').hidden).toBe(true);
    expect(localStorage.getItem('lapvoice.dev')).toBeNull();
  });
});

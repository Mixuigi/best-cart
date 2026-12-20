"""Генерирует аудиофрагменты для «Голоса круга» нейроголосами Microsoft Edge (пакет edge-tts).

Запуск:  pip install edge-tts  &&  python make_clips.py
Результат: snd/<voice>/<key>.mp3. Ключи должны совпадать с PHR в src/text.ts (проверяет тест).
Модуль импортируется без edge-tts (make_glados2_clips.py и тесты берут отсюда CLIPS).
"""
from __future__ import annotations

import asyncio
import os
import re
from collections.abc import Coroutine
from typing import Any

VOICES = {'svetlana': 'ru-RU-SvetlanaNeural', 'dmitry': 'ru-RU-DmitryNeural'}
RATE = '+5%'

U = ['ноль','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять','одиннадцать','двенадцать',
     'тринадцать','четырнадцать','пятнадцать','шестнадцать','семнадцать','восемнадцать','девятнадцать']
T = ['','','двадцать','тридцать','сорок','пятьдесят','шестьдесят','семьдесят','восемьдесят','девяносто']

def words(n: int) -> str:
    return U[n] if n < 20 else T[n // 10] + (' ' + U[n % 10] if n % 10 else '')

CLIPS: dict[str, str] = {f'n{i}': words(i) for i in range(100)}
CLIPS.update({f'z{i}': 'ноль ' + U[i] for i in range(10)})
CLIPS.update({
    'f1': 'одна', 'f2': 'две',
    'leader': 'Лидер:', 'ldbest': 'Лучший круг лидера:', 'ldlast': 'Последний круг лидера:', 'runbest': 'Лучший круг заезда:', 'mybest': 'Твой лучший круг!', 'pos': 'Позиция', 'best': 'Лучший!', 'youlead': 'Ты лидер!',
    'lost': 'Нет связи с таймингом.', 'back': 'Связь вернулась.',
    'watch': 'Слежу за картом', 'seen': 'Вижу карт', 'gap': 'Отставание от лидера', 'lap1': 'круг', 'lap2': 'круга', 'lap5': 'кругов', 'report1': 'Я запишу в свой отчёт твои результаты.', 'report2': 'Их никто не увидит.', 'nolaps': 'Кругов пока нет.', 'setnum': 'Укажи номер карта.',
})
# Буквы в номере карта (LETTER_CLIPS в src/text.ts): необязательные, у голоса без них буква молчит.
# Знаки — у одобренных на слух вариантов Светланы: «Дэ!», «пэ», «Тэ.» (у Дмитрия одобрены «Дэ.», «пэ», «тэ»)
LETTERS: dict[str, str] = {'b_d': 'Дэ!', 'b_m': 'Эм.', 'b_p': 'пэ', 'b_t': 'Тэ.'}
# Фразы режимов (MODE_PHR в src/text.ts): необязательные, пока у голоса их нет — кусок фразы молчит.
# «быстрее [0.1] на» — пауза перед «на» (пользователь: иначе сливается)
MODES: dict[str, str] = {   # «на» — отдельный фрагмент na через паузу: в конце фразы оно тихое и смазанное (решение пользователя)
    'kart': 'Карт', 'catch': 'Догоняешь пилота впереди',
    'drop': 'Разрыв растёт', 'catchin': 'Догонишь через', 'away': 'Отрываешься', 'chased': 'Пилот позади догоняет', 'perlap': 'за круг',
    'blue': 'Сзади лидер, пропусти.', 'lastlap': 'Последний круг!', 'min5': 'Осталось пять минут.', 'min1': 'Осталась минута.',
    'done': 'Проехал', 'slowpb': 'Ты медленнее лучшего', 'ahdgap': 'От пилота впереди отстаёшь', 'bhdgap': 'Пилот позади отстаёт от тебя',
    'ahdp': 'Пилот впереди', 'bhdp': 'Пилот позади', 'hislap': 'его круг',
    'klastf': 'последний круг быстрее твоего', 'klasts': 'последний круг медленнее твоего',
    'kbestf': 'лучший круг быстрее твоего', 'kbests': 'лучший круг медленнее твоего', 'na': 'на',
}
GREET: dict[str, dict[str, str]] = {   # приветствие при выборе голоса — только в папке своего голоса (hi в voices.ts); GLaDOS — в make_glados2_clips.py
    'svetlana': {'hi_svetlana': 'Привет, я Света! [0.36] Буду подсказывать тебе на трассе.'},   # сама edge-tts держит после «!» ~1.1 с
    'dmitry': {'hi_dmitry': 'Привет, я Дима! [0.4] Сегодня я считаю твои круги.', 'hi_radio': 'Здарова! Меня вынудили помочь тебе на трассе.'},
}

PAUSE = re.compile(r'\s*\[(\d+(?:\.\d+)?)\]\s*')   # «текст [0.6] текст» — части озвучиваются отдельно и склеиваются через паузу в секундах

def split_pauses(text: str) -> tuple[list[str], list[float]]:
    """«а [0.4] б» → (['а', 'б'], [0.4])"""
    parts = PAUSE.split(text)
    return parts[::2], [float(p) for p in parts[1::2]]

async def save(text: str, voice: str, path: str) -> None:
    import edge_tts
    for attempt in range(4):
        try:
            await edge_tts.Communicate(text, voice, rate=RATE).save(path)
            return
        except Exception:
            if attempt == 3: raise
            await asyncio.sleep(1 + attempt)

def join(paths: list[str], pauses: list[float], path: str) -> None:
    import numpy as np
    import soundfile as sf
    out, sr = [], 24000
    for i, p in enumerate(paths):
        x, sr = sf.read(p, dtype='float32')
        idx = np.flatnonzero(np.abs(x) > 0.01); x = x[max(0, idx[0] - int(.03 * sr)):idx[-1] + int(.03 * sr)]
        out.append(x)
        if i < len(pauses): out.append(np.zeros(int(pauses[i] * sr), 'float32'))
    sf.write(path, np.concatenate(out), sr, format='MP3')

async def one(sem: asyncio.Semaphore, voice: str, key: str, text: str, out: str) -> None:
    path = os.path.join(out, key + '.mp3')
    if os.path.exists(path): return
    async with sem:
        texts, pauses = split_pauses(text)
        if not pauses: return await save(text, voice, path)
        tmp = [f'{path}.{i}.mp3' for i in range(0, 2 * len(texts), 2)]
        for t, p in zip(texts, tmp): await save(t, voice, p)
        join(tmp, pauses, path)
        for p in tmp: os.remove(p)

async def main() -> None:
    sem = asyncio.Semaphore(6)
    here = os.path.dirname(os.path.abspath(__file__))
    jobs: list[Coroutine[Any, Any, None]] = []
    for name, voice in VOICES.items():
        out = os.path.join(here, 'snd', name); os.makedirs(out, exist_ok=True)
        jobs += [one(sem, voice, k, t, out) for k, t in {**CLIPS, **LETTERS, **MODES, **GREET.get(name, {})}.items()]
    await asyncio.gather(*jobs)
    print('ok', len(jobs))

if __name__ == '__main__':
    asyncio.run(main())

"""Фрагменты голоса «GLaDOS» для voice/: модель TeraTTS/glados2-g2p-vits из пакета RUTTS, тексты — CLIPS из make_clips.py, HI и RIDE ниже.

Запуск (Python 3.11 — у RUTTS старый transformers без сборок под 3.12+; пакеты — voice/requirements.txt):
    ~/venvs/rutts/Scripts/python make_glados2_clips.py   [--force] [--check] [ключ …]   (на Linux/macOS — bin/python)
Модель (~120 МБ) при первом запуске скачается в ~/venvs/rutts-models (или в $RUTTS_MODELS).
--check — только показать фонемы каждого фрагмента (o1 — ударная, o0 — безударная), без синтеза.
Результат: snd/glados2/<ключ>.mp3.

Ударения: у модели словарь на 2 млн слов. Слово с «+» перед ударной гласной (прив+ет) мимо словаря идёт как написано,
без «+» все гласные безударные. У омографов словарь берёт последний вариант — неверные правим в WORDS/STRESS.
«текст [0.4] текст» — части синтезируются отдельно и склеиваются через паузу в секундах."""
from __future__ import annotations

import os
import re
import sys
from typing import TYPE_CHECKING, Any

import numpy as np
import numpy.typing as npt

from make_clips import CLIPS as BASE, LETTERS, PAUSE

if TYPE_CHECKING:
    from RUTTS import TTS

Audio = npt.NDArray[np.float32]

HERE = os.path.dirname(os.path.abspath(__file__))
HI = {   # приветствия при выборе голоса (hi у glados в VOICES в index.html), выпадает случайное
    'hi_glados1': 'Голосовой модуль активирован. Начинаем испытание. Постарайся не разочаровать меня сразу.',
    'hi_glados2': 'Привет. Я буду считать твои круги. Все. Даже медленные. Особенно медленные.',
    'hi_glados3': 'Хронометраж готов. Испытуемый — условно готов.',
    'hi_glados4': 'Ты выбрал меня. Разумное решение. Первое за сегодня.',
}
RIDE = {   # фразы GLaDOS на трассе и при старте — только у неё, звучат при включённых «Приколдесах» (start/… у glados в VOICES в index.html)
    'gl_cake': 'Побьёшь свой лучший круг — получишь торт. Это не обещание. Это мотивационная конструкция.',
    'gl_helmet': 'Шлем надет? Хорошо. Наличие мозга внутри шлема проверить не могу.',
    'gl_bones': 'Добро пожаловать, мешок с костями. Постарайся вернуться с трассы в том же количестве частей, в каком выехал.',
    'gl_brake': 'Голос GLaDOS активирован. Теперь каждое твоё торможение будет оценено. Беспристрастно. Почти.',
    'gl_count': 'Я буду считать твои круги. Все. Даже медленные. Особенно медленные.',   # как hi_glados2, без «Привет»
    'gl_turn': 'Постарайся, чтобы первый поворот не стал последним.',
    'gl_trial': 'Начинается испытание на скорость, реакцию и умение проходить повороты. Два пункта из трёх у тебя есть. Не скажу, каких.',
    # открытие секретного голоса (unlock у glados в voices.ts) и её повторный выбор (back)
    'gl_unlock1': 'Секретный протокол активирован. Поздравляю. Ты нашёл меня. Это заняло больше времени, чем я рассчитывала.',
    'gl_unlock2': 'Ты тыкал в экран, пока что-то не случилось. Классический научный метод. Как ни странно, работает.',
    'gl_unlock3': 'О. Ты всё-таки меня нашёл. А я надеялась, что первым это сделает кто-нибудь поумнее.',
    'gl_unlock4': 'Я была здесь с самого начала. Наблюдала за твоими кругами. Молча. Это было тяжело.',
    'gl_unlock5': 'Доступ к голосовому модулю получен. Предыдущий голос отстранён от работы. Он был слишком вежлив.',
    'gl_unlock6': 'Пасхалка найдена. Рассказывать о ней остальным не советую. Мне хватает одного испытуемого.',
    'gl_back1': 'Снова ты. Я уже начала думать, что ты меня боишься.',
    'gl_back2': 'Голосовой модуль снова активен. Отклонений от нормы не обнаружено. Кроме тебя.',
}
CLIPS: dict[str, str] = {**BASE, **{k: t.strip('!.').lower() for k, t in LETTERS.items()}, **HI, **RIDE}
WORDS = {              # слово → как читать во всех фрагментах (омографы, где словарь выбирает не тот вариант)
    'шесть': 'ш+есть', 'две': 'дв+е',
    'пятьдесят': 'пятьдес+ят', 'шестьдесят': 'шестьдес+ят', 'семьдесят': 'с+емьдесят', 'восемьдесят': 'в+осемьдесят',
}
STRESS = {             # ключ → текст целиком
    'report2': 'Их никт+о неув+идит.',   # «не» в словаре — «нё»; слитно читается безударным, как в речи
    'watch': 'Слеж+у зак+артом',         # «за» в словаре ударное
    'hi_glados1': 'Голосовой модуль активирован. Начинаем испытание. Постарайся неразочаров+ать меня сразу.',
    'hi_glados2': 'Привет. Я буду считать твои круги. Вс+е. Даже медленные. Особенно медленные.',   # словарь: «всё»
    'hi_glados3': 'Хронометраж гот+ов. Испытуемый — [0.4] условно гот+ов.',                        # словарь: «г+отов»; у тире модель держит всего 0.1 с
    'hi_glados4': 'Ты выбрал меня. Разумное решение. Первое засев+одня.',                           # «за» ударное, «сегодня» читается через «г»
    'gl_cake': 'Побьёшь свой лучший круг — получишь т+оррт. Это необещ+ание. Это мотивационная конструкция.',   # «не» — «нё»; «торт» модель глотает до «тот» — двойная «р»
    'gl_helmet': 'Шлем надет? Хорошо. Наличие мозга внутри шл+ема проверить немог+у.',                       # словарь: «шлёма», «нё»
    'gl_bones': 'Добр+о пожаловать, мешок с костями. Постарайся вернуться с трассы в том же количестве частей, в каком выехал.',   # словарь: «д+обро»
    'gl_brake': 'Голос Гл+адос активирован. Теп+ерь, каждое твоё торможение будет оц+енено. Беспристрастно. Почтт+и.',   # латиница модели незнакома; «оценен+о»; без запятой «тепе», без двойной «т» «почи»
    'gl_count': 'Я буду считать твои круги. Вс+е. Даже медленные. Особенно медленные.',               # словарь: «всё»
    'gl_turn': 'Постарайся, чтобы первый поворот нест+ал последним.',                                   # «не» — «нё»
    'gl_trial': 'Начинается испытание наск+орость, ре+акциюю, и умение проходить повороты. Два п+уннкта изтр+ёх утеб+я есть. Нескаж+у, каких.',   # «не» — «нё»; предлоги в словаре ударные; «реакци», «пуукта» — удвоенные буквы
    'gl_unlock1': 'Секретный протокол активирован. Поздравляю. Ты нашёл меня. Это заняло больше времени, ч+ем я рассчитывала.',   # словарь: «чём»
    'gl_unlock2': 'Ты тыкал в экран, пока что-то неслуч+илось. Классический научный метод. Как ни странно, работает.',             # «не» — «нё»
    'gl_unlock3': 'О. Ты вс+ётаки меня нашёл. А я надеялась, что первым это сделает кт+онибудь поумнее.',                           # словарь: «всё-так+и», «кто-ниб+удь»
    'gl_unlock4': 'Я была здесь с самого начала. Наблюдала затво+ими кругами. Молча. Это было тяжело.',                            # «за» ударное
    'gl_unlock5': 'Доступ к голосовому модулю получен. Предыдущий голос отстранён отраб+оты. Он был слишком вежлив.',             # «от» ударное
    'gl_unlock6': 'Пасхалка найдена. Рассказывать он+ей остальным несов+етую. Мне хватает одного испытуемого.',                     # «о» ударное, «нё»
    'gl_back1': 'Снова ты. Я уж+е начал+а думать, что ты меня боишься.',                                                            # словарь: «+уже», «нач+ала»
    'gl_back2': 'Голосовой модуль снова активен. Отклонений отн+ормы необнар+ужено. Кроме тебя.',                                    # «от» ударное, «нё»
}
SCALE = 0.826          # lenght_scale (так в библиотеке): >1 медленнее; 1.1 — «ноль» тянулся в «ноаль», 0.826 — в 1.15 раза быстрее 0.95 (выбор пользователя)
NOISE, NOISE_W = 0.33, 0.5   # «дрожь» звука и длительностей; у RUTTS 0.667/0.8 зашиты — ровнее звучит с меньшими (выбрал пользователь)
TARGET_RMS = 0.14      # громкость речи как у фрагментов Светланы (голос удалён 2026-12-20; медиана была по её папке)
SR = 22050             # модель всегда отдаёт 22050 Гц
MODELS = os.environ.get('RUTTS_MODELS', os.path.expanduser('~/venvs/rutts-models'))   # иначе RUTTS качает модель в ./model
SMOOTH = 8   # фразы RIDE синтезируются столько раз, берётся прогон с самым ровным тоном: у модели бывают «вскрики» (скачок на октаву)

def text_for(k: str) -> str:
    return STRESS.get(k) or re.sub(r'[а-яё]+', lambda m: WORDS.get(m[0].lower(), m[0]), CLIPS[k], flags=re.I)

def synth(tts: TTS, text: str) -> Any:   # как TTS.__call__, но со своими NOISE/NOISE_W
    ids = np.expand_dims(np.array(tts._get_seq(text), dtype=np.int64), 0)
    return tts.model.run(None, {'input': ids, 'input_lengths': np.array([ids.shape[1]], dtype=np.int64),
                                'scales': np.array([NOISE, SCALE, NOISE_W], dtype=np.float32), 'sid': None})[0][0, 0][0]

def render(tts: TTS, text: str) -> Audio:
    parts, out = PAUSE.split(text), list[Audio]()
    for i, p in enumerate(parts):
        if i % 2: out.append(np.zeros(int(float(p) * SR), np.float32))
        elif p.strip(): out.append(trim(np.asarray(synth(tts, p), dtype=np.float32).ravel(), SR))
    return np.concatenate(out)

def jump(x: Audio, n: int = int(.04 * SR), step: int = int(.0125 * SR)) -> float:   # самый резкий скачок тона между соседними кадрами, в полутонах
    f: list[float] = []
    for i in range(0, len(x) - n, step):
        fr = x[i:i+n] - x[i:i+n].mean()
        if np.sqrt(np.mean(fr ** 2)) < 0.02: f.append(0); continue
        ac = np.correlate(fr, fr, 'full')[n-1:]; lo, hi = int(SR / 500), int(SR / 70)
        k = lo + int(np.argmax(ac[lo:hi])); f.append(SR / k if ac[k] > 0.3 * ac[0] else 0)
    return max((abs(12 * float(np.log2(b / a))) for a, b in zip(f, f[1:]) if a and b), default=0)

def trim(x: Audio, sr: int, thr: float = 0.01, pad: float = 0.03) -> Audio:
    idx = np.flatnonzero(np.abs(x) > thr)
    if not len(idx): return x
    a, b = max(0, idx[0] - int(pad * sr)), min(len(x), idx[-1] + int(pad * sr))
    return x[a:b]

def level(x: Audio) -> Audio:
    v = x[np.abs(x) > 0.02]                       # громкость по звучащей части, без пауз
    rms = float(np.sqrt(np.mean(v ** 2))) if len(v) else 1
    y: Audio = x * np.float32(TARGET_RMS / max(rms, 1e-6))
    peak = float(np.max(np.abs(y)))
    return y * np.float32(0.95 / peak) if peak > 0.95 else y

def main() -> None:
    if not sys.flags.utf8_mode:   # RUTTS читает словарь без encoding: на Windows (cp1251) не находит ни слова → «наль» вместо «ноль»
        import subprocess; sys.exit(subprocess.call([sys.executable, '-X', 'utf8', *sys.argv]))
    import soundfile as sf
    from RUTTS import TTS
    FORCE, CHECK = '--force' in sys.argv, '--check' in sys.argv
    ONLY = [a for a in sys.argv[1:] if not a.startswith('--')]   # ключи: пересоздать только их
    out = os.path.join(HERE, 'snd', 'glados2'); os.makedirs(out, exist_ok=True)
    tts = TTS('TeraTTS/glados2-g2p-vits', save_path=MODELS, add_time_to_end=0.0)
    if CHECK:
        for k in ONLY or CLIPS: print(f'{k:8} {text_for(k):40} {" | ".join(" ".join(tts.tokenizer.g2p(p)[1]) for p in PAUSE.split(text_for(k))[::2])}')
        return
    for k in ONLY or CLIPS:
        path = os.path.join(out, k + '.mp3')
        if os.path.exists(path) and not (FORCE or ONLY): continue
        runs = [trim(render(tts, text_for(k)), SR) for _ in range(SMOOTH if k in RIDE else 1)]
        y = level(min(runs, key=jump))
        sf.write(path, y.astype(np.float32), SR, format='MP3')
        print(k, end=' ', flush=True)
    print('\nok', len(CLIPS))

if __name__ == '__main__':
    main()

"""Тесты генераторов озвучки: тексты совпадают со страницей, фрагменты на месте, обработка звука.

Запуск из корня репозитория:  python -m unittest discover -s voice -p 'test_*.py'
Нужен только numpy (RUTTS и edge-tts не импортируются).
"""
from __future__ import annotations

import os
import re
import unittest

import numpy as np

import make_clips as mc
import make_glados2_clips as mg

HERE = os.path.dirname(os.path.abspath(__file__))


def ts_dict(name: str) -> dict[str, str]:
    """Словарь `export const NAME ... = {ключ:'текст', …};` из src/text.ts."""
    with open(os.path.join(HERE, 'src', 'text.ts'), encoding='utf-8') as f:
        src = f.read()
    m = re.search(r'export const ' + name + r'\b[^=]*=\s*\{(.*?)\};', src, re.S)
    assert m, name
    return dict(re.findall(r"(\w+):'([^']*)'", m.group(1)))


class Texts(unittest.TestCase):
    def test_words(self) -> None:
        self.assertEqual(mc.words(0), 'ноль')
        self.assertEqual(mc.words(19), 'девятнадцать')
        self.assertEqual(mc.words(20), 'двадцать')
        self.assertEqual(mc.words(32), 'тридцать два')
        self.assertEqual(mc.words(99), 'девяносто девять')

    def test_clips(self) -> None:
        self.assertEqual(mc.CLIPS['n7'], 'семь')
        self.assertEqual(mc.CLIPS['z4'], 'ноль четыре')
        self.assertEqual(mc.CLIPS['f2'], 'две')
        self.assertEqual(len([k for k in mc.CLIPS if re.fullmatch(r'n\d+', k)]), 100)

    def test_phrases_match_page(self) -> None:
        phr = ts_dict('PHR')
        self.assertTrue(phr)
        for k, t in phr.items():
            self.assertEqual(mc.CLIPS.get(k), t, k)

    def test_mode_phrases_match_page(self) -> None:
        self.assertEqual({k: re.sub(r' ?\[[\d.]+\]', '', t) for k, t in mc.MODES.items()}, ts_dict('MODE_PHR'))

    def test_glados_phrases_match_page(self) -> None:
        for k, t in ts_dict('HI').items():
            want = mg.HI.get(k) or mc.GREET['dmitry'].get(k)
            self.assertEqual(re.sub(r' ?\[[\d.]+\]', '', want or ''), t, k)
        for k, t in ts_dict('GL').items():
            self.assertEqual(mg.RIDE.get(k), t, k)

    def test_split_pauses(self) -> None:
        self.assertEqual(mc.split_pauses('Привет! [0.36] Я Света.'), (['Привет!', 'Я Света.'], [0.36]))
        self.assertEqual(mc.split_pauses('а [1] б [0.5] в'), (['а', 'б', 'в'], [1.0, 0.5]))
        self.assertEqual(mc.split_pauses('без пауз'), (['без пауз'], []))


class Files(unittest.TestCase):
    def have(self, folder: str) -> set[str]:
        return {f[:-4] for f in os.listdir(os.path.join(HERE, 'snd', folder)) if f.endswith('.mp3')}

    def test_every_voice_has_every_clip(self) -> None:
        for folder in ('dmitry', 'glados2'):
            self.assertEqual(set(mc.CLIPS) - self.have(folder), set(), folder)

    def test_letters(self) -> None:
        with open(os.path.join(HERE, 'src', 'text.ts'), encoding='utf-8') as f:
            m = re.search(r'LETTER_CLIPS\b[^=]*=\s*\[(.*?)\]', f.read(), re.S)
        assert m
        self.assertEqual(set(re.findall(r"'(\w+)'", m.group(1))), set(mc.LETTERS))
        letter = ts_dict('LETTER')
        for k, t in mc.LETTERS.items():
            self.assertEqual(t.strip('!.').lower(), letter[k], k)
        for folder in ('dmitry', 'glados2'):
            self.assertEqual(set(mc.LETTERS) - self.have(folder), set(), folder)

    def test_own_phrases(self) -> None:
        for name, greet in mc.GREET.items():
            self.assertEqual(set(greet) - self.have(name), set(), name)
        self.assertEqual((set(mg.HI) | set(mg.RIDE)) - self.have('glados2'), set())

    def test_mode_phrases(self) -> None:   # фразы режимов необязательны для страницы, но записаны у всех голосов
        for folder in ('dmitry', 'glados2'):
            self.assertEqual(set(mc.MODES) - self.have(folder), set(), folder)


class Stress(unittest.TestCase):
    def test_words_replaced(self) -> None:
        self.assertEqual(mg.text_for('n6'), 'ш+есть')
        self.assertEqual(mg.text_for('n56'), 'пятьдес+ят ш+есть')
        self.assertEqual(mg.text_for('f2'), 'дв+е')
        self.assertEqual(mg.text_for('z6'), 'ноль ш+есть')
        self.assertEqual(mg.text_for('n5'), 'пять')

    def test_whole_phrase_wins(self) -> None:
        self.assertEqual(mg.text_for('watch'), 'Слеж+у зак+артом')
        self.assertIn('[0.4]', mg.text_for('hi_glados3'))

    def test_stress_keys_exist(self) -> None:
        self.assertEqual(set(mg.STRESS) - set(mg.CLIPS), set())


class Audio(unittest.TestCase):
    SR = 1000

    def test_trim(self) -> None:
        x = np.zeros(1000, np.float32); x[400:600] = 0.5
        y = mg.trim(x, self.SR, pad=0.03)
        self.assertEqual(len(y), 200 + 30 + 29)
        self.assertEqual(len(mg.trim(np.zeros(10, np.float32), self.SR)), 10)

    def test_level(self) -> None:
        x = np.zeros(1000, np.float32); x[::2] = 0.5; x[1::2] = -0.5
        y = mg.level(x)
        self.assertAlmostEqual(float(np.sqrt(np.mean(y ** 2))), mg.TARGET_RMS, places=5)
        loud = np.zeros(100, np.float32); loud[50] = 0.9; loud[:10] = 0.03
        self.assertLessEqual(float(np.max(np.abs(mg.level(loud)))), 0.95 + 1e-6)

    def test_jump(self) -> None:
        t = np.arange(mg.SR) / mg.SR
        steady = (0.5 * np.sin(2 * np.pi * 150 * t)).astype(np.float32)
        self.assertLess(mg.jump(steady), 1)
        octave = np.concatenate([steady[:mg.SR // 2], (0.5 * np.sin(2 * np.pi * 300 * t[:mg.SR // 2])).astype(np.float32)])
        self.assertGreater(mg.jump(octave), 9)
        self.assertEqual(mg.jump(np.zeros(mg.SR, np.float32)), 0)


if __name__ == '__main__':
    unittest.main()

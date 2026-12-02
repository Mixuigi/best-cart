/* ---------- Голоса ---------- */
// clips — папка фрагментов в snd/ (генерирует make_clips.py), fx — обработка при воспроизведении,
// hi — приветствия при выборе голоса, start — фраза после «Слежу за картом» при СТАРТ (только с «Приколдесами»);
// фрагменты hi/start лежат только в папке своего голоса, из нескольких выпадает случайный, тот же два раза подряд — нет
// secret — голос скрыт в списке, пока не открыт (новый интерфейс), unlock — необязательный фрагмент фразы открытия
export interface VoiceDef { name: string; clips: string; fx?: 'radio'; taunts?: boolean; hi?: readonly string[]; start?: readonly string[]; secret?: boolean; unlock?: string }
export const VOICES: Readonly<Record<string, VoiceDef>> = {
  svetlana: {name:'Светик', clips:'svetlana', hi:['hi_svetlana']},
  dmitry:   {name:'Димка', clips:'dmitry', hi:['hi_dmitry']},
  radio:    {name:'Гоночный инженер', clips:'dmitry', fx:'radio', hi:['hi_radio']},
  glados:   {name:'GLaDOS', clips:'glados2', taunts:true, secret:true, unlock:'gl_unlock', hi:['hi_glados1', 'hi_glados2', 'hi_glados3', 'hi_glados4'],
            start:['gl_helmet', 'gl_bones', 'gl_count', 'gl_turn', 'gl_trial']},   // модель TeraTTS/glados2-g2p-vits (RUTTS), make_glados2_clips.py
};

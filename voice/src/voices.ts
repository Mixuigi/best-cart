/* ---------- Голоса ---------- */
// clips — папка фрагментов в snd/ (генерирует make_clips.py), fx — обработка при воспроизведении,
// hi — приветствия при выборе голоса, start — фраза после «Слежу за картом» при СТАРТ (только с «Приколдесами»);
// фрагменты hi/start лежат только в папке своего голоса, из нескольких выпадает случайный, тот же два раза подряд — нет
// secret — голос скрыт в списке, пока его не открыли; unlock — фразы открытия, back — добавка к приветствиям при повторном выборе.
// Фрагменты unlock/back необязательные: нет файла — звучит обычное приветствие
export interface VoiceDef { name: string; clips: string; fx?: 'radio'; taunts?: boolean; hi?: readonly string[]; start?: readonly string[]; secret?: boolean; unlock?: readonly string[]; back?: readonly string[]; maxRate?: number }
export const VOICES: Readonly<Record<string, VoiceDef>> = {
  svetlana: {name:'Светик', clips:'svetlana', hi:['hi_svetlana']},
  dmitry:   {name:'Димка', clips:'dmitry', hi:['hi_dmitry']},
  radio:    {name:'Гоночный инженер', clips:'dmitry', fx:'radio', hi:['hi_radio']},
  glados:   {name:'GLaDOS', clips:'glados2', taunts:true, secret:true, maxRate:1.15,  // быстрее звучит хуже (выбор пользователя на слух)
           
            unlock:['gl_unlock1', 'gl_unlock2', 'gl_unlock3', 'gl_unlock4', 'gl_unlock5', 'gl_unlock6'], back:['gl_back1', 'gl_back2'], hi:['hi_glados1', 'hi_glados2', 'hi_glados3', 'hi_glados4'],
            start:['gl_helmet', 'gl_bones', 'gl_count', 'gl_turn', 'gl_trial']},   // модель TeraTTS/glados2-g2p-vits (RUTTS), make_glados2_clips.py
};

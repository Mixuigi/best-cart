// План симулятора: «13*10» — 10 кругов на 13-м месте, «x» — круг без связи, «r» — переподключение без пропуска.
// Возвращает список шагов или непонятое слово.
export type PlanStep = string;   // номер позиции, 'x' или 'r'
export function parsePlan(s: string | null | undefined): PlanStep[] | string {
  const out: PlanStep[] = [];
  for(const w of String(s || '').trim().split(/[\s,;]+/).filter(Boolean)){
    const m = /^(\d+|x|r)(?:\*(\d+))?$/i.exec(w);
    const tok = m?.[1]; if(!m || !tok) return w;
    for(let i = 0; i < (m[2] ? +m[2] : 1); i++) out.push(tok.toLowerCase());
  }
  return out;
}

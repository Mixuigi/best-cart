/* Ускорение речи без смены высоты тона (WSOLA): кадры по 30 мс с перекрытием, каждый следующий кадр берётся
   из входа около «номинального» места там, где он лучше всего продолжает предыдущий, — без щелчков и «бурундука».
   playbackRate так не умеет: вместе со скоростью поднимает тон. */
export function stretch(x: Float32Array, rate: number, sr: number): Float32Array<ArrayBuffer> {
  if(!(rate > 0) || Math.abs(rate - 1) < 1e-3 || x.length < 2) return new Float32Array(x);
  const N = Math.max(16, Math.round(0.03 * sr)), Hs = N >> 1, Ha = Hs * rate, delta = Math.round(0.008 * sr), step = 4;
  const outLen = Math.max(1, Math.round(x.length / rate));
  const out = new Float32Array(outLen + N), norm = new Float32Array(outLen + N), w = new Float32Array(N);
  for(let i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
  const at = (i: number): number => i >= 0 && i < x.length ? x[i] ?? 0 : 0;
  let prev = 0;
  for(let k = 0; k * Hs < outLen; k++){
    const nominal = Math.round(k * Ha);
    let best = nominal;
    if(k > 0){
      const nat = prev + Hs;                 // естественное продолжение прошлого кадра во входе
      const corr = (s: number): number => { let c = 0; for(let i = 0; i < N; i += step) c += at(s + i) * at(nat + i); return c; };
      let bestC = -Infinity;
      const lo = Math.max(0, nominal - delta), hi = nominal + delta;
      for(let s = lo; s <= hi; s += step){ const c = corr(s); if(c > bestC){ bestC = c; best = s; } }   // грубо, потом точно вокруг лучшего
      const c0 = best;
      for(let s = Math.max(lo, c0 - step + 1); s <= Math.min(hi, c0 + step - 1); s++){ if(s === c0) continue; const c = corr(s); if(c > bestC){ bestC = c; best = s; } }
    }
    const o = k * Hs;
    for(let i = 0; i < N; i++){ out[o + i] = (out[o + i] ?? 0) + at(best + i) * (w[i] ?? 0); norm[o + i] = (norm[o + i] ?? 0) + (w[i] ?? 0); }
    prev = best;
  }
  const y = new Float32Array(outLen);
  for(let i = 0; i < outLen; i++){ const n = norm[i] ?? 0; y[i] = n > 1e-3 ? (out[i] ?? 0) / n : 0; }
  return y;
}

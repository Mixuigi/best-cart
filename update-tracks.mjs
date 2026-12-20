// Список трасс из kartchrono.com/tracks.php → TRACKS в voice/src/tracks.ts. Запускает робот .github/workflows/tracks.yml раз в неделю.
// Известные трассы (по поддомену) остаются как были — названия и города там поправлены руками; новые — с сайта,
// trackId — с главной страницы трассы. Пропавшие с сайта — убираются. Сайт ответил странно — ничего не меняем.
import {readFileSync, writeFileSync, appendFileSync} from 'node:fs';

const FILE = 'voice/src/tracks.ts', STAYKI = 'stayki', MIN = 30;
const get = async url => { const r = await fetch(url, {signal: AbortSignal.timeout(30000)}); if(!r.ok) throw new Error(`${url}: ${r.status}`); return r.text(); };
const unesc = s => s.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]*>/g, '').trim();

// «г. Тюмень Улица Пермякова, 50Б» → «Тюмень»; «Республика Татарстан, г. Альметьевск, …» → «Альметьевск»
export function cityOf(loc) {
  const skip = /^(беларусь|россия|рф|казахстан|латвия|литва|республика)(\s|$)|\s(область|обл\.|край|район)$/i;   // \b с кириллицей не работает
  for(const part of loc.split(',').map(p => p.trim())){
    if(!part || skip.test(part)) continue;
    const c = part.replace(/^(г\.|город|пос\.|п\.|д\.)\s*/i, '').split(/\s+(?=улица|ул\.|пр-т|проспект|ш\.|шоссе|тц|трц|д\.)/i)[0].trim();
    if(c) return c;
  }
  return '';
}

const src = readFileSync(FILE, 'utf8');
const a = src.indexOf('export const TRACKS'), start = src.indexOf('[\n', a) + 2, end = src.indexOf('\n];', start);
const old = src.slice(start, end).split('\n').filter(l => l.trim().startsWith('[')).map(l => JSON.parse(l.trim().replace(/,$/, '')));
const bySub = new Map(old.map(t => [t[3], t]));

const page = await get('https://kartchrono.com/tracks.php');
const site = [...page.matchAll(/href='https:\/\/([a-z0-9-]+)\.kartchrono\.com'.*?track_name'>(.*?)<\/div><div class='track_location'>(.*?)<\/div>/gs)]
  .map(([, sub, name, loc]) => ({sub, name: unesc(name), loc: unesc(loc)}));
if(site.length < MIN || !site.some(t => t.sub === STAYKI)) throw new Error(`странный ответ tracks.php: ${site.length} трасс`);

const out = [], added = [], failed = [];
for(const t of site){
  const known = bySub.get(t.sub);
  if(known){ out.push(known); continue; }
  try{
    const id = (await get(`https://${t.sub}.kartchrono.com/`)).match(/trackId\W{0,4}([0-9a-f]{32})/)?.[1];
    if(!id){ failed.push(t.sub); continue; }
    const row = [id, t.name, cityOf(t.loc), t.sub];
    out.push(row); added.push(row);
  }catch(e){ failed.push(`${t.sub} (${e.message})`); }
}
const live = new Set(site.map(t => t.sub)), removed = old.filter(t => !live.has(t[3]));
const first = out.filter(t => t[3] === STAYKI), rest = out.filter(t => t[3] !== STAYKI).sort((x, y) => { const p = x[1].toLowerCase(), q = y[1].toLowerCase(); return p < q ? -1 : p > q ? 1 : 0; });
const body = [...first, ...rest].map(t => '  ' + JSON.stringify(t).replace(/","/g, '", "') + ',').join('\n');
writeFileSync(FILE, src.slice(0, start) + body + src.slice(end));

const rep = [`трасс на сайте: ${site.length}, в списке: ${first.length + rest.length}`,
  ...added.map(t => `+ ${t[1]} (${t[2]}) ${t[3]}`), ...removed.map(t => `- ${t[1]} (${t[2]}) ${t[3]}`), ...failed.map(s => `! нет trackId: ${s}`)].join('\n');
console.log(rep);
if(process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '```\n' + rep + '\n```\n');

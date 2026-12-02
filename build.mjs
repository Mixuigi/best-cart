// Сборка сайта для GitHub Pages: tsc → dist/, рядом HTML и фрагменты озвучки.
// Pages кэширует файлы на 10 мин: к каждому модулю добавляем ?v=<версия>, иначе после правки
// страница (её APK грузит с ?v=время) могла бы ещё 10 минут тянуть старые модули из кэша.
import {execFileSync} from 'node:child_process';
import {cpSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';

const v = (process.env.GITHUB_SHA || Date.now().toString(36)).slice(0, 10);
const stamp = (s) => s.replace(/((?:from|import)\s*\(?\s*['"]\.{1,2}\/[^'"]+?\.js)(['"])/g, `$1?v=${v}$2`);

rmSync('dist', {recursive: true, force: true});
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.build.json'], {stdio: 'inherit'});
for (const f of ['index.html', 'voice/index.html', 'voice/classic.html', 'voice/next.html', 'voice/snd']) cpSync(f, 'dist/' + f, {recursive: true});

for (const f of readdirSync('dist/voice/src')) {
  const p = 'dist/voice/src/' + f;
  writeFileSync(p, stamp(readFileSync(p, 'utf8')));
}
for (const [page, js] of [['index.html', 'app.js'], ['classic.html', 'classic.js']]) {
  const p = 'dist/voice/' + page, html = readFileSync(p, 'utf8');
  const out = html.replace(`src="src/${js}"`, `src="src/${js}?v=${v}"`);
  if (out === html) throw new Error(`В voice/${page} нет <script src="src/${js}">`);
  writeFileSync(p, out);
}
console.log('dist/ готов, версия', v);

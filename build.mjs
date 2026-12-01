// Сборка сайта для GitHub Pages: tsc → dist/, рядом HTML и фрагменты озвучки
import {execFileSync} from 'node:child_process';
import {cpSync, rmSync} from 'node:fs';

rmSync('dist', {recursive: true, force: true});
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.build.json'], {stdio: 'inherit'});
for (const f of ['index.html', 'voice/index.html', 'voice/snd']) cpSync(f, 'dist/' + f, {recursive: true});
console.log('dist/ готов');

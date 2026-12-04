// src/app.html に vendor の ZXing を埋め込んで、単一ファイルの index.html を作る
import { readFileSync, writeFileSync } from 'node:fs';
const tpl = readFileSync(new URL('./src/app.html', import.meta.url), 'utf8');
const lib = readFileSync(new URL('./vendor/zxing-library-0.21.3.min.js', import.meta.url), 'utf8');
if (/<\/script/i.test(lib)) throw new Error('library contains </script');
const marker = '/*__ZXING_INLINE__*/';
if (!tpl.includes(marker)) throw new Error('marker not found');
const out = tpl.replace(marker, () => '/* ZXing library 0.21.3 (Apache License 2.0) https://github.com/zxing-js/library */\n' + lib);
writeFileSync(new URL('./index.html', import.meta.url), out);
console.log('index.html written:', out.length, 'bytes');

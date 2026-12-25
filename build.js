// Sve spaja u jedan samostalan HTML: node build.js
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const lang = l => fs.readFileSync(path.join(__dirname, `node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`)).toString('base64');
const langs = { eng: lang('eng'), srp_latn: lang('srp_latn') };
// Worker dobija jezike iz ugrađenih podataka umesto sa mreže; ugrađeni core se ne preuzima sa CDN-a.
const worker = `const LANGS=${JSON.stringify(langs)};const realFetch=self.fetch;
self.fetch=(u,o)=>{const m=/([a-z_]+)\\.traineddata/.exec(String(u));return m?realFetch('data:application/octet-stream;base64,'+LANGS[m[1]]):realFetch(u,o)};
` + rd('node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js') + '\nself.TesseractCore=TesseractCore;\n' + rd('node_modules/tesseract.js/dist/worker.min.js');
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const out = rd('src/index.html')
  .replace('/*BUNDLE*/', () => zlib.gzipSync(worker, { level: 9 }).toString('base64'))
  .replace('/*LIBS*/', () => safe(rd('node_modules/tesseract.js/dist/tesseract.min.js') + '\n;' + rd('node_modules/qrcode-generator/dist/qrcode.js') + '\n;' + rd('node_modules/qrcode-generator/dist/qrcode_UTF8.js')))
  .replace('/*APP*/', () => safe(rd('src/parser.js') + '\n' + rd('src/form.js') + '\n' + rd('src/app.js')));
fs.writeFileSync(path.join(__dirname, 'index.html'), out);
console.log('index.html', (out.length / 1e6).toFixed(1) + ' MB');

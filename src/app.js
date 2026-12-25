let job = 0;


async function startOcr() {
  const b64 = $('ocr-bundle').textContent.trim();
  const bytes = await (await fetch('data:application/octet-stream;base64,' + b64)).blob();
  const js = await new Response(bytes.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
  const url = URL.createObjectURL(new Blob([js], { type: 'text/javascript' }));
  const w = await Tesseract.createWorker('eng+srp_latn', 1, {
    workerPath: url, workerBlobURL: false, corePath: 'https://embedded.invalid/core.js', langPath: 'https://embedded.invalid', cacheMethod: 'none',
  });
  await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '0' });
  return w;
}
const ocr = startOcr();
ocr.catch(e => { console.error(e); status('OCR nije pokrenut. Polja možeš uneti ručno.', 'bad'); });

// Tamna ili svetla tema -> crn tekst na beloj pozadini, 3x uvećano. Žuta (strelice, dugmad) se briše.
function prepare(img) {
  const scale = Math.min(3, 6000 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  let dark = 0, n = 0;
  for (let i = 0; i < p.length; i += 4 * 97) { n++; if (p[i] + p[i + 1] + p[i + 2] < 384) dark++; }
  const isDark = dark > n / 2;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    const yellow = r > 110 && g > 90 && r >= g && b < g * 0.6;
    const v = yellow ? 255 : isDark ? 255 - Math.max(r, g, b) : Math.min(r, g, b);
    p[i] = p[i + 1] = p[i + 2] = v;
  }
  x.putImageData(d, 0, 0);
  return { canvas: c, scale };
}

function crop(img, box, scale, target) {
  target.hidden = !box;
  if (!box) return;
  const pad = 6, y = Math.max(0, box.y0 / scale - pad), x = Math.max(0, box.x0 / scale - pad);
  const w = Math.min(img.width - x, (box.x1 - box.x0) / scale + 2 * pad), h = Math.min(img.height - y, (box.y1 - box.y0) / scale + 2 * pad);
  target.width = w; target.height = h;
  target.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h);
}

// Desna ivica isečaka: kraj vrednosti + ikonica za kopiranje. Vrednosti su na Binance-u desno poravnate,
// pa se uzima najdalji kraj od sva tri polja: ako OCR ispusti kraj imena, on se i dalje vidi na isečku.
function rightEdge(r) {
  const last = r.name.split(' ').pop();
  const isValue = {
    amount: t => /\d[.,]?\d/.test(t),
    name: t => last && t.includes(last),
    account: t => /\d{4}/.test(t),
  };
  const boxes = FIELDS.flatMap(k => ((r.src[k] && r.src[k].words) || []).filter(w => isValue[k](w.text)).slice(-1).map(w => w.bbox));
  if (!boxes.length) return Infinity;
  const h = Math.min(...boxes.map(b => b.y1 - b.y0));
  return Math.max(...boxes.map(b => b.x1)) + 1.3 * h; // crop() dodaje još malo margine
}

function reset() {
  FIELDS.forEach(k => { $(k).value = ''; $(k + '-crop').hidden = true; });
  $('warn').textContent = '';
  render();
}

async function handle(file) {
  if (!file || !file.type.startsWith('image/')) return status('To nije slika. Nalepi screenshot iz Binance-a.', 'bad');
  const me = ++job;
  reset(); // stari QR ne sme da ostane na ekranu dok se čita nova slika
  status('Čitam sliku…', 'busy');
  try {
    const img = await createImageBitmap(file);
    const { canvas, scale } = prepare(img);
    const worker = await ocr;
    const { data } = await worker.recognize(canvas);
    if (me !== job) return;
    const r = IPS.parse(data.lines.map(l => ({ text: l.text.trim(), bbox: l.bbox, words: l.words })));
    const right = rightEdge(r);
    FIELDS.forEach(k => {
      $(k).value = r[k];
      const b = r.src[k] && r.src[k].bbox;
      crop(img, b && { ...b, x1: Math.min(b.x1, right) }, scale, $(k + '-crop'));
    });
    $('warn').textContent = r.warnings.join(' ');
    render();
    const missing = Object.keys(IPS.problems(r)).length;
    status(missing ? 'Neka polja nisu dobro pročitana. Ispravi ih ispod.' : 'Pročitano. Uporedi polja sa isečcima, pa skeniraj.', missing ? 'bad' : 'good');
  } catch (e) {
    if (me !== job) return;
    console.error(e);
    status('Slika nije pročitana. Probaj ponovo ili unesi polja ručno.', 'bad');
  }
}

addEventListener('paste', e => {
  const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/'));
  if (f) { e.preventDefault(); handle(f); }
});
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); handle(e.dataTransfer.files[0]); });
$('file').addEventListener('change', e => { if (e.target.files[0]) handle(e.target.files[0]); e.target.value = ''; });
render();

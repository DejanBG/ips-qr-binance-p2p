// Polja -> QR
const $ = id => document.getElementById(id);
const FIELDS = ['amount', 'name', 'account'];
const status = (msg, kind = '') => { $('status').textContent = msg; $('status').className = kind; };

function render() {
  const f = Object.fromEntries(FIELDS.map(k => [k, $(k).value]));
  const p = IPS.problems(f), empty = FIELDS.every(k => !f[k]);
  FIELDS.forEach(k => {
    $(k + '-err').textContent = empty ? '' : p[k] || '';
    $(k).setAttribute('aria-invalid', String(!empty && !!p[k]));
  });
  const ok = !Object.keys(p).length;
  $('qr').hidden = $('payload').hidden = !ok;
  $('qr-empty').hidden = ok;
  if (!ok) { $('qr').replaceChildren(); $('payload').textContent = ''; return; }
  const text = IPS.text(f);
  const q = qrcode(0, 'M');
  q.addData(text, 'Byte'); q.make();
  $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 32, scalable: true });
  $('payload').textContent = text;
}

FIELDS.forEach(k => $(k).addEventListener('input', render));

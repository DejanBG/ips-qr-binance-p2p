// Čista logika: OCR tekst -> polja -> IPS tekst. Bez DOM-a, da može da se testira u Node-u.
const IPS = (() => {
  // Kontrola računa: ceo 18-cifreni broj mod 97 mora biti 1.
  const validAccount = a => /^\d{18}$/.test(a) && BigInt(a) % 97n === 1n;

  // "999-12345-73", "999 000000001234573", skraćen zapis -> 18 cifara (dopuna nulama u sredini)
  function normAccount(s) {
    const d = String(s).replace(/\D/g, '');
    return d.length >= 6 && d.length < 18 ? d.slice(0, 3) + d.slice(3).padStart(15, '0') : d;
  }

  // "12,345.67" / "12.345,67" / "12345.67" / "12345" -> "12345,67"; null ako nije iznos
  function normAmount(s) {
    s = String(s).replace(/\s/g, '');
    const m = s.match(/^(\d{1,3}(?:([.,])\d{3})(?:\2\d{3})*|\d+)(?:([.,])(\d{1,2}))?$/);
    if (!m || (m[2] && m[2] === m[3])) return null;
    const whole = m[1].replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    const out = whole + ',' + (m[4] || '').padEnd(2, '0');
    return /^0,00$/.test(out) || whole.length > 12 ? null : out;
  }

  const cleanName = s => String(s).replace(/[|\r\n]/g, ' ').replace(/\s+/g, ' ').trim();

  // Ikonica za kopiranje iza vrednosti se često pročita kao "0", "CO", "(3"...
  function ocrName(s) {
    const w = cleanName(s).split(' ');
    const ok = t => /^[\p{L}][\p{L}.'’-]*$/u.test(t);
    while (w.length && !ok(w[0])) w.shift();
    while (w.length && (!ok(w[w.length - 1]) || (w.length > 2 && w[w.length - 1].length <= 2))) w.pop();
    return w.join(' ');
  }

  function findAccount(line) {
    const tokens = line.match(/\d[\d-]*/g) || [];
    // Prvo spojeni uzastopni delovi koji prolaze kontrolu, pa najduži kandidat.
    for (let i = 0; i < tokens.length; i++)
      for (let j = i + 1; j <= tokens.length; j++) {
        const raw = tokens.slice(i, j).join('');
        if (raw.replace(/\D/g, '').length >= 11 && validAccount(normAccount(raw))) return normAccount(raw);
      }
    const best = tokens.sort((a, b) => b.length - a.length)[0] || '';
    return best.replace(/\D/g, '').length >= 9 ? best.replace(/\D/g, '') : '';
  }

  // lines: [{text, ...}] ; vraća i linije iz kojih je vrednost uzeta (za isečke)
  function parse(lines) {
    const r = { amount: '', name: '', account: '', src: {}, warnings: [] };
    const amounts = [];
    lines.forEach(l => {
      const label = /you\s*pay|fiat\s*amount/i.test(l.text);
      if (!label) return;
      const m = l.text.match(/(\d[\d.,]*\d|\d)/);
      const a = m && normAmount(m[1]);
      if (a) amounts.push({ a, l });
    });
    if (amounts.length) {
      r.amount = amounts[0].a; r.src.amount = amounts[0].l;
      if (amounts.some(x => x.a !== r.amount))
        r.warnings.push('Iznos je na slici pročitan različito na dva mesta: ' + [...new Set(amounts.map(x => x.a))].join(' i ') + '.');
    }

    let ai = lines.findIndex(l => /account\s*number|card\s*\/\s*account/i.test(l.text));
    if (ai >= 0) r.account = findAccount(lines[ai].text.replace(/^.*number/i, ''));
    if (!r.account) {
      ai = lines.findIndex(l => !/order/i.test(l.text) && validAccount(findAccount(l.text)));
      if (ai >= 0) r.account = findAccount(lines[ai].text);
    }
    if (r.account) r.src.account = lines[ai];

    const nl = lines.find(l => /^\W*name\b/i.test(l.text));
    if (nl) { r.name = ocrName(nl.text.replace(/^\W*name\b/i, '')); r.src.name = nl; }
    return r;
  }

  function problems({ amount, name, account }) {
    const p = {};
    if (!normAmount(amount)) p.amount = 'Unesi iznos, npr. 12345,67';
    const n = cleanName(name);
    if (!n) p.name = 'Unesi ime primaoca';
    else if (n.length > 70) p.name = 'Najviše 70 znakova';
    const a = normAccount(account);
    if (a.length !== 18) p.account = 'Račun mora imati 18 cifara (sada ' + a.length + ')';
    else if (!validAccount(a)) p.account = 'Kontrolni broj se ne slaže: neka cifra je pogrešna';
    return p;
  }

  const text = f => `K:PR|V:01|C:1|R:${normAccount(f.account)}|N:${cleanName(f.name)}|I:RSD${normAmount(f.amount)}|SF:289`;

  return { validAccount, normAccount, normAmount, parse, problems, text };
})();
if (typeof module !== 'undefined') module.exports = IPS;

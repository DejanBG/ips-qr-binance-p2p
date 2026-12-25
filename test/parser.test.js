const a = require('assert'), I = require('../src/parser.js'), L = s => s.split('\n').map(text => ({ text }));
const want = 'K:PR|V:01|C:1|R:999000000001234573|N:PETAR PETROVIC|I:RSD12345,67|SF:289';
let r = I.parse(L('Order number 10000000000000000001\nYou Pay din 12,345.67 (3\nName PETAR PETROVIC CO\nBank Card/Account Number 999000000001234573 0\nBank name Banka\nCounterparty name prodavac\nFiat amount © din 12,345.67'));
a.equal(I.text(r), want); a.deepEqual(I.problems(r), {}); a.equal(r.warnings.length, 0);
r = I.parse(L('You Pay din 12,345.67\nFiat amount din 12,845.67')); a.equal(r.warnings.length, 1);
for (const [i, o] of [['12,345.67','12345,67'],['12.345,67','12345,67'],['1,234,567.80','1234567,80'],['12,000','12000,00'],['12000','12000,00'],['2500,2','2500,20'],['0',null],['1,2,3',null],['',null]]) a.equal(I.normAmount(i), o, i);
a.equal(I.normAccount('999-12345-73'), '999000000001234573');
a.ok(I.problems({ amount: '1', name: 'A', account: '999000000001234574' }).account);
console.log('ok');

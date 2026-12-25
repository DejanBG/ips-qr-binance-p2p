# IPS QR za Binance P2P

Od screenshot-a Binance P2P naloga (uplata u dinarima) pravi IPS QR kod koji skeniraš aplikacijom svoje banke. Radi u browseru, bez instalacije.

## Korišćenje

1. Otvori stranicu na računaru.
2. Napravi screenshot naloga (`Win+Shift+S`) i nalepi ga sa `Ctrl+V`.
3. Uporedi iznos, primaoca i račun sa isečcima slike.
4. Skeniraj QR kod i još jednom proveri podatke u aplikaciji banke pre potvrde.

Binance stranica treba da bude na engleskom.

## Privatnost

Čitanje teksta (OCR) i pravljenje QR koda rade u tvom browseru. Slika i podaci se nigde ne šalju, a stranica to i tehnički zabranjuje (Content-Security-Policy).

## Provere

- Račun mora da ima ispravan kontrolni broj (mod 97), inače se QR ne prikazuje.
- Ako se iznosi „You Pay“ i „Fiat amount“ razlikuju, prikazuje se upozorenje.
- Ime primaoca ne može automatski da se proveri, pa ga uporedi sa isečkom.

## Razvoj

```
npm ci
npm run build
npm test
```

Izvor je u `src/`, a `index.html` je generisan. Test sa slikom traži Edge ili Chrome na Windows-u. Svi podaci u testovima su izmišljeni.

## Napomena

Nezvaničan alat, nije povezan sa Binance-om. Koristiš ga na sopstvenu odgovornost.

Koristi [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0) i [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT). Licence su u folderu `licenses/`.

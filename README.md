# Randomizer lite

Static randomizer app, version 3. Entry: `index.html`. Based on `nickburser122/randomizer-lite`. Not deployed from this project yet.

Tools open by hash: `#number`, `#list`, `#dice`, `#coin`, `#password`, `#passphrase`, `#color`, `#qr`, `#wheel`, `#date`, `#id`. A shared setup adds its options, as in `#number?nMin=5&nMax=6`.

## Tools
- Number: range, up to 1000 results, 0 to 4 decimals, excluded values and ranges, no repeats, sorted, sum
- List: pick, shuffle, groups, pairs, optional weights (`tea *3`), optional removal of picked items
- Dice: d4 to d100, or a formula such as `2d6+3`, `4d6kh3`, `d%` (`kh`, `kl`, `dh`, `dl`)
- Coin: up to 500 flips with tally
- Password: length 4 to 64, up to 50 at once, character sets, look-alike filter, entropy
- Passphrase: 3 to 12 words, separators, two word pools, entropy
- Color: any, vivid, pastel or deep, up to 8 swatches
- QR: text to QR, four error correction levels, PNG export
- Wheel: up to 100 items, shares the List items, weights and removal
- Date: range, up to 100 dates, weekdays only, optional time, two formats
- ID: UUID v4, UUID v7, ULID, Nano ID, hex, up to 500

## Quick field
Press `/`, type, press Enter: `3 of 1-50`, `4x 1.5-2.5`, `20`, `2d6+3`, `tea or coffee`, `2 of a, b, c`, `shuffle a, b, c`, `2 teams ana, ben, cy, di`, `pairs a, b, c`, `wheel a, b, c`, `5 coins`, `pw 24`, `passphrase 4`, `uuid v7`, `hex 32`, `4 pastel colors`, `3 dates`, `qr hello`. Lists typed here do not replace the saved list.

## Keys
- Space or Enter generates, Ctrl/Cmd+Enter from a text area, again during a spin to skip it
- 1 to 9, 0 and - switch tools, / focuses Quick, Escape leaves a field
- Clicking a value or history row copies it

## Performance
- The QR library loads on first use, the word list when Passphrase opens
- Long results render in batches, up to 2,000 shown; Copy includes all of them
- History and most storage writes run after paint
- The stage has a fixed height, so results do not move the page
- `sw.js` caches the app for offline use on HTTPS. Change `NAME` in it when a font, the QR library or `words.json` changes

## Technical
- Randomness: `crypto.getRandomValues` with rejection sampling
- Storage: `localStorage` keys `rz:settings`, `rz:history` (last 30), `rz:tool`, `rz:theme`, unchanged from version 2. Opening a shared setup does not overwrite saved settings
- Never logged to history: passwords, passphrases, Nano IDs, hex and QR text
- Share links contain the current tool's options, including List items and QR text
- Licences: fonts under OFL (texts in `fonts/`), `qrcode-generator@1.4.4` under MIT with its header kept
- Files: `index.html`, `css/style.css`, `js/app.js`, `js/words.js`, `js/vendor/qrcode.js`, `words.json`, `fonts/`, `sw.js`, `manifest.webmanifest`, `icon.svg`

## Remaining
- Confirm fonts and offline mode on the published site
- Measure LCP, INP and CLS on real devices

# Lead Sheet

A clean, 100% client-side chord-over-lyric lead sheet editor and printer for iPhone, iPad, Android phones and tablets, and desktop browsers. Align chords directly above English syllables or CJK characters, transpose in one tap, calculate capo shapes, auto-scroll hands-free, and print crisp PDF charts — completely offline with zero accounts, ads, or uploads.

- **Public directory**: [TaiOne Web Apps](https://peterkuo.github.io/webApps/)
- **Live app (pending initial GitHub Pages publication)**: `https://peterkuo.github.io/lead-sheet/`
- **Status**: `v001 · Beta` (locally verified; awaiting GH publisher single-line deployment)

## Core Features

- **Chord-over-lyric alignment**: Write in ChordPro syntax (`[C]Morning breaks a[G/B]cross the [Am7]bay` or `[G]晚風吹過[D/F#]港邊`), pure bar lines (`| C | G/B | Am7 | Fmaj7 |`), or paste two-line chord charts and tap **Align 2-line**.
- **One-tap transpose & Capo helper**: Shift keys up or down by semitones with automatic enharmonic spelling (sharp/flat/auto), plus optional **Capo** shapes (`Key D · Capo 2 · Play C`).
- **Session-player tools**: Toggle **Nashville numbers (`1–7`)**, **Chords only** mode, **1 or 2 columns**, and adjustable chart font size.
- **Hands-free auto-scroll**: Smooth delta-time `requestAnimationFrame` scrolling (`0.5×–3.0×`) with a compact floating control dock. Press **Space** outside the editor to start/stop.
- **Clean PDF printing**: Dedicated `@media print` styling outputs sharp black-on-white A4/Letter sheets with intact sections and no UI chrome.
- **Local library & backups**: Comes with 3 original sample songs (*Harbor Light*, *晚風海港*, *Sunday Coffee*). Save unlimited charts locally, export/import `.cho` ChordPro files, copy CJK-width aligned plain text, and export/restore one-click **JSON backups**.

## Page Views & Privacy

All songs, lyrics, transpositions, and preferences stay strictly in your browser (`localStorage`). Nothing is uploaded.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/lead-sheet/` using a fixed title and random cache buster. URL parameters, fragments, lyrics, song titles, and user actions are never sent. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and Offline Use

Browser tabs check for a new release when opened or reloaded. An installed app keeps a separate copy; use **? → Check for updates and install** to upgrade it manually. Active editing or auto-scrolling prevents automatic reload interruption.

With the page focused, press `Ctrl+S` / `⌘S` or open **? → Download offline HTML** to save a standalone single-file copy that works offline forever and never auto-updates.

- **iPhone / iPad**: Open in Safari → Share → **Add to Home Screen** → Add.
- **Android**: Open in Chrome → `⋮` menu → **Install** or **Add to Home screen**.

## Version History

Open **? → Version history** while online to open or download earlier standalone releases (`history/index.json`, currently `[]` for `v001`).

## Development

Requires Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Open [the local preview](http://127.0.0.1:4173/). Before publishing from `main`, all 18 localized names are maintained in `tools/directory-names.json`.

## Author and License

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [Rights](docs/RIGHTS.md)

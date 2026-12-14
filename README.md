# Spin Spin Washer

A touch game for a child who loves watching the front-loading washer. He picks up to 5 things, puts them in the washer, picks 10, 15, 20, 25 or 30 seconds, and watches them tumble. The goals are naming objects, counting, and getting a feel for how long time lasts.

Live at https://nongrat.us/games/spin-spin-web/ (published 2026-12-11), with a card on the games portal.

## How it plays

1. **Opening.** A title and loading bar while the models load, then straight to the load screen; there is no start button. The iPad allows sound only after a tap, so the first sound is the name of the first thing he taps.
2. **Load.** The door is open. Three tabs (animals, food, toys) hold 36 things. Tapping one says its name ("Dog!"), flies it into the drum, and fills the next of five numbered slots. The fifth gets "All full!" Tapping something in the drum takes it out and says its name; taking out the last one says "It's empty now!" He can also drag a thing from its tile onto the washer, and drag something out of the drum (let go outside the door to take it out; let go inside the door and it drops back in). The green arrow closes the door and says how many are inside ("Three things in the washer. How long?").
3. **Time.** Five big bars, 10 to 30 seconds, each as long as its time. **No time is picked when the screen opens**: the start button stays faded until he taps one, every cycle. A tap says the time ("Twenty seconds.") and turns the knob on the washer. The grey arrow opens the door again.
4. **Wash.** The voice says "Go!" The drum fills with water and tumbles one way, then the other, then drains and spins fast (things stick to the wall), then slows to a stop right at zero. The screen shows the seconds left and colored dots in rows of five; one disappears each second. The voice says "Twenty seconds." at 20 left and counts down the last ten.
5. **Done.** A chime and "All done!", then the door opens and it goes back to the load screen. The washed things stay in the drum: he can tap or drag them out, add more, or wash again.

Grown-up settings: press and hold the faint gear in the top-left corner for 1.5 seconds. Voice, sounds, and the spoken countdown can be turned off there.

## Running and publishing

It is a static web page (three.js for 3D, cannon-es for physics, all stored in `lib/`, no build step). It must be served over http(s), not opened as a file:

```sh
python3 -m http.server 8765          # local test: http://localhost:8765/
```

To publish after a change, from `games/`:

```sh
python3 kids/spin-spin/tools/make_sw.py kids/spin-spin   # refresh the offline file list first
python3 site/build_site.py --only spin-spin               # upload just this game and the portal page
```

The service worker (`sw.js`) caches every file, so after the first visit the game works offline. Its cache name is a hash of all the files, so **rerun `tools/make_sw.py` after any change**, or installed copies keep the old version.

On the iPad: open the link in Safari, then Share > Add to Home Screen. It opens full screen like an app. Turn the silent switch off (or the volume up) for the voice. Guided Access (Settings > Accessibility) keeps him inside the game. On Android, Chrome's "Add to Home screen" or "Install app" does the same.

## Files

- `index.html`, `style.css`, `game.js`: the game.
- `voice/`: the ElevenLabs voice clips; `voice/LINES.md` lists every line, its file name, and when it plays.
- `models/`: Kenney CC0 models (Cube Pets, Food Kit, Toy Car Kit, Holiday Kit, Furniture Kit), each pack with its own `Textures/colormap.png`. The teddy bear, ball and duck are built from shapes in `game.js` (the furniture pack's "bear" is a bear-head wall mount).
- `lib/`: three.js r170 (with GLTFLoader and RoomEnvironment) and cannon-es 0.20.
- `icons/`: home-screen icons (`icon-180` for iOS, `icon-192`/`icon-512` for Android, `icon-maskable-*` with padding for Android's round crops) and the browser-tab `favicon.ico` / `favicon-32.png`. Drawn by `tools/make_icons.py icons`.
- `manifest.webmanifest`: name, colors and icons for installing to a home screen.
- `outtakes/`: rejected voice takes, kept but never uploaded or cached.
- `tools/make_sw.py`: writes `sw.js`.
- `tools/shot.py`: headless Chromium check (console errors and screenshots), for example `python3 tools/shot.py "http://127.0.0.1:8765/?demo=10&items=3&nosw" OUTDIR 1194x834 5 20`.

Test URL options: `?demo=10` loads things and runs a 10-second wash with no taps; `items=N` sets how many (1 to 5); `hold` stops at the time screen; `stay` stays on the load screen; `nosw` skips the service worker.

## Adding objects

Add a line to `CATALOG` in `game.js`: category, spoken name, model path under `models/`, and `'sphere'` for round things (otherwise the physics uses a box). Models are scaled to the same size automatically, and thumbnails are rendered at startup. Record its name as `voice/<name>.mp3` (spaces become hyphens); until then the device voice says it.

## Notes

- glTF files that leave out metalness default to fully metallic, which made plain colors look chalky; the loader sets metalness to 0 unless the material is named "metal".
- Object size is `ITEM_SIZE` in `game.js` (0.525, reduced 25% on request).
- The child's name is deliberately kept out of the game files and the portal card.

## License

The game's code (`index.html`, `style.css`, `game.js`, `tools/`) is MIT licensed; see `LICENSE`. The 3D models are Kenney's, CC0 (`LICENSE-kenney.txt`). three.js and cannon-es in `lib/` keep their own MIT licenses.

# Voice lines for Spin Spin Washer

The voice was made with ElevenLabs. Each clip is an MP3 in this folder, named for the words it says, in lowercase with hyphens (`teddy-bear.mp3`, `twenty-seconds.mp3`). The calm countdown numbers are in `countdown/` so they don't collide with other clips.

The game trims silence from both ends of each clip and plays clips one after another (a new tap cuts off what is playing). If a clip is missing, the device's built-in voice reads the line instead, so a new line can go into the game before it is recorded.

To add or replace a clip: save it here under the right name, run `python3 tools/make_sw.py .` from the game folder (so installed copies download it), then publish with `python3 site/build_site.py --only spin-spin` from `games/`.

Tone: warm, happy, a little slow, like talking to a toddler.

## Clips the game plays (60)

### Object names (36): when a thing goes in or comes out

| File | Line |
|---|---|
| dog | Dog! |
| cat | Cat! |
| cow | Cow! |
| pig | Pig! |
| bunny | Bunny! |
| chick | Chick! |
| elephant | Elephant! |
| lion | Lion! |
| monkey | Monkey! |
| fish | Fish! |
| penguin | Penguin! |
| panda | Panda! |
| apple | Apple! |
| banana | Banana! |
| carrot | Carrot! |
| orange | Orange! |
| pizza | Pizza! |
| donut | Donut! |
| cupcake | Cupcake! |
| ice-cream | Ice cream! |
| watermelon | Watermelon! |
| cheese | Cheese! |
| cookie | Cookie! |
| burger | Burger! |
| teddy-bear | Teddy bear! |
| ball | Ball! |
| duck | Duck! |
| car | Car! |
| train | Train! |
| present | Present! |
| snowman | Snowman! |
| sock | Sock! |
| pillow | Pillow! |
| books | Books! |
| cup | Cup! |
| cone | Cone! |

### Countdown (10): one per second at the end of the wash

`countdown/ten` to `countdown/one`: "Ten." down to "One." Each must be under a second long.

### Times (5): when he taps a time, and at 20 seconds left during a long wash

| File | Line |
|---|---|
| ten-seconds | Ten seconds. |
| fifteen-seconds | Fifteen seconds. |
| twenty-seconds | Twenty seconds. |
| twenty-five-seconds | Twenty-five seconds. |
| thirty-seconds | Thirty seconds. |

### How many are in the washer (5): when the door closes

`one-thing-in-the-washer`, `two-things-in-the-washer` ... `five-things-in-the-washer`: "Three things in the washer. How long?"

### Other lines (4)

| File | Line | When |
|---|---|---|
| all-full | All full! | The fifth thing goes in |
| its-empty-now | It's empty now! | He takes the last thing out |
| go | Go! | The wash starts |
| all-done | All done! | The wash ends (with the chime) |

## Clips no longer used

Recorded for earlier versions of the game. They are still uploaded but never played, and can be deleted:

- `one`, `two`, `three`, `four`, `five` (excited counting when things went in and out)
- `out` ("Out!" when he took something out)
- `empty` ("Empty!", replaced by `its-empty-now`)
- `hi-what-goes-in-the-washer` (the greeting after the start button, which was removed)

Rejected takes go in `../outtakes/`, which is never uploaded. `outtakes/cheese-old.mp3` is the first "Cheese!", which came out like saying cheese for a photo.

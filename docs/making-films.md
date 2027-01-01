# Making a film

How the short films for social media are made: patterns with finishes coming over them, each sliding up over the one before, and gradients that become each other, some of them pulled by a cursor. One command turns a film file into an MP4.

```sh
pnpm dev                                          # in another terminal
pnpm film docs/films/finish.ts sheet.png          # a sheet of its frames, two a second, to look at
pnpm film docs/films/finish.ts finish.mp4         # the film
```

It needs [ffmpeg](https://ffmpeg.org). The film is drawn frame by frame, so it's smooth however slow the computer is; `--pages 3` says how many pages draw side by side. An address other than `http://localhost:3100` goes in `E2E_BASE_URL`.

## A new film

Copy `docs/films/finish.ts` and change it. A film has a size, how long each part takes, and a list of shots. A shot is:
- `picture`: a file of `examples/patterns/`, or the JSON of any pattern link. Its size doesn't matter: it's laid out again for the film's.
- `names`: the pattern's and the finish's, for the bar at the bottom.
- `startsAt` and `speed`: where in its own loop it starts, and how fast it plays.
- `changeSeconds` and `finishes(share, seconds)`: how long the change takes, and what the finishes are when it has come that far (`share` runs from 0 to 1).

The settings of each finish are in `docs/drawing-documents.md`, under finishes. `FINISH_LOOKS` in `src/doc/finishes/finishLooks.ts` holds the ready-made ones.

## Gradients and a cursor

`docs/films/gradients.ts` has both. Gradients are drawn by the graphics card, and very slowly without one: `CHROMIUM_ARGS` opens windows with those, as for `scripts/bake-gradients.mjs`.

A shot with `seconds` is shown for that long, with no finish to wait for:
- `gradient` is a gradient or a loop of several (`loopThrough()`), or `picture` a pattern.
- `hand` is where the cursor goes: its `start` and its `moves`, each with when it goes, where to, how far it bows out and whether the button is down.
- `changed(seconds)` is what has been done to it by then. `pulledBy()` in `scripts/film/hand.ts` stirs or pulls a gradient by the hand's own moves, with the editor's own code; a pattern gives the settings that changed.

With `morphSeconds`, a film of gradients alone has no slides: each becomes the next as it does in a loop in the app, and has by the time its `seconds` are over (`scripts/film/morph.ts`). All of them then sway as one, so `startsAt` does nothing there. What a hand does has to be over before that begins.

The film has no sound. Each picture of it comes in every 2 or 4 seconds, which is a bar or two at 120 beats a minute, for music put to it where it's posted.

## What makes a good one

- **Only what the app does.** A change is made with a finish's own settings (the pane of glass that slides, the pixels that grow), so anyone can make it with keyframes. An effect drawn on top in the film would be a promise the app doesn't keep. The slide between shots, the bar and the cursor are the only things made outside it.
- **Pick the pairs by looking.** Draw many patterns with many finishes and keep those where the finish changes the picture at a glance on a phone. Folds want a map, characters and pixels want large bright shapes on a dark ground, ribbed glass wants wide smooth shapes, window light wants a bright picture.
- **Start a change from close to nothing,** so the picture turns into the finished one rather than jumping: strengths from 0, ASCII from small characters with a full `backlight`.
- **Make finishes coarser than usual.** The film is seen small: pixels of 12, characters of 22, ribs of 72 and split colors 26 apart at 1080 wide.
- **Timing:** about 1.4 seconds plain, 1 for the change and 2 after. Play slow loops at 1.4 to 1.8 times their speed, or nothing seems to move in a shot this short.
- **Open on the most striking picture:** the first frame is what's seen before it plays. The film loops by itself, its last slide leading into the first picture.
- 1080 × 1350 at 60 frames a second fills most of a phone. Look at the sheet, then at the film itself, before it's posted.

# The start page

The first screen of the app.

## The start page

Where: `ui/home/HomeScreen.tsx`, its parts in `ui/home/`.

The first screen is one large place beside the tiles.
For someone new the place is one to draw in (`Easel.tsx`, `useDrawnLines.ts`): a line draws itself first, and what's drawn there, repeated round the middle, turns the tiles beside it into heat maps and opens in the editor as shapes.
For someone with kept documents it's their last one, large and moving, with Continue; Draw a line swaps it for the place to draw, and Back swaps it back.
The tiles stand still until a line changes them (the owner's choice: a film there was too soft).

Under it come a row of ways to start, the other documents, a sign that leads to the patterns' start page and the templates.
One thing moves at a time, nothing moves in a hidden tab, and under `prefers-reduced-motion` nothing does.
What turns in the place to draw can be paused in its corner, and turned again once it rests.

### What it shows is lists

The drawn lines (`editor/patterns/drawnLines.ts`), the looks a line turns into (`LINE_LOOKS` in `editor/patterns/linesHeat.ts`), the patterns in the tiles (`LARGE_PIECES`, `STILL_PIECES` in `editor/patterns/startPatterns.ts`, which picks others each visit), the artboard sizes (`ARTBOARD_SIZES` in `editor/keeping/startingDocs.ts`) and the templates (`TEMPLATES` in `ui/shell/templates.ts`).
Another is another entry, each kind of pattern saying which version of the generator it's thrown from.

### Its pictures are ready-made

Where: `ui/home/pictures/`.

A still for each, and for a template a loop, which begins on that still, so one takes over from the other unseen.
`node scripts/bake-start-page.mjs` writes them from the very patterns and templates they open (needs the dev server and ffmpeg), one shelf or one picture at a time if named; a test says which is missing.
They stay in the repository for good, so they're no larger than twice the size they're shown and pressed as hard as nobody notices, and no harder: look at one beside the pattern itself, at 100% and 200%, before it's committed, and at a loop in the middle of its motion, not on its first frame, since that's where a hard-pressed one turns to mush.

### What's drawn on the spot is drawn off the page

Where: `render/workers/offPage.ts`.

One worker draws the lines, plays the last document (as long as it's light enough to play smoothly) and makes the other documents' pictures (`render/workers/drawingWorker.ts`), and two make the patterns lines turn into (`render/playing/patternStage.ts`).
Where no worker may start, or a canvas can't be handed to one, the page does it itself, and nothing is missing but the motion.
- Every pattern on it is a real link to the generator, with that very pattern after the `#` once it's pressed (`PatternLink.tsx`).
  As on a kind's page, the site offered it, so there's no Back to link for it there and what was in hand is an undo back.

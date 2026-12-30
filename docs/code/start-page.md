# The start page

The first screen of the app.

## The start page

Where: `ui/home/HomeScreen.tsx`, its parts in `ui/home/`.

The first screen is two halves (`Halves.module.css`).
- **Patterns** (`PatternsHalf.tsx`): four patterns, each opening in the generator as the very one it is, with Make a pattern (the generator) and See them all (the patterns' start page), as the half's name also does.
- **Editor** (`EditorHalf.tsx`): for someone new, a vector picture and a pixel one that open as documents, with New drawing and New pixel art.
  For someone with kept documents it's their last one with Continue, and up to three before it over the picture's corner; where there are more, See all goes to the whole list further down.

The patterns are what most come for, so their half is wider for someone new (three to two).
The halves are as wide as each other once there's a document to come back to.
On a phone one comes after the other, the patterns first.

Under them come sizes and files to start from (`NewSizes.tsx`), the kept documents (`KeptDocuments.tsx`), the templates, and last how to have an AI make a pattern, vector art or pixel art (`AskAgent.tsx`).
They lie in bands across the page, each of a color of its own (`.band` in `HomeScreen.module.css`): the editor's a shade deeper, the patterns', the editor's.
That one says it once and in plain words, and stays at the foot of the page: many who draw don't care for it.
Nothing on the page moves by itself: a template plays while it's pointed at.

### Four patterns, others at each visit

Where: `editor/patterns/startPatterns.ts`.

`POOL` is the examples the four are drawn from, picked by the owner; `ALWAYS_SHOWN` is for any that should be there every time (none now).
No two of the four are of one kind, and those of the visit before stay away while there are others (`examplesToShow()`).
Randomize shows four others at once, none seen before while there are any (`nextToShow()`), and the page keeps those when it's come back to (`showThese()`).
Their pictures are fetched as the button is pointed at, and change together once all are there.
Another is its id in the pool and its picture (`node scripts/bake-start-page.mjs patterns <id>`); a test says when one is missing.

The page's colors are another set at each visit too (`START_COLORS`), any of which goes with any patterns: `ground` and `ink` for the patterns' half, `paper` and `paperInk` for the editor's and the rest of the page.
The page gives them as `--ground`, `--ink`, `--paper` and `--paper-ink`, and what's under the first screen gives the kit's parts its tokens from them, as the patterns' start page does.

### What it shows is lists

The pool, the colors, the artboard sizes (`ARTBOARD_SIZES` in `editor/keeping/startingDocs.ts`) and the templates (`TEMPLATES` in `ui/shell/templates.ts`).
Another is another entry.

### Its pictures are ready-made

Where: `ui/home/pictures/`.

The patterns' are 1280 wide, and where that's more than is needed the example's own tile is used (`tileOfExample()`).
The two pixel pictures are of `PIXEL_EXAMPLES` (`doc/pixels/examples.ts`) and open as those (`startScene()`).
A template has a still and a loop, which begins on that still, so one takes over from the other unseen.
`node scripts/bake-start-page.mjs` writes the patterns, the pixel pictures, the stills and the loops from the very documents they open (needs the dev server and ffmpeg), one shelf or one picture at a time if named.
They stay in the repository for good, so they're no larger than twice the size they're shown and pressed as hard as nobody notices, and no harder: look at one beside the original, at 100% and 200%, before it's committed, and at a loop in the middle of its motion, not on its first frame, since that's where a hard-pressed one turns to mush.

### What's drawn on the spot is drawn off the page

Where: `ui/dialogs/DocThumbnail.tsx`, `render/workers/offPage.ts`.

Only the kept documents' pictures are, by one worker, one after another and as each comes into view (`render/workers/drawingWorker.ts`).
Where no worker may start the page does it itself.
The page draws nothing else, which is what keeps it light on a phone: a picture costs the memory of what's seen of it, a pattern drawn there hundreds of megabytes.

Every pattern on it is a real link to the generator, with that very pattern after the `#` once it's pressed (`PatternLink.tsx`).
As on a kind's page, the site offered it, so there's no Back to link for it there and what was in hand is an undo back.

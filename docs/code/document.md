# The document

What a document is made of, where it's kept, and how it changes.

## The document's vocabulary

A **shape** is one drawn thing in the layer list: a network of **points** joined by **edges** (straight, or curved by a handle at each end, stored as an offset from its point), with a **surface** wherever edges close a loop.

### Surfaces

A surface is named by the edges around it (`surfaceKeyOf`), so its fill survives moving points.
Surfaces are found by how the edges lie round their points, which says nothing once a point has been moved across an edge, so `keepSurfaces()` (run by every `commit()`) then keeps how they lay before in the shape's `crossing`, and drops it when no edges cross (`hasCrossings()`, `doc/geometry/crossings.ts`); surfaces that overlap are all drawn, the later over the earlier, and a click takes the top one.
Code that gives a shape's edges new ids carries it over with `addCrossingOf()`, and code that gives it another outline deletes it; ask `topologyOf()` with the whole shape, never its points and edges alone.
A pattern's mesh whose cells can fold over each other says `canFold`, and gets its `crossing` from its cells (`crossingOfCells()`).

### Paints

A **paint** is what fills or strokes: `solid`, `linear`, `radial`, `conic`, `edge`, `dots` (halftone), `hatch`, `grain`.
A shape's `transform` moves, turns and resizes it around its `origin`; its points stay in the shape's own space.

### Groups

A **group** (`doc/groups.ts`) is shapes kept together in the layer list: a shape names its group (`groupId`), a group names the group it's in (`parentId`), the document lists them (`groups`), and `tidyGroups()` (run by every `commit()` and by `repairDoc()`) keeps everything in a group, however deep, together in the drawing order and drops groups left empty, so no command has to.
Ask `membersOf()` for everything in a group and `pathOfGroup()` for the groups around one; never compare `groupId`s to find a group's shapes.

### Clipping masks

A group with `isClipped` is a **clipping mask**: its bottom shape is the mask, and `masksOf()` gives the shapes that mask a shape.
The scene carries them (`IPosedShape.masks`), the display list turns them into `IDrawGroup.clips`, and hit testing leaves out what a mask cuts away.

### A look and a place of a group's own

A group also has a look of its own (`opacity`, `blend`, `effects`): `poseGroups()` in the display list works the effects that move, turn, grow or fade (`worksOnGroupAsOne()`) on the group as one, around the middle of everything in it, by multiplying each member's matrix (`IPosedShape.matrix` then holds more than the shape's own transform), and makes a group that fades or blends an `IDrawLayer` its members share, which the canvas (`drawRun`) and SVG (`partsOf`) draw together before mixing in; the other effects are taken by each member (`inheritedEffects()`, in `poseShape`).
A group also has a `transform` of its own (at rest unless set in the inspector's Group transform), which moves, turns and resizes it as one around that same middle.
Its settings take keyframes like a shape's, by the same paths, in tracks whose `shapeId` is the group's id (`poseGroup()` gives it as it is at a time; written by `changeAnimated()` like a shape's); the store drops such tracks when their group goes.

### Working inside a group

Which groups are open in the list is the editor's state (`unfoldedGroupIds`), not the document's, and so is the group being worked inside (`enteredGroupId`, read with `enteredGroupOf()`): a double click steps in, `unitOf()` says what a click takes from there (the group one step in, or the shape), `pickableAt()` leaves out what's outside it, `commit()` puts new shapes into it, the canvas draws the rest faint, and selecting anything outside steps out.
So does letting go of everything (a click on nothing, Deselect all), so nothing stays faint with nothing selected; Escape steps out one group at a time, leaving the group just left selected.

### Effects and tracks

**Effects** loop by themselves (`pulse`, `spin`, `wiggle` …) a whole number of times per loop, so every animation loops seamlessly; **tracks** hold keyframes for one property of one shape (a point's position is the property `pt:<id>`).
A feature with an on/off switch and settings of its own is a group with `enabled: boolean` (`stroke.enabled`, `glow.enabled`, `dots.enabled`).

## What there could be several of is a list from the start (owner's rule)

Before giving a new feature a single setting or group of settings, ask whether someone could want two of it later (borders, lines, grounds, specks, the stops of a line).
If so it's an array of objects with an `id` each in the data now, drawn however many it holds, even while the interface shows only one.
Links and other apps then never have to change for it.
What's thrown for one of a list goes by its id, never its place (`throwOfId()` in `doc/patterns/heatMap/heat.ts`), so taking one away leaves the rest as they were; and what a random throw gives a kind's own setting goes by that setting's path (`withOwnThrown()`), so a setting added later changes no seed.

## Changing the document format

Edit `schema.ts` with defaults for new fields.
The app hasn't shipped, so there is no conversion of old documents and none is to be written: a rename is a rename, made in the starters, the examples (`examples/*.json`), the drawing guide and the tests in the same change.
Untrusted JSON (files, storage, paste) goes through `repairDoc()` before anything reads it.

## Where the work is

Every document has a slot of its own in the browser's IndexedDB (`editor/keeping/library.ts`), written as it changes by the autosave in `editor/keeping/persistence.ts`; which one is open is a key in `localStorage`, beside the preferences.
Starting anything (`startDoc()`: a starter, a blank artboard, a file) leaves the document in hand in its slot, so nothing asks before "replacing".
A starter or blank artboard gets no slot until it's changed (`isFresh`).
Save (`saveDocToFile()`) writes back to the file a document was opened from or last saved to, where the browser can write to files it was given: `editor/keeping/fileHandles.ts` keeps each document's file handle by its id (in IndexedDB, so it outlives the visit), Save as picks another, and a browser without that (or with the `savesToSameFile` preference off) downloads a copy.

The store holds the name of that file (`fileName`), the document as a file last had it (`docOnFile`) and whether the browser managed to keep the last change (`isKeptInBrowser`), which the status at the top right reads (it opens a menu; it never saves by itself).
What a list shows of each document (`IDocCard`: its name, size, background and when it changed) is kept beside them in `localStorage` (`cardsKept()`, `readCards()`), written with the document itself, so a hundred heavy documents are listed at once and none is read for it; pictures of them are drawn from the document's id by a worker that reads it (`readDoc()`), and one that turns out unreadable stays in its slot and is left out of the start page's large place.
A browser with nothing open last is shown the start page (see [The start page](start-page.md#the-start-page)) in the editor's place, with no document behind it, no shortcuts and of the menus File alone: the store's `isHome`, set by `goHome()` (File → Close, and deleting the document that's open) and cleared by `openDoc()`.

**The start page is at `/` and the open document at `/editor`**, and `useEditorAddress()` (`ui/shell/useEditorAddress.ts`) keeps the address and `isHome` saying the same both ways: going to an address by Back, a link or a reload sets `isHome`, and opening or closing a document changes the address, so no command navigates by itself.
Someone who goes to `/` leaves the document open behind the start page (Continue and Forward find it with its undo steps), `/editor` with nothing open goes on to `/`, and `hasOpenDoc()` (`editor/keeping/docInHand.ts`, which needs nothing of the editor) says whether anything is open.
A page that hands the editor something (`openOnArrival()`) goes to `/editor`.
After File → Close the store still holds an untouched document then, kept nowhere, so nothing has to cope with there being none.

File → New (`ui/dialogs/NewDialog.tsx`) is a dialog over the open document: a blank artboard, a pattern, a file, the templates and the kept documents.
Artwork brought in from the start page (Import, Paste SVG code, a file dropped on it) gets a blank artboard of its own, and one with nothing in it leaves the page as it was (`startWithArtwork()`).
The end-to-end helper `openEditor()` puts the start page away unless asked not to, which shows the first starter the store begins with.
- Never discard user work.
  A stored document that fails to load stays in its slot and the user is told.
  Deleting a kept document asks first (`deleteKeptDoc()`).
  Preferences → Delete everything (`deleteEverything()` in `editor/keeping/persistence.ts`) empties all the app keeps in the browser (documents, file handles, every `localStorage` and `sessionStorage` key that starts with the app's name) and starts the page over; it asks twice, and the second question's button counts three seconds down first (`confirmDelaySeconds` of `ask()` and the kit's `ConfirmDialog`).
  A new place the app keeps something must be emptied there too.

## Linked copies

Where: `doc/links.ts`, `editor/commands/links.ts`.

Shapes with the same `linkId` are one drawing in several places.
After every `commit()` the store runs `syncLinked()`: where a linked shape's shared part changed (everything but `id`, `name`, `groupId`, `transform`, `isHidden`, `isLocked`, `follow`), its copies take it, in the same undo step.
Tracks are each copy's own.
`copyOfShape()` clears the link, so Duplicate, Paste and Alt+drag make shapes of their own; Edit → Duplicate linked (`duplicateLinked()`) and Repeat's switch keep it; Unlink and anything that works a shape's transform into its points (`applyTransform()`) end it.

The layers list notes a linked row, and the inspector's Linked copies section counts them, selects them all and unlinks.

## Importing

Where: `editor/importing/index.ts`.

File → Import and files dropped on the canvas go through `importFiles()`.
An SVG is read by `shapesFromSvg()` (`editor/importing/importSvg.ts`, which walks the file's elements on an inert document: styles, groups, transforms, `<use>`, gradients) on top of the pure geometry in `doc/svg/svgPath.ts` (path data, arcs, transform lists, subpaths → points and edges; unit-tested, no DOM).
A PDF, and an .ai file saved with PDF content (the usual way), comes in through the same importer: `pdfToSvg()` (`doc/pdf/readPdf.ts`, no DOM; it unpacks streams with the platform's `DecompressionStream`) finds the file's objects by reading it through (object streams included, no cross-reference table needed), follows the page tree to the first page and plays its content stream (paths, colours and the colour spaces built on them, line settings, opacity from graphics states, transforms, form XObjects) into SVG paths, counting the text, pictures and shadings it leaves out; clipping isn't applied.
EPS isn't read.

Pasting is a third way in: the shell's `paste` listener hands the clipboard to `importFromPaste()` (copied files, or SVG code found in text or HTML by `svgInText()` in `doc/svg/svgText.ts`), and Ctrl+V (`pasteSoon()`) pastes the shapes copied here only when that took nothing.
Copy also puts the selection on the system's clipboard as SVG, and a paste of that same text is known as the editor's own (`isOwnCopy()`).
Images (PNG, JPEG and the like) aren't taken, by choice: a document holds drawings only, so nothing shared by link can carry a photo, and nothing in a document loads from elsewhere.

## Documents written outside the editor

Where: `doc/checking/check.ts`, `scripts/*-doc.mjs`, `docs/drawing-documents.md`.

`checkDoc()` takes any JSON and says whether it opens (the schema's complaints, by path), what opens but is dropped or never drawn (`warnings`: an edge to a missing point, a `surfaces` key no surface has, a fill on an open line, a track for a property nothing has, a shape off the artboard) and what's worth a look (`notes`: tracks that don't end where they start).
It finds nothing in the starters, and a test keeps it so; the same test checks every JSON example in the drawing guide and the guide's worked builder (`docs/example-builder.ts`).
The three `doc:` commands are that checker, a builder runner and a PNG render from the command line; the first two load the TypeScript source through Vite, the third asks the dev server's page to export.
The site serves the same things to a program without the repo (`lib/agentGuide.ts` and the routes beside the editor's): `/llms.txt` is the index it reads first (and says how to link to a pattern on the patterns page: the picture's JSON in base64url after `/patterns#`, with a worked example, `EXAMPLE_PATTERN`, that a test opens), `/guide.md` the drawing guide itself (imported from `docs/`, under a note on what to use in place of the `pnpm doc:` commands), `/gradients.txt` every ready-made gradient in a line each (how to make one is in `lib/gradientGuide.ts`, part of the index), `/schema.json` the format made from `DocSchema`, `POST /api/check` is `checkDoc()` (rate limited), `POST /api/user-docs` hands a document back as a link, `POST /api/user-patterns` a pattern as a short link, and `/api/starters/<id>` gives each starter as a document; none of them keeps what it's sent, and the format and guide can't fall behind because they're made from the source.

What a drawing can be saved as is listed there by hand (What it can be saved as), and a test says when a format is missing.
When a document feature is added or changed, say so in the drawing guide too, and teach the checker any new way to get it silently wrong.
The drawing guide is what an AI reads before it draws, so it's kept current in the same change as the feature, every time: what the feature is and its fields under the part of the document it belongs to, and under What works whatever was learned making a picture with it.

## Add a starter

A `create…Doc()` in `src/doc/starters/`, listed in `STARTERS` (`doc/starters/index.ts`) and in `public/sitemap.xml`.
The schema test validates every starter.
Its link is previewed with its own picture, `public/og-templates/<id>.jpg`, which `node scripts/bake-previews.mjs` makes for those without one, with the dev server up (`templates/<id>` after it makes one again).
An artboard with nothing on it says `isEmpty`, and shows the editor's.
Each has a link, `/template/<id>`, which opens it without asking, as a link preview (see [Link previews](sharing.md#link-previews)); an unknown id just opens the editor as usual.
A starter is plain data made without a browser, so it can't load a font: signs in one are spelled with the letter outlines in `starters/lettering.ts`, which `node scripts/bake-lettering.mjs` writes from two of the app's fonts (run `pnpm check:fix` after).

`starters/textOnLine.ts` makes a real text on a line from those outlines (`textOnLine()`), which rides its line and is laid out again with the font once it's changed in the editor.
`starters/solar/solar.ts` is the Solar System: each planet a group that rides its orbit's path (`alongOrbit()`: every orbit is paced by its path's four points; a stretched one's path starts nearest the sun and its rider's laps are also eased by the curve `paceOnOrbit()` fits to an orbit's speed, so it hurries past the sun).
The comet's tails are trails, each left by a speck that rides the comet's path under its head.
A trimmed stroke is picked only where it's drawn (`drawnCurvesOf()`).

`starters/monaLisa/monaLisa.ts` is the Mona Lisa as a low-poly mesh: the painting is traced as outlines in shares of the artboard (`brightnessAt()` says how light it is anywhere), points are laid along those outlines and strewn between them closer where the face is (`spacingAt()`), triangulated (Bowyer–Watson), and each triangle is one surface of one shape, filled by the light at its middle through a navy-to-ice ramp; the wires are a second shape with the same point and edge ids, so the wiggle moves both alike, and the scan lights a brighter copy of the wires through a gradient in its stroke whose line (`gradientLine`) is keyframed down the artboard, so its trail fades out softly where a mask would cut hard.
`starters/spectrum.ts` is light through two prisms: each colour's way through the first glass is worked out by Snell's law (`refract()`), the sparks that ride those ways are the lights of both glasses and of the wall behind (each a share of one light where they coincide, by keyframed opacity), and each glass has a see-through front drawn over the sparks so they pass inside it.
`starters/streetKit.ts` holds what Neon Street is drawn with: a street in one-point perspective measured in metres, flat patches, neon tubes, lettering, katakana as single strokes.

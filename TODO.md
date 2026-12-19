# TODO

Planned work that has been discussed but not built yet, roughly in order within each section. Tick an item when it ships, and say what is still open. A change to how editing works or to the document format gets a short decision record when it starts (a few paragraphs: what, why, what was turned down); there are none yet.

## Interface

- [ ] **The look, next.** The interface was redrawn in neutral greys with colour kept for selection, keyframes and the playhead, plain standard wording, three control heights and one gutter, after several rounds of outside critique of screenshots. Still to do: the same critique of the states it hasn't covered since (colour and paint popovers, toasts, the text and paste dialogs, grouped layers), a light theme, and the dev-only `/kit` page, which still shows the old palette in its samples.
- [ ] **Groups, next.** Groups are in: Ctrl+G and Ctrl+Shift+G, a row to fold, name, hide, lock and drag, a click on the canvas takes the whole group (Ctrl+click one shape), copies of a whole group are a new group, an imported SVG comes in as one, and Neon Street is grouped. Groups hold groups, a group can be a clipping mask, and an imported SVG keeps its own groups and clip paths. A group fades, blends and takes effects as one. A group's opacity, position, rotation and scale take keyframes. Still to do: folding a group's tracks together in the timeline; finding a group from the command palette.
- [x] **Jump from the palette to a setting.** Ctrl+K offers Find in settings for what's typed, which opens the inspector's search on it, from every tab. Still to do: list the matching settings themselves in the palette.
- [ ] **Panels that move (owner's idea, 2026-12-16):** the layers sit over the inspector in one fixed column today. Let panels be dragged apart and docked where they're wanted (left, right, under each other, as tabs in one place), each folding to its title, with the arrangement remembered and a way back to the default. Resizing and folding the layers and the timeline are done.
- [ ] **Fold the side panel away entirely**, to a strip at the window's edge, and the same for the tool rail on a small window.
- [ ] **A small desktop window (owner's report, 2026-12-19):** the title no longer runs over the menus and nothing is pushed off the right edge. Still to do: between 900 and about 1000px a long options bar is cut at its right end and the timeline's Add keyframe is shortened, where they could wrap or fold into a More menu; and under 900px a desktop window gets the phone's layout (folded menu, panels in a sheet), which could wait until about 720px.
- [x] **The inspector in tabs.** One long scroll became four tabs (Shape, Style, Motion, Effects) under a header that names and renames what's selected and holds the search, which looks in every tab at once. A feature that's off (stroke, glow, dots, trail) is one row with its switch, rarely used fields are behind More, and a group shows its own settings alone, with a button that selects the shapes inside.
- [ ] **A pass over the whole interface for density.** With this much on screen: what is shown by default and what is folded away, how sections of the inspector are ordered and remembered, spacing and alignment of fields, what every panel looks like when it's narrow, what the empty and the many-selected states say.
- [ ] **Layers list at scale.** Drawing only the rows in view and keeping the selected shape's row in view are done. Still to do: show which rows have keyframes or effects without a row per track.
- [ ] **Timeline at scale, next.** The timeline lists the selected shapes (all that move when nothing is selected, or by its switch), folds a shape's tracks under its row, and searches shapes and tracks. Still to do: drawing only the rows in view, as the layers list does.

## Making something big by hand

Reviewed 2026-12-18 by building the Solar System's kinds of parts with only the editor (mouse and keys, in a real browser). The template is 252 shapes in 44 groups (11 of them clipping masks), 4,803 points, 23 texts, 96 effects, and 49 tracks holding 2,143 keyframes, 972 of them with an ease curve worked out by code. Verdict: the drawing can be made by hand, slowly; the motion can't.

What already works by hand: a planet (a disc, bands across it, grouped, masked by the disc) took 12 actions; gradients, glow, width profiles, text on a line, clipping masks, group effects (the sun's spin) and group opacity are all within reach of the panels. A duplicated or pasted group now keeps its own keyframes (it lost them until this review).

Built since (2026-12-18), each tried in a real browser:

- [x] **Move along a path.** A shape or a group rides a line a whole number of times per loop (Motion path in the inspector: laps, start, turn with path, reverse, back and forth). No keyframes; the line can be reshaped or animated after.
- [x] **A selected shape moves when dragged from inside its box**, and a small box drops its side handles so there's room to grab it.
- [x] **Work on many keyframes at once.** Reverse keyframes, Repeat keyframes to loop end, and Alt while dragging stretches the selected ones.
- [x] **Scatter.** Object → Scatter dots: a count of dots along a line (with a spread) or inside a shape, shown before it's made, reshuffled, in several sizes.
- [x] **Repeat.** Object → Repeat: the selection, groups and keyframes included, round a point or in a row, optionally as linked copies.
- [x] **Linked copies.** Edit → Duplicate linked (Ctrl+Alt+D): one drawing in several places. Points, paints, stroke, glow and effects are shared; name, place, turn, size and group are each copy's own. Unlink sets one free.
- [x] **Names that tell shapes apart.** Drawn shapes are numbered, and one name typed for several selected layers numbers them.
- [x] **Alt+drag copies keep their keyframes**, like Duplicate and Paste.

Left over from those, in order:

- [x] **An ease per lap, and trails.** A rider's trips along its line are eased (a named ease, or a curve of its own in the same graph keyframes use), and a rider can leave a trail: the stretch of its line just behind it, tapered, fading, longer with speed, with a glow and a blend. The comet's orbit went from 96 points to four, and its tails from two paths of 193 points with 388 keyframes to two trails. Left over: a trail is one flat color that fades (no gradient along it); only one trail per rider; a trail can't be picked or exported apart from its rider; the ease is one curve per trip, not a speed graph with several points.
- [ ] **Linked copies share shapes, not groups.** A linked group's copies each change with their own counterpart (a planet's bands follow the first planet's bands), but a shape added to one group isn't added to the others, and keyframes are each copy's own. Wanted later: a group as one linked thing.
- [x] **A repeat that stays live.** Repeat's Stays live makes the copies stamps along a circle (or a line, in a row), the original hidden, the first stamp on it, so the count, spacing and turn stay settings.
- [ ] **A scatter is made once too:** no brush that sprays dots while dragging, and the dots' sizes are a few steps, not a range.
- [ ] **A track can't repeat by itself:** Repeat keyframes copies them to the loop's end; a switch on the track that does it without the copies would stay right when the loop's length changes.

Not found wanting at this size: finding and selecting among 252 layers (search, groups that fold, pointing at a row outlines it, Zoom to selection, Alt+click and the right-click list for what's underneath), and changing the look of many shapes at once.

## Drawing

- [x] **Paint with a shape, and a repeat along a line that stays live.** A line's Stamps set copies of another shape or group along it (by spacing or count, sized, turned with the line, flowing along it as the loop plays, scattered, varied in size and turn), drawn live from that shape, so changing or animating it changes every copy. The brush has them too: the pencil lays stamps along each stroke and each Dot click places one. Object → Stamp along line sets it up from a shape and a line, Expand stamps makes the copies linked shapes of their own.
- [ ] **Facets with height (owner's idea, 2026-12-19):** facets today shade a surface by where it lies (toward an angle, or near a light shape), so everything near the light is lit. Give each point a height of its own (0 by default), so every surface has a tilt, and shade it by which way it faces the light as well as how near it is: a raised ridge then catches light on one side and falls dark on the other, and a light passing over turns the shading as on a real relief. Needs a way to set heights that isn't a chore (a field for the selected points in Edit points, a "raise toward the middle" for a whole shape such as a gem's table), a height for the light itself, and the same shading in `doc/facets.ts` so canvas and exports agree.
- [ ] **Kinds of light (owner's idea, 2026-12-19):** done so far: a light shines from its whole shape (a long shape is a ray, a wide one a panel), each light has settings of its own (Light section: shines from the whole shape, its lines, its middle or one point; strength; a reach of its own), and a light can be a spotlight (Cone: direction on top of the shape's rotation, width, soft edge, a beam drawn in the air; aimed and opened by handles on the canvas; the Spotlights template shows it). Still to do: shining from one chosen surface or edge of the shape; picking the point on the canvas instead of from a list
- [x] **Finer light on a coarse mesh (owner's question, 2026-12-19):** Facets has a Detail setting (0 to 3) that shades every lit surface in four times as many pieces per step, for drawing only; the surfaces and points stay as they are. Still open: it costs drawing time on large lit areas (playback slows at 2 and 3), and the finer pieces can't be picked or painted
- [ ] **Keyframes on facet detail (owner's idea, 2026-12-19):** let Detail be animated, so the light sharpens or coarsens over the loop. It's a whole number of steps, so it would jump between levels, and the higher levels slow playback
- [x] **Pattern generator (owner's idea, 2026-12-19):** Object → Generate pattern makes a background from settings, shown on the canvas as they change. Fourteen kinds picked by their pictures: meshes (triangles, shards, squares, hexagons, stripes, rays; one shape with a surface per cell, colored by a gradient (linear, radial, conic or spiral), mixed colors or facets), layers (waves, peaks, steps, rings, a color wash) and strewn shapes (bubbles, dots, blobs), with size, irregularity, colors, cell lines of their own width, color and style (solid, dashed, dotted), and a seed to throw again. It fills the artboard, the selection's box or the inside of the selected shape, on top or behind, and its group keeps the settings, so the inspector changes them or shuffles it later. Randomize throws a whole new pattern (kind, colors from eleven color sets, every setting). Color sets are chips to pick from (the die at the end makes a palette up), a margin keeps it inside its box, the last settings are kept between visits with a Reset beside Randomize, and it's reached from the first screen (Generate pattern, Surprise me), the tool rail, Shift+G and the right-click menu. Still open: motion built in (waves that drift)
- [x] **A page of its own for patterns (owner's idea, 2026-12-19):** `/patterns` is the generator by itself: the same settings beside a large picture of a chosen size, saved as PNG or SVG, sent as a link (the address holds the pattern) or opened in the editor. It can also fill the picture with a grid of random patterns (columns, rows, gap, background, Shuffle all). File → Patterns page goes there. Still open: a link to it from the first screen; pictures of what it makes on the page for someone who arrives cold; PNG larger than 4×.
- [ ] **Patterns, small things left:** the rail's button and the menus say Generate pattern even when a pattern is selected and they'll change it (say Change pattern then); random colors always run dark to light (sometimes the other way, or with a pale base); a Pattern button beside a shape's Fill in the Style tab, doing what the right-click menu's Fill with pattern does.
- [x] **One gradient system (owner's idea, 2026-12-19):** conic gradients, and spirals by their Spiral setting, are fills like linear and radial ones (stops, the gradient editor, handles on the canvas, keyframes, every export). Flat per surface, on any gradient, gives each surface the color at its middle; the pattern generator's gradient coloring is that fill, so it stays editable after Add. Still open: a conic or spiral gradient on a stroke; a spiral's SVG is heavy (a gradient per wedge); where a spiral's colours start over the edge is slightly stepped when still, and a see-through spiral can show faint spokes (drawing it by the pixel was tried: blurry and slow)

## Starting and saving

- [ ] **The New screen, next.** Shown when nothing was open last, and by File → New: a blank artboard from a size list or a custom width and height, an SVG or image to import, a document file to open, the templates, and the recent documents. Still to do: a way in for drawing with AI, once that exists (see AI below); nothing is shown for it until then.
- [ ] **Bring in an SVG and animate it, as a way in of its own (owner's idea, 2026-12-16):** importing an SVG and giving it motion works well and is unlike what other tools offer. Pasting is in: Ctrl+V on the canvas takes SVG code (alone or inside HTML), a copied SVG file, a picture or a screenshot, and File → Paste SVG code is a box for it. Still to do: a guided path (see its parts as layers, pick effects or let AI propose the motion), an address to fetch an SVG from, and `<text>`.
- [ ] **The saving flow, next.** Several documents are saved in the browser, each in its own slot: the New screen lists them to open, duplicate or delete, and starting something new never replaces what's open. A status at the top right says where its latest changes are and opens a small menu to save to a file; the name is renamed by clicking it. Save writes back to the file a document was opened from or last saved to where the browser allows it (Save as picks another), and remembers that file between visits. Still to do: remembering between visits whether a file has the document, a warning when the browser's storage is nearly full, and moving documents between browsers without files (needs the server).
- [ ] **Turn a picture into shapes (owner's idea, 2026-12-18):** an imported PNG or JPEG stays a picture today: it rides inside the document as data, so the file is as heavy as the picture and nothing in it can be recolored or animated part by part. Offer Object → Trace picture: find the areas of like color and their outlines, and make them shapes (one per color, each area a surface, curves fitted rather than a staircase of pixels), with settings shown before it's made (how many colors, how much detail, how smooth, leave out the background). Needs to be good on the two cases that matter: flat artwork such as a logo or an icon (few colors, crisp edges, should come out near exact) and a photo (posterized into a handful of tones, or as a low-poly mesh like the Mona Lisa starter's). The picture stays underneath, hidden, to compare.

## AI

- [x] **What a model needs to know to draw here.** `docs/drawing-documents.md` is the guide (the document's parts, how to build a picture from them, what has worked and what hasn't, what it costs), with a worked builder beside it; `pnpm doc:check`, `doc:build` and `doc:render` let whoever writes a document check it and look at it without the editor. Still to do: the same guide cut down to a prompt that fits a request to a model, and examples of descriptions with the documents they became.
- [ ] **Describe it, and AI draws it (owner's idea, 2026-12-16):** the Neon Street starter was written by AI as a document, and it holds up. Offer that to everyone: a description becomes a document (shapes, paints, glow, effects, keyframes) that is then edited like any other. Needs: a compact, documented way to write a document that a model can produce reliably (the starters' drawing kit is a start), checking and repairing what comes back (`repairDoc`), somewhere on a server to call the model from, and a way to pay for it or bring a key.
- [ ] **AI on what's already there:** animate the selection from a sentence ("make the sign flicker, then steady"), restyle (a palette, a line weight), name and group the layers of an imported SVG, tidy a traced drawing.
- [ ] **Let outside agents drive the editor:** the same commands the palette runs, described so an agent can call them, so a document can be built or changed from a chat.

## On the server

- [ ] **Pictures without a browser (owner's question, 2026-12-16):** `doc/` has no React and no DOM, so the Worker can already turn a document into SVG and animated SVG. A PNG needs a rasteriser that runs there (an SVG renderer compiled to WebAssembly); what to check first is that glow, blend modes and gradients come out the same as on the canvas, and the time it takes on a busy document. GIF could follow from PNG frames within a Worker's limits for short loops; video can't be made there (no encoder). First uses: a picture for a shared link's preview, thumbnails of saved documents, and an endpoint that takes a document and returns a picture.
- [ ] **Sharing by link:** a document kept on the server under a short id, opened read-only or as a copy. Needs storage (the app has no bindings today) and limits on size, since pictures travel inside the document.

## Selecting

On a par with the professional drawing and motion tools. Reaching what's under another shape is done: Alt+click goes one deeper each time, `[` and `]` step down and up through what's under the pointer, the right-click menu lists it by name, and the shape a click would take is outlined under the pointer.

Outline view (Alt+O), Solo (Alt+S), hiding and locking by key (the selection, everything else, and all back), Select same (fill, stroke, glow, effects) and outlining a shape from the right-click list are in.

- [ ] **Select same, further:** the same font, the same stroke width alone, the same group depth.

## Canvas

- [ ] **Resize the artboard, properly (owner's question, 2026-12-19):** the artboard's width and height can be changed in the Document tab, which is a canvas size anchored at the top left: the artwork stays where it is. Missing: choosing which side or corner the artboard grows from (a nine-point anchor), an image size that scales the artwork with it (points, stroke widths, glow, text, patterns, keyframed positions), fitting the artboard to the artwork or the selection, and dragging the artboard's edges on the canvas.
- [ ] **Crop to the artboard** is in (View menu, options bar). Consider dimming what's off the artboard instead of removing it, as a third state.
- [ ] **A camera.** If the artboard is to pan or zoom over a larger scene during the loop, that is a new animatable thing (the artboard's position and size), not a view setting.

## Exports

- [ ] **Video** is in (MP4 where the browser can make it, WebM elsewhere). Still to do: a quality choice, how many times the loop repeats, and checking the result in a browser that makes MP4.
- [ ] **Animated SVG at a chosen frame rate**, as GIF and video have.

## Checked only in headless Chromium so far

- [ ] Playback speed and the look of glow in a browser with a graphics card.
- [ ] Video export where the browser has an H.264 encoder.

- [x] **Width profiles.** A stroke's width can change along each line: tapers, a lens, a wedge, a pinch, or stops dragged by hand in the inspector. Dashes, gradients, glow, trim, exports and Outline stroke all follow it. Still to do: keyframes for a profile, a profile per edge, and a pen's pressure writing one.

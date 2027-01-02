# Gradients

Pictures of flowing color, drawn by the graphics card, to pull into shape by hand.

`GRADIENTS_ARE_LISTED` in `lib/app.ts` says whether the start page, menus, search engines and what language models read lead to them.
The site map and the README do too while it's on, and a test says so (`sitemap.test.ts`).
Beside it are `GRADIENTS_CAN_BE_SHARED`, for Copy link and short links (`docs/code/sharing.md`), and `GRADIENTS_CAN_HAVE_TEXT`, for writing in one. Both are off for now; links that are opened and text that's there work either way.

## What a gradient is

Where: `doc/gradients/`.

A gradient (`GradientSchema`) is a shape, a seed, its colors, the view of it, its look, and two lists: `bends`, what hands did to it, and `effects`, what lies over it.
It isn't a document of the editor's: nothing in it is a line or a surface, so it has no SVG, and it's kept, linked and exported by itself.

Lengths are in the picture's own units (`unitsOf()`), from its middle and up, so a gradient is the same at any size and grows into a wider or taller picture instead of being stretched.

Every shape is listed with its name, what it's thrown with and which colors suit it (`gradientShapes.ts`), every effect likewise (`gradientEffects.ts`).
The colors become a row of 256, mixed evenly to the eye (`gradientRamp.ts`).
The Rich blend goes round the wheel of hues instead of straight across it, so far ones never meet in gray (`richBlend.ts`).

**Links are versioned** as patterns' are (`editor/gradients/gradientLink.ts`): a change that makes the same settings draw something else raises the version.

## How it's drawn

Where: `render/gradients/`.

Drawn in WebGL 2, in two goes (`engine.ts`), and some effects have goes of their own in between.
1. The shape's own shader (`shapes/`) draws it in linear light into a texture of half floats.
2. The finishing shader (`finishShader.ts`) puts glass over that, and adds glow, tones, grain and a dither that keeps smooth color from showing steps.

Each shape is a program of its own (`programs.ts`), compiled beside everything else when it's first pointed at (`prepare()`).
What they share is in `shapes/common.ts`: the lattice noise is made from, places, light.
The lattice (`lattice.ts`) is what moves: its directions swing as the loop goes round and are back where they were at its end, so every shape loops without a seam.
Each place in it holds the next one's direction too, so `noise()` looks up two places and not four; `noiseSlope()` gives how steep it is as well, for less than asking three times.

Every shape has to be quick without a graphics card too, where a branch saves nothing and only a loop that ends does:
- **Numbers that are the same all over the picture** are worked out once (`shapes/known.ts`). `chance(4, 480)` and, in a loop, `chanceOf(i, 481, 6)` for one of six become a look at a list. A shape can also hand over what it makes of them, as Plume does.
- **A shape with several things in it** goes from one that's seen to the next, in a small loop that only looks for it, and draws that one in the loop round it. Front to back, it stops where nothing behind is seen.
- **Light that's thrown** (`shapes/lens.ts`) goes along some forty rays, and what falls between two of them is worked out at once, which keeps it smooth. Each of the three colors bends a little more than the last.
- **Without a card** the lattice is in whole floats, which are quicker to look up there; on one, half floats are.

`gradientStudio.ts` draws the small pictures, a few a frame.
A card takes far longer over the first picture of a shape, so it's shown each of them once while a gradient's just looked at (`useShapesAhead()`), and the Shape shelf is then full at once.

### What lies over it

Where: `doc/gradients/gradientEffects.ts`, `finishShader.ts`.

Each effect reaches the shader as its amount, its size and its angle, so most need only their own few lines there.
- **Frosted glass and Streaks** are one loop: each place is seen twenty times over, from all round it or from along one way.
- **Stars** come only where the picture is dark. Each glints a whole number of times in a loop, and rays stay upright however the sky is turned.
- **Dither** leaves few tones, with a screen of eight by eight dots between them.
- **Pixels** are squares of the picture that double in size toward one side.

### Two shapes

Where: `editor/gradients/secondShape.ts`, `pickedPairs.ts`, `render/gradients/meeting.ts`, `meetShader.ts`, `ui/gradients/shelves/SecondShapeTiles.tsx`.

A gradient can have a second shape (`moreShapes`, a list that holds one for now), with a seed, a size and an angle of its own.
Its size and angle are against the first one's, so it goes along with whatever is done to that; bends and the settings of the look are shared.
Each of the two is drawn as light into a picture of its own, and then one more shader makes one picture of them. Whatever lies over it, ribbons, lamps and trails too, knows nothing of there being two.
- **Over:** what's light in the second lies over the first, with its shadow on it.
- **Under:** the first lies on the second as thin cloth does on a form. Only the second's rise and fall is looked at, in a small soft picture of it (`formAt()`), so it's drawn at half size.
- **Light:** the second's light falls over the first.
- **Melt:** one becomes the other along a wide soft edge that flows, whose way goes by the second's seed.

Darkened or lit, a color goes on to the next of the gradient's own that's as dark or as light (`tintsOf()`), and never to gray. Multiplying the two, adding them up and bending one by the slope of the other all came out muddy or harsh.
Randomize gives one now and then, from pairs picked by eye (`PICKED_PAIRS`), and a fade, a mesh or a bloom never without one or an effect.
Many ready-made ones share their first shape's arrangement, so one is called by both of its shapes (`nameOfGradient()`).

One of two shapes takes about 1.2 to 1.9 times as long to draw as one. While it moves it's drawn in half as many looks as this machine keeps up with for one, or smaller (`pace.ts`).

### What hands did to it

Where: `doc/gradients/gradientBends.ts`, `bendShader.ts`, `liveBends.ts`.

`bends` is one list of four kinds, since what each does depends on those before it.
- **Stretch** (`pull`): one place pulled, turned and sized, and what's round it along with it.
- **Stir:** the way a hand went through the picture, which flows along with it and back on both sides, as liquid does. No color is ever squeezed out: the flow has no source.
- **Comb:** all of the picture dragged along by teeth, and back a little between them.
- **Drop:** a drop of one of its colors, going toward the others at its edge, which pushes the rest aside without squeezing any of it out. One in the middle of another makes a ring.

A shader of its own undoes them, last first: for every place, where it was before all of it.
A stir is cut into short steps for that (`bendSteps()`).
The answer is kept as a texture, so playing costs nothing more however much was done, and is worked out anew only when a hand does something.
It holds whole numbers, bit for bit the real ones, since every card can draw those.
Where threads get thinner than a pixel, the shape is looked at several times for that one.
In a drop there is no place it was: its tone is written there instead, past what any place is (`DROP_PAST`).

Live, a pull springs and a stir flows on for a moment where it was let go of; taken away, it flows back the way it came.
As it plays, all of that can be taken back and done again (`rewind`, `rewound()`): halfway through the loop the picture is as it was before any hand.

Moving the whole (`movedWhole()`) moves the bends too, so what was done stays as it was.

### A mesh

Where: `doc/gradients/gradientSpots.ts`, `gradientOfPicture.ts`, `editor/gradients/spots.ts`, `render/gradients/shapes/mesh.ts`.

A mesh is the one shape whose colors are put somewhere: `spots`, each a place, a tone and how far it reaches.
With none it's laid out by its seed (`spotsOf()`), until a hand moves one.
Waves change how far a color goes each way but never where it is, so it stays under its handle.

Place, the tool for them, takes hold of them as if they were drops (`spotsInHand()`), so dragging, sizing and the keyboard are the same code.
They lie before the picture is moved, turned, sized and bent, and `withSpotsInHand()` puts them back there.
While they're shown the loop is at its beginning (`comeBack()`), the one moment nothing sways from its place.

**From a picture:** its pixels are gathered into patches by color and place, and each patch is a color of the mesh.
What's colorful counts for more, or a patch of many colors would come out as mud.
A picture is picked in the bar under the picture (in the Shape shelf on a phone) or on the start page, dropped on either page or pasted; it never leaves the browser.

### Stronger colors, and black

Where: `render/gradients/wideColor.ts`, `widened()` and `blackness` in `finishShader.ts`.

Most screens show the colors of sRGB, and a wide one shows stronger ones too (Display P3).
A gradient with `vividness` is drawn for those where the window is on such a screen: at none its colors are the same to the eye as anywhere, and at most each is as strong as the screen's own, while gray stays gray.
A picture of it is saved with those colors in it, whatever screen it's made on, and a page it's exported as looks at the visitor's.
Videos, GIFs and the small pictures of it have the usual colors.
On any other screen the slider is greyed, since there would be nothing to see.

`blackness` takes what's dark to black altogether, without grain or the noise that hides stripes, so an OLED screen turns those dots off.

### Smooth edges

A picture is looked at many times, each a part of a pixel off, and those are averaged (`looks`).
A file takes them all at once, and the live one over the frames after it comes to rest, so it's quick in the hand and smooth when it's let go of.

### Several in one loop

Where: `doc/gradients/gradientLoop.ts`, `editor/gradients/loop.ts`.

A loop can go through several gradients, each becoming the next.
The ready-made ones hold none that was combed or stirred: on the way to the next that comes undone, which looks wild.
What was done alike to one and the next stays as it is (`stepsAt()`).
The one in hand is always the gradient itself, and `others` are those that follow it, in turn; `place` is which of the row it is.
So whatever changes a gradient changes the one in hand, and knows nothing of the rest.

On the way from one to the next (`momentAt()`) everything they share is halfway too: the noise, the colors, the settings, and what hands did, which is taken back on one as it's done on the other (`stepsAt()`).
Both shapes are drawn from that, and the lighter of them counts for more in each place, so it looks like one picture changing and not like two on top of each other.

How long a loop takes is `loopSeconds` over `speed` (`playedSecondsOf()`), which is what anything that plays or saves it goes by.
In a loop of several each has a `speed` of its own, for how fast it moves while it's there, and the loop takes as long as before (`swayedAt()`).
It's set under each one in the strip (`LoopStrip`), where a white line marks the one there is to see as it plays.
A shape that's too quick in the usual twelve seconds says how long it takes as it comes (`seconds` in `gradientShapes.ts`, as Clouds do).

Another one taken in hand is no step of undo, and the picture flows there round the loop.
Whatever changes the one in hand brings a loop that's paused halfway back to it.

### The sky's colors

Where: `doc/gradients/gradientDay.ts`, `editor/gradients/daylight.ts`, `ui/gradients/shelves/DayField.tsx`.

A clear sky has colors at nine hours of the day (`DAY`), and at any other it's on its way from one to the next (`skyAt()`).
Time of day, over the color sets, gives a gradient those of an hour, which are then its own like any others.
One that follows the clock (`followsDay`) has them by the hour it's looked at: `atHour()` is what's drawn, saved and changed, and the colors kept in it are only those it had last.
Any other color given to it ends that (`keptToDay()`).
A page it's exported as has the colors of every hour in it, and goes by the clock of whoever visits.
Loop the day is a loop of six in the one shape.

### Someone's own colors

Where: `doc/gradients/keptColors.ts`, `ownPalettes.ts`, `paletteStops.ts`, `paletteTaste.ts`, `editor/gradients/givenColors.ts`, `ui/gradients/shelves/OwnColors.tsx`.

A color can be kept (`isKept`), by the lock on the strip or K. It's the color that stays, not its place: whatever gives a gradient other colors puts them round it (`roundKept()`), at the place where they're most like it.
So anything new that sets colors goes through `roundKept()` or `palettesRound()`.

`palettesRound()` makes palettes that hold the kept ones exactly. It tries a few hundred ways through them in OKLCH, scores each (`tasteOf()`: mud, gray, red beside green and hard edges cost), and picks the best that are unlike each other.
It takes 5 to 80 ms and is only done when what's kept has changed. After a change to any of it, look at what it makes of a few dozen colors, olive, beige, gray and black among them.

Colors in any writing are read by `lib/colorsInText.ts`, pasted on the page or written under Your colors. Up to five given at once are kept, and one alone gets the best palette round it.
Copy colors writes them as a list, as variables or as a gradient (`writtenColors.ts`).

### Into itself

Where: `zoomedAt()` in `doc/gradients/gradientLoop.ts`, `openedAt()` in `render/gradients/shapes/common.ts`.

One that zooms grows as it plays while the same comes up inside it, and at the loop's end that's as large as the first was.
Both are drawn, and the shape writes beside its color how much of the inner one is seen at a place, which `lookedUp()` goes by.
So it opens from the middle outward, along with whatever was stretched.
What stays in its place is the shape's `heart()`: a flower's middle, what a shell winds round, or else where the picture was moved to.
Below nothing it goes the other way. In a loop of several it's left out, since that goes on to the next.

### Through a pattern

Where: `render/gradients/patternMap.ts`, `editor/gradients/patternOfGradient.ts`.

A gradient can be seen through any pattern, each cell of it a piece of cut glass.
It's an effect (`pattern`), which holds one of `GRADIENT_PATTERNS` by its kind, or someone's own as its whole link.

The pattern's display list is drawn as a map for the finishing shader: every cell in the color that says where its middle is and how light it is, and its lines under that.
A pixel halfway between two cells would say a place that's neither's, so the map's edges are hard (`sharpen()`), and the shader looks at an edge four times instead.
Maps are drawn in the patterns' worker and kept (`patternMaps.ts`): the picture goes on with the one it has until the next is there, so nothing waits as its size is dragged.

Open in Patterns takes the pattern along in the gradient's colors, and Open in Gradients brings one back in its own.
What makes patterns is large, so the gradient editor loads it only then.

### Only what it uses

A pattern and depth take long in the finishing shader, on a slow machine even where a gradient has neither.
So there are four of it (`finishOf()`), with each or without, and a gradient gets the least that all of its loop can do with (`finishPartsOf()`).

### Depth

Where: `render/gradients/nearShader.ts`, `doc/gradients/gradientGaze.ts`, `behind()` in `render/gradients/finishShader.ts`.

An effect (`depth`) that has the light parts of a gradient lie nearer than its dark ones, or the other way round.
From straight on nothing is different; looked at from aside, what's near slides over what's behind it.

How near each part is is a small map of its own, blurred evenly from the picture's light.
The finishing shader follows the look into that until it runs into something, so what's in front hides what's behind.
The picture's edges stay where they are, since there's nothing past them to see.

Where it's looked at from is a gaze (`TGaze`), and never part of the gradient: the pointer's place on the picture, how a phone is tilted, and as it plays a way round that begins and ends straight on (`gazeAt()`).
Files have that way round in them, and a web page follows the cursor or the tilt of whoever looks at it as well.
While only the gaze moves, the picture itself isn't drawn again.
Whoever asked for less motion sees it from straight on.

### Lamps

Where: `render/gradients/lampShader.ts`, `editor/gradients/lamps.ts`, `ui/gradients/stage/PlacedMarks.tsx`.

An effect (`lamps`) that darkens the picture and lights it with up to four lamps, as if its light parts were raised.
It's a pass of its own between the shape and the finish: what comes out is a picture of light like the one that went in.
So glass, a halo, a pattern and depth lie over what's lit, and know nothing of it.

How high a place is comes from how light it is, looked up at three widths, so both fine lines and wide folds catch the light.
Each lamp gives light by which way the surface faces, a shine, and a soft shadow behind whatever stands before it.
Brighter than a screen can show gives way for all three colors at once, so a warm lamp stays warm.

Lamps are in the picture's own units and stay where they are as the gradient under them moves.
As it plays they swing to both sides, every other one the other way, and are back where they began at the loop's start.
On the way from one gradient of a loop to the next, each goes to where the next one has it, and with a song they flare up on the beat.

### Focus, Rain, Downpour, Puddle, Stray light and Rays

Where: `render/gradients/over/`, `render/gradients/playPageOvers.ts`, `editor/gradients/effectPlaces.ts`, `ui/gradients/stage/PlacedMarks.tsx`.

Each is a pass of its own after the lamps and before the finish, with a shader in a file of its own.
They're drawn in the order of `OVERS`, each from what the last one made, and only those a gradient has are compiled.
To add one, put its kind at the end of `GRADIENT_EFFECTS`, what's set on it in `gradientEffects.ts` and its shader in `OVERS`: the engine, files and web pages take it from there.

A shader gets its amount, size and angle as every effect does, and besides that its `trait` (a third slider) and its `places`, by its kind's name.
Whatever moves goes by `turn`, which is 0 at both ends of the loop, and at an amount of 0 it must leave the picture as it was.
What's smooth but takes many looks is drawn into a small picture first (`small`): what melts away in Focus, and all of Rays.
Light that's added takes its color from the gradient's own (`toneAt()`), so it's never gray where it fades.
What falls does so as fast in a long loop as in a short one: a shader has how long the loop is (`lasts`), and fits a whole number of falls into it.
Each kind of rain has a `speed` of its own on top of that, the same one all round a loop of several (`atOneSpeed()`), so it can go faster than the gradient behind it.

The three kinds of rain: Rain is on a fogged window, Downpour is in the air before the picture, and Puddle is the picture seen in water.
In Rain all drops at a place are added up by how far inside each it is, so those that touch run into one.

Places are in the picture's own units, and are moved over it by hand and by the keyboard, as lamps are.
In a loop they go to where the next gradient has them.

Randomize and Variations bring them now and then, only on the shapes each is good on and within settings picked by eye (`editor/gradients/effectThrows.ts`).

### Trails

Where: `doc/gradients/gradientTrails.ts`, `render/gradients/trails.ts`, `render/gradients/trailShader.ts`.

An effect (`trails`) that lets light stay for a while where it was, so what moves leaves a trail behind it.
The picture itself stays as sharp as it was: the light left behind is only seen where it's lighter than what's there now.
In that light what's bright weighs more, so something dark that went over it doesn't wipe it out.

One that plays adds each moment to the trail it already has, a few in between when they're far apart.
One at rest has none to go on from, so its trail is made of many looks at earlier moments (`lookedBack()`), most of them near.
Both come to the same picture, so a film starts over without a jump and a still looks like the moment it was stopped at.

An edge is smoothed in the picture but not in the light behind it.
So beside its color is kept how light a place was before that, and an edge gets as much light as it has of its dark side.

### Ribbons

Where: `doc/gradients/gradientRibbons.ts`, `doc/gradients/gradientWeave.ts`, `doc/gradients/gradientCarried.ts`, `render/gradients/ribbonShader.ts`, `render/gradients/layers.ts`.

Shining cloth over the picture along a way a hand drew (`ribbons`), up to eight, in the gradient's own colors.
`ribbonPlaces()` makes places along them, closer together where a way turns, and rounds each corner by how wide the ribbon is.
The card draws a piece between each two of them, so a ribbon costs only what it covers.

`wovenOrder()` says which piece lies over which, so ribbons that cross go over and under in turn.
Where there's no room between two crossings to go from over to under, both are the same way: cloth never cuts through cloth.

They go along with all that hands and beats do to the picture under them, but for drops, which go under (`carriedAlong()`).
A ribbon is kept as it was before any of that, so its places are worked out anew on each frame that changes it.
What lies over what is settled once, before it's bent, or ribbons would swap while they're pulled.
One drawn on a picture that's bent already is taken back by the same way first (`takenBack()`), so it's where the hand drew it.

One that rewinds draws its ribbons and takes them back as it plays, and in a loop each gives way to those of the next (`ribbonsAt()`).
When another gradient comes in, its ribbons are drawn as those of the last fade.

#### Words

Where: `doc/gradients/gradientLetters.ts`, `doc/gradients/gradientWords.ts`.

A ribbon with a `text` writes it along its way, as large as there's room for.
A letter is the places a pen goes through, from the one before it to the next, so a word is one stroke, and dots and bars are written after it.
`strokesOf()` makes the strokes of all ribbons, each with whose it is: from there on they're drawn as plain ribbons are.
Capitals are written as small letters, accents stand over their letter, and a sign it doesn't know is a space.
Another letter is another entry of `LETTERS`: look at it between others, thick and thin, before it's kept.

### Cocoon

Where: `render/gradients/shapes/cocoon.ts`.

Up to five large round bodies, from the farthest to the nearest, each laid over those before it (Count says how many).
A body has its own light, that comes from about the same side for all of them: its edge is sharp there, with light gathered inside it, and goes off into nothing on the other side.
All lie in one plane that's bent a little, and each sways by itself.

### Fringe

Where: `render/gradients/shapes/fringe.ts`.

A band of light along a curve (`course()`), and rows of dots straight across it, so they fan out wherever it bends.
For every place `laid()` finds how far along the curve it is and how far off. Past the middle of a bend rows would meet, so there they go on side by side.
Dots are round in the picture however rows crowd together, and grow into the glow on one side: long and thin first, then one light.
The long rays are the strength of the rows told smoothly along the curve, and not more dots, which would end in cut edges.

### Another shape

1. Add its id at the end of `GRADIENT_SHAPES`, and its entry to `GRADIENT_SHAPE_LIST`.
2. Write its shader in `render/gradients/shapes/`, and list it in `shapes/index.ts`.
3. Add a few to `readyGradients.json`, before the extras at its end, and draw their pictures with `node scripts/bake-gradients.mjs <id>`.
4. Look at a hundred throws of it, wide and tall, and list the best twenty in `PICKED_THROWS`: Randomize gives only those.
5. Say in `gradientThrows.ts` which of the extras are good on it, whether one hue or pale colors carry it, and, where only some color sets do it good, which (`ONLY_IN`).
6. Look at a hundred of what Randomize gives altogether. What's muddy, bare or blotchy has a cause: take that arrangement, color set, effect or pair out.

Delta's streams part round openings (`parted()` in `shapes/delta.ts`): a place's distance across them is taken from the edge of the opening, so they crowd together there and their light adds up.
Each layer has three, in rows that never run into each other, since a stream would end in the open where two did.

### The live one

Where: `liveGradient.ts`.

It draws only when something changes or it plays, and never faster than the screen.
While it moves each pixel is the average of a few looks at it, as many as the machine has time for (`pace.ts`), and it's only drawn coarser where every frame takes long.
A few long frames, as when a shader is made, change nothing.
Every shader a loop needs is asked for as it's shown (`prepareFor()`), so nothing waits on the way round.
Colors glide to the new ones, another gradient comes out of the last.

A graphics card can take its context away at any time.
The live one draws again when it's back, and files are given up rather than saved black.

## The editor

Where: `routes/gradients_.editor.tsx`, `ui/gradients/`.

The picture fills the page, and the page is tinted by it, by very little (`gradientTint.ts`).
Its tools float over it, its colors lie on a rail under it, and Shape, Colors, Adjust, Effects, Pattern and Size open a shelf over its foot, so what's set is always seen on the picture itself.
Picking an effect or a pattern only ever adds it or shows its settings.
The checkbox on an effect's tile turns it on and off, and while the shelf is open it comes back as it was set.
On a phone held upright the shelf takes the place of the throws, which go beside the name as icons; held sideways it lies beside the picture.
What opens a shelf never moves as one does, and neither does the picture's size.
A change made while a loop of several plays goes to the one in hand and rests there, or it would be made out of sight.

Hands are in `stage/useHands.ts`: one finger does what the tool does, two pull, turn and size at once (with Stir, Comb and Move the whole picture).
Draw lays a ribbon (`editor/gradients/ribbons.ts`), joined by itself where its end comes back to its beginning.
To hands a ribbon is one more thing to take hold of, as a bend is and a color of a mesh (`editor/gradients/holding.ts`).
A drag is known only to the stage until it's let go, and is then one step of undo; so is a turn of the wheel.
All that hands do, the keyboard does: Enter takes hold of the middle, the arrow keys pull, `[` and `]` set the reach, `,` and `.` turn, `-` and `=` size, Delete takes away what's in hand. With Draw, Enter lays a ribbon across the picture.

Every ready-made gradient (`readyGradients.json`) has an address, `/gradients/editor#<its id>`, and so has every ready-made loop through a few of them (`readyLoops.ts`).

### Finding a ready-made one

Where: `editor/gradients/readyFound.ts`, `ui/gradients/shelves/ReadyShelf.tsx`, `ui/gradients/home/ReadyWall.tsx`.

Flowing color is what the gradients are about, so that's all the start page shows (`SMOOTH_GRADIENTS`, `SMOOTH_LOOPS`).
Flowers, spirals, blades, bubbles, cut stones and whatever is seen through a pattern, such as the city scenes, are extras (`isExtra`): the editor has them after the others and under a tab of their own.

There are hundreds, so they're under looks (`LOOKS`): cloth, metal, glass and so on, each a few shapes, or what lies over them.
One can be under two of them, and a new shape needs a look, which a test asks for.
In the file the flowing ones take turns by look, so the first few rows have some of everything.

A gradient is a shape with its colors and everything set on it; the shape is only what it's drawn as.
The name in the editor opens the gradients, and Shape changes the shape of the one in hand.
They're found by name, shape, color, what lies over them, and by dark, light or vivid.
Those three are seen on the baked pictures and written to `readyTones.json` by `scripts/bake-gradients.mjs`, since the colors alone don't say which of them fills the picture.

### Randomize

Where: `editor/gradients/gradientThrows.ts`, `pickedThrows.ts`.

Every one of them should be worth keeping, so little is left to chance alone:
- **How a shape is arranged** is one of twenty or so picked by eye, each kept as the seed its settings are thrown from. A change to what a shape is thrown with makes others of them, which are then picked anew.
- **Its colors** run through several hues. A set of one hue (`isPlain`) only comes on shapes with enough to see without, and a pale one only where it's still a picture. Those that go from blue straight to red (`LEAPING`) stay off clouds and rock, which are only blotches in them.
- **At most one thing lies over it** (`EXTRAS`), each only on the shapes it's good on.
- **It's always flowing color**: never a shape that's an extra, and never a pattern.

After a change to any of these, look at a few dozen, wide and tall.
Shuffle is another matter: it keeps every setting, and only the seed is new.

### Variations

Where: `editor/gradients/variations.ts`, `ui/gradients/stage/VariationsView.tsx`.

The gradient in hand in the middle and eight others round it, to choose instead of setting.
Close ones are one step away each, one of them an effect laid over it. Far ones keep its shape or its colors, and Mix is what it has with another one of the eight.
All come from a seed, so the same one gives the same eight.
What hands did to it, its effects and the loop it's in are kept.
The keys are those of the patterns' variations: 1 to 8, and M for eight more.

### Full screen

Where: `ui/gradients/stage/useFullScreen.ts`, `useAwake.ts`, `FullScreenBar.tsx`.

The picture alone, still in hand and still played, filling whatever shape the screen has.
The gradient keeps its own size meanwhile, so nothing of it is a step to undo.
An iPhone gives no page the whole screen, so there it fills the window.

### Roam

Where: `ui/gradients/roam/`, `editor/gradients/roaming.ts`, `render/gradients/roamPlayer.ts`.

From the gradient in hand it goes slowly on into another, and another, over the whole screen, until someone ends it.
The editor's tools and the start page each have a button for it, and what's in hand stays as it was until one that's shown is opened.
It's no part of a gradient, so links, exports and the web page know nothing of it. What's chosen on its bar is kept in the browser.

`createRoam()` chooses what comes next, from the ready-made ones and from those Randomize throws, a few thrown between frames.
- **It follows from the last:** near it in color, or of what moves alike, about as light, and turned by little, since the whole picture turns on its way there.
- **Calm and strong ones take turns** (`RHYTHM`), by what each shape is like (`CHARACTERS`), which was measured. A new shape needs a line there, or it's taken for one in the middle.
- **Nothing comes twice,** and no shape comes again within the last six.
- **Only what stays whole on the way, and smooth:** `belongs` and `isSoft` leave out bends, ribbons, most effects, two shapes that don't lie calmly together and hard dark edges.
- With Similar colors all are near those of the first, or have the first one's own.

After a change to any of that, look at a sheet of a hundred in turn, and at some halfway from one to the next.

`createRoamPlayer()` plays them, as loops of two (`others`), which is how one gradient becomes the next.
How far they sway is told apart from how far on the way they are (`swayed`), so each can stay for ten minutes and still move.
The next one is chosen and made ready right after the last has come.
A shader the card doesn't know holds it up twice, as it's put together and as it's first drawn with, by up to a tenth of a second or more, and nothing on the page can go round that.
So the picture softly comes to rest for it (`HUSHES`), the shaders are made one by one (`prepareBit()`) and drawn with into tiny pictures of their own (`tryOut()`), and then it goes on. While a sound is heard it doesn't rest.
What was tried out once needs none of that again (`knows()`).
On the way only one of the two is drawn in each frame (`anew`), so that costs hardly more than one by itself.
It's never drawn better than with two looks, and a fast screen shows each frame twice, to be left on for an evening.

It moves to the sound in the room too, from the microphone on its bar: the player's `hear()` takes what `useRoom()` hands out.
- One that was listened to in the editor goes on being listened to, by the same microphone. A song waits.
- Paused, the microphone is off until it plays again. Out of sight it's off too, but Roam goes on without it, and it's off once Roam is closed.
- While a sound is heard both of the two on the way are drawn in each frame, a little smaller, so a beat goes evenly through them.
- A change that's nearly due begins on a strong beat, three seconds early or late at the most.

### To a song

Where: `doc/gradients/gradientSound.ts`, `render/gradients/song.ts`, `ui/gradients/song/`.

A song is read where it is and never leaves the browser. It's no part of the gradient, its link or its undo.
`soundOf()` hears it once, all of it: how loud its low, middle and high parts are a hundred times a second, and each beat.
`heardBy()` makes of that what the gradient is at any second of it, so what plays, a still and a film are the same picture.
Low sounds make it larger and lighter, high ones give it a film of color, and it moves faster the louder it is.
Each beat swells it somewhere and sends a wave out from there. Those are steps of a bend no hand can make (`RIPPLE`), after all the others.
Beats says which part of the sound those are taken from (`BEAT_SOURCES`), and Strength how much all of it does; a film goes by both.
A video of it has the song's sound, in whichever of AAC and Opus the browser can write.

### To the room

Where: `doc/gradients/gradientRoom.ts`, `render/gradients/room.ts`, `ui/gradients/song/useRoom.ts`, `RoomBar.tsx`, `RoomHeard.tsx`, `RoomButton.tsx`.

The microphone does to a gradient all that a song does (`movedBy()`), without knowing what comes next.
`createRoomEar()` hears it a few samples at a time, as each frame asks for what's new, through the same filters a song goes through.
- **Loud and quiet:** each part is turned up or down by how loud and how quiet it was in the last eight seconds. What's steady, as a fan is, hardly moves it, and one clap changes nothing.
- **Beats** are told as soon as they're sure, half as hard as the hardest lately at least, so someone who speaks doesn't send out a wave with each syllable. Their waves are softer than a song's.
- **Its loop** isn't at a time of the sound's but goes on faster or slower (`speed`): slowly in silence, and never with a jump.

It's on only while it plays: Pause, another page and a page out of sight turn it off at once, and Play turns it on again. What was heard last then dies away (`isSettling`).
Nothing of it is kept, so there's no sound to export: a picture is as it's seen just then, and a video is of the loop.
One song or the room is followed at a time (`useSound.ts`), and a song waits while the room is. The screen stays on as either plays (`lib/keepScreenOn.ts`).

### Saved ones

Where: `editor/gradients/savedGradients.ts`, `ui/gradients/shelves/ReadyShelf.tsx`.

Kept in `localStorage` as their links, which hold all of a gradient and its loop, so what opens old links opens these.
A link that asks for more than there is opens as near to that as can be (`editor/gradients/mendedGradient.ts`), so nobody loses one to a number out of range.
They're beside the ready-made ones under the gradient's name, and on the start page above the loops.
One a browser can't open is left out of the list but never thrown away.

## The start page

Where: `routes/_gradients.tsx`, `ui/gradients/home/`.

It opens on one of a few (`heroes.ts`, which holds only their names, since it comes with every page of the app), picked on the server so its picture is there before any script, and the live one fades in over it.
It can be stirred right there, by the very stage the editor has (`isBare`).
Nothing moves until someone stirs it or presses Play, which goes on through a few that suit it in one loop.
A hand on it stirs all of those at once (`loopOf` of the stage), so it plays on meanwhile, and what was stirred stays.
The loop is only how it's played: a step to undo holds the one gradient.
The examples under it are those of flowing color, and the first of them fill a few rows until all are asked for.
All of them have an address, `/gradients/examples`, with what's looked for on it (`?look=glass&q=red`, `useGradientsWall.ts`): Show all goes there, and so does choosing a look or searching.
It works as the patterns' wall does and shares its parts: the address (`ui/shell/useWallAddress.ts`), the arrow keys (`useExampleKeys.ts`) and coming to the examples (`ui/shell/ComeToExamples.tsx`).
Some are as large as four (`WALL_GRADIENTS`), and have a larger picture for that.

### Each has a page

Where: `routes/gradients_.$id.tsx`, `ui/gradients/home/ExamplePage.tsx`, `editor/gradients/readyPages.ts`.

`/gradients/curtain-call` is one ready-made gradient, large and live as on the start page (`Hero.tsx` is both), with its colors to copy and others of its look under it, those nearest in color first (`readyLike()`).
A loop has one too (`/gradients/day-at-sea`), so no two of either share an id, and the gradients it goes through are under it.
What's done to it there comes along to the editor, and as it came it opens there by its id.
The arrows and the arrow keys go on to the next of those it was found among: what was looked for is in the history's state (`gradientsFrom`).
Each takes the last one's place in the history, and the page stays, so the first goes over into the next (`ExampleInHand`).
A tile of one leads there wherever it's shown, but for those in the editor's shelf.
Its link is previewed with a card of its own, `public/og-gradients/<id>.jpg`, a loop's with its gradients side by side.
`node scripts/bake-gradients.mjs <id>` makes it along with its pictures and adds its page to the site map; `cards` and `loops` make all of them anew.
An id is public, so it's for good.

## Exports

Where: `ui/gradients/export/`, `render/gradients/gradientFiles.ts`, `render/gradients/gradientPages.ts`.
- **Picture:** a PNG, JPG or WebP, drawn anew at up to 8K, the most a browser draws in WebGL.
- **Set:** one picture for each of the sizes picked (`GradientSet.tsx`), all in one ZIP (`lib/zip.ts`).
  Each is made for its shape (`composedIn()` in `editor/gradients/composed.ts`), not cut out of the one in hand: words and ribbons that are all in the picture stay in it, and what runs off its edge still does.
- **Video and GIF:** made by what makes a document's (`exportVideo()`, `exportGif()`), which are handed frames from here.
  Each frame is drawn by `gradientFilm.ts`, for the file and for the preview in the dialog alike (`FilmPreview.tsx`), which plays over and over.
  Highest quality keeps the grain, which the steps under it smooth away.
  A GIF has only 256 colors, and a whisper of grain hides the steps between them.
- **Time lapse:** a video or a GIF of how it was made, from the steps there are to undo (`editor/gradients/timeLapse.ts`), since the last time another gradient came in its place.
  Those are one long loop with each at rest, and in a loop that builds up (`buildsUp`) what two of them have alike stays while the rest is done.
  The last of them gives way to the gradient itself, which plays for the end of the film.
- **Web page:** one file with the shaders in it that plays the gradient (`playPage.ts`, with what it needs of the rest in `playPageParts.ts`), or the same as code to paste into a page of one's own (`gradientCode()`).
  Whoever looks at it stirs it with the cursor, if that's chosen, always or only while it's pressed, and it settles again.
  Scrolling over it can size all of it or the stir; it does nothing unless chosen, since a page around it may scroll.
  It isn't drawn while it's out of sight, and stands still for those who asked for less motion.

# Animation

Keyframes, effects, motions and playback.

## Animated values are written through writeAnimated

Where: `editor/animating/animate.ts`; from UI code, `changeAnimated` in `editor/animating/change.ts`.

A property with a track gets a keyframe at the playhead instead of a new base value (and with Auto-key on, any animatable property does).
Never write an animatable property straight into the document from UI code, or the edit vanishes on the next frame.
Panels show a shape as `poseShape(doc, shape, time, false)` has it: its keyframes applied, its effects left out.

## Playback

In the editor the playhead runs between frames (`setTimeBetweenFrames`), so motion is as smooth as the screen; pausing, scrubbing and exports are on whole frames (`setTime`).
How fast it plays is the document's own (`animation.speed`, `doc/animation/speed.ts`; not there at 1×), with every time in it as it is: what plays goes by it, and a file is made of the loop as long as it takes to play (`atOwnSpeed()`).
`SpeedMenu` (`ui/timeline/`), beside Play, sets it in the timeline, on the patterns page (`motion.speed`) and for a gradient (`speed`), and is the one way to.
The `playsInFrames` preference plays frame by frame instead, to preview what a GIF or sprite sheet will look like.

## Nothing plays by itself (owner's rule)

Whatever is opened, arrives by a link or stands on a page (a shared pattern or document, a template, an example, a page's large picture) is still until someone presses Play, since a page that starts by animating is a bad first look on a slow computer or phone.
It's still at a moment with something to see, and its Play says the word beside the icon.
What someone does to it may move it: pointing at a tile, switching a motion on, opening a dialog that previews motion.

## Add an effect

Its kind in `EffectKindSchema`, its name, description and defaults in `EFFECTS` (`doc/animation/effects.ts`), and what it does to a posed shape there.
It must come back to where it started after one loop: drive it with `loopPhase(effect, time, duration)`, never with raw time.

## What can be keyframed

Where: `doc/animation/animatable.ts`.

Nothing is listed.
A property is the path of a setting in the shape (`transform.x`, `stroke.dashLength`, `glow.color`, `fill`, `effects.<effect id>.amount`), and every setting `ShapeSchema` (or `GroupSchema`) holds as a number, a colour, a position or a paint can be keyframed by its path: the schema is walked once (`settingsUnder()`), which also gives each number's range, kept to on every write (`writePath()`).
So a setting added to the schema is animatable with no more code; `LEFT_OUT` names the few that mustn't be (text, the counts that keep a loop seamless).
Switches and choices don't blend, so they aren't keyframed.

Two names reach what a path can't: `pt:<point id>` and `surface:<key>`.
The document's own settings are keyframed the same way: a track whose `shapeId` is `DOCUMENT_ID` holds keyframes of the background by its path (`background.patternSize`, `DOC_PROPERTIES`), `ownerOf()` gives the document as an owner (`docOwnerOf()`), `poseBackground()` gives the background as it is at a time, which is what the display list draws and the Document tab shows, and the timeline lists it as a row named Document when nothing is selected.
To make a field of the inspector keyframable, give it a `KeyButton` with the path and write through `changeAnimated()` (a look's field: `keyButton(target, path, name)` and `target.set(path, value)`), and check the display list reads that setting from the posed shape (`IPosedShape.shape`), not the stored one.
A group is keyframed exactly like a shape, in tracks whose `shapeId` is the group's id: `ownerOf()` (`editor/animating/animate.ts`) finds either, `poseGroup()` gives a group as it is at a time.

What paints is keyframed whole: a keyframe of `fill`, `stroke.paint` or `surface:<key>` holds a paint, and `mixPaints()` (`doc/look/mixPaint.ts`) blends two of a kind, or a colour with a gradient; other pairs change over at the second keyframe.
A surface's track follows it when an edit renames the surface (`surfaceTrackRenames`, run by `commit()`).

## The timeline

Where: `ui/timeline/Timeline.tsx`.

It lists the selected shapes (every shape that moves when nothing is selected, or when the `timelineShowsAll` preference is on), each with a row of its own that folds its tracks away, and a search that keeps shapes by name and tracks by label.
Only the shapes in view are drawn (`ROW_HEIGHT` in `ui/timeline/Timeline.tsx` must match `--row-height` in its stylesheet).
The ruler scrubs and leaves the keyframes picked as they are; on a lane a click moves the playhead and lets go of them, and a drag boxes keyframes (each diamond names its keyframes in `data-key-ids`).
A new keyframe takes the easing of the `newKeyEase` preference (`setKey()`'s default; Ease in and out unless changed), and one already there keeps its own.

Select all and Deselect all mean the keyframes it lists after a press in the timeline, and the shapes after a press anywhere else (`editor/animating/timelineInHand.ts`: a press listener says which, and the timeline says which keyframes it lists).
Copy takes the keyframes picked there before it takes shapes (`copySelectedKeys()`), and Paste gives back whichever was copied last.
Keyframes are pasted onto what they came from (a shape, a group, the document), or onto the other shapes or the other whole group selected (`otherTargets()`), those settings it has; the document's only ever go back to it.
A keyframe's `ease` is a named one or `custom` with its own `easeCurve` (two handles of a curve from 0,0 to 1,1, `easeAlongCurve()` in `doc/animation/easing.ts`), edited in `ui/dialogs/EaseDialog.tsx`.

Keyframes past the end of a shortened loop stay in the document; `keysPastEnd()` counts them and `fitKeysToLoop()` squeezes all keyframes into the loop.
The Length field goes through `setLoopLength()`, which with the `lengthStretchesKeys` preference (on by default, the link button beside Length) moves every keyframe with the loop's end, so a longer loop is a slower animation; `retimeDoc()` (`doc/animation/retime.ts`) is the same thing done to a whole document.

## Moving along a path

Where: `doc/animation/follow.ts`, `editor/commands/follow.ts`.

A shape or a group has `follow` (`FollowSchema`: the line's id, laps per loop, where it starts, whether it turns with the line, reversed, back and forth, its pace, an offset from the line), null when it rides nothing.
`pace` is `even` (one speed along the line's length) or `byPoints` (the same time between each pair of the line's points; `distanceOfShare()`).
It's not keyframes: `poseFollowers()` in the display list, after the groups are placed, carries a shape by its origin and a group by the middle of everything in it (as the document has it, not as it's posed, so what moves inside doesn't shake it) to where `shareAlong()` says it is on the line as that line is drawn at the moment, so the line can be reshaped, moved or animated after, and an outer group is carried before what's inside it (a moon on its own line around a planet on another).
The inspector's Motion path section sets it: Pick on canvas, beside the Path field, asks the Select tool for a line (`pickLine()`, which any feature that needs a line clicked can use; `lineUnder()` in `tools/shared.ts` finds it), and the overlay draws a selected rider's line dashed.

The Path field itself (the kit's `PickField`, a dropdown with a search) chooses the line by name.
`ease` (with `easeCurve` when `custom`, edited in the keyframes' own `EaseDialog` as the dialog `lapEase`) paces each trip along the line in time; it belongs to the line from its first point to its last, so `startShare` is then how far into the trip's time the rider starts.
`trail` (`TrailSchema`) is what a rider draws behind itself: `trailRuns()` traces back through where the rider has just been and gives the stretches of the line that covers (more than one just after it starts over on an open line or turns round), `poseFollowers()` makes them outlines on the page (`trailBands()`, one band a step fainter than the next when it fades) and keeps them on the scene (`IScene.trails`), and `buildDisplayList()` draws each just under its rider as a draw group named `<rider id>:trail` (its `drawnWithId` is that shape), with the rider's opacity, layers and masks.
A trail isn't a shape: it can't be picked.

Dragging a rider with the Select tool slides it along its line (`slideRidersTo()` changes where it starts, found by `startFor()`); with Ctrl it comes off the line where it is and moves freely, and Release (`releaseFollow()`) likewise leaves it where the line had it.

## Ready-made motions

Where: `doc/readyMotions/`, `editor/animating/readyMotions.ts`, `ui/dialogs/ReadyMotionsDialog.tsx`.

Animation → Add motion (Shift+K; also in the Motion tab, the canvas's menu and the message after an SVG is imported) puts a whole choreography on the drawing or the selection.
Each motion is an `IReadyMotion` (`comesIn.ts`, `staysAlive.ts`) whose `make()` writes ordinary tracks and effects through the stage it's given (`stage.ts`): the parts in the order they go (`findParts()` in `parts.ts` decides what moves by itself), what lies on each other gathered into bodies that never come apart (`bodiesOf()`), and each part's turn, eases included (`EASE` in `timing.ts`).
The first part's turn begins with the motion, whichever part chance makes the first.
Light that passes over a drawing is one band across the page (`frontAcross()`, `glintedPaint()` in `paints.ts`): a plain colour is lit itself, and anything else (a gradient, a mesh, a mirrored shape) gets the same band on a see-through copy right over it (`coverOf()`), so all of it is lit at the same place and moment.

The stage ends every track on the value it starts with, so a motion can't break the loop; one that can't suit a drawing says why (`whyOff`), after adapting as far as it can (a fill with no stroke gets a hairline that draws itself and fades).

### What the document keeps

The document keeps which motions it has in `animation.readyMotions`, a list, each with its settings, everything it changed with the value before (`changes`), what it made (`madeIds`) and a `fingerprint` of what it wrote: `withoutReadyMotions()` takes them off by that, leaving the drawing as it was, `withReadyMotions()` takes the old ones off and puts the new ones on, and `isChangedByHand()` says whether what one wrote was changed since, in which case `applyMotions()` asks first.
Keyframes made by hand are never changed: a motion's go beside them on the same property where theirs fall clear of them (`mergedKeys()`), and otherwise that property keeps the hand-made ones alone.
A word that a motion took apart is still one thing: the word waits hidden under its letters, and `withWordsInStep()` (`keepUp.ts`, run by every `commit()` after texts are laid on their lines, `setDocFollower()` in `editor/commands/text/`) makes the letters again when it's written, set or moved otherwise, with keyframes changed by hand carried over, and gives it a look that was changed alike in all of its letters.
A motion that has nothing it suits for a moment (a name typed over is one letter first) stays in the list and waits (`withReadyMotions()`).

`wordOfLetters()` says which word shapes are letters of, so a double click on one, and Edit text, open its words.
A change to the document that scales lengths or times has to keep the list in step (`withMotionsScaled()`, `retimeDoc()`).

### The dialog

The dialog shows the result by the store's `preview`, whose `loopLength` is the loop playback goes by meanwhile, and the drawing in every tile by `render/playing/motionTiles.ts` in a worker: only the tiles in view, each given one picture first, then in turn for as long as a round lasts, the next round once the page has shown the last.
A round that took longer than a frame is followed by a rest twice as long, or the small pictures of a drawing with hundreds of shapes take half the frames of the large one.

### Heavy and copied shapes

A shape with very many paints of its own (`isMesh()`) is never keyframed paint by paint, only as a whole; Draw gives it a copy of its lines, each in the colour of a surface beside it, that draws itself while the mesh comes up (`drawMesh()`).
A motion that goes by where things are asks where they're drawn: every copy a symmetry makes counts, a copy made for a shape that rides a line rides it too, and what rides (`rides()`) is never shown through a window that stays where it was measured.
A linked copy's own look is changed by a keyframe, since a setting would change the others.

### Adding a motion

To add a motion, write its `make()`, list it, and look at it as frames side by side on drawings of several kinds (a wordmark, a badge, a line icon, a picture of many parts, one shape, and something mirrored, something riding a line and a mesh) before anything else, then in motion: export it as a video and step through it at 25 frames a second.
Something moves in the first tenth of a second, turns overlap, it settles, going out leaves rather than runs back, and at 100% it's seen at once in a GIF 200 px wide; `readyMotions.test.ts` checks that every motion closes and comes off again.

## Retiming keyframes

Where: `doc/animation/retimeKeys.ts`.

Reverse keyframes and Repeat keyframes to loop end (Animation menu) work on the keyframes selected in the timeline, and Alt while dragging one stretches the selected ones about their far end (`stretchedTimes()`).

## Named animations

Where: `doc/animation/clips.ts`, `editor/animating/clips.ts`, `ui/timeline/ClipMenu.tsx`, `ui/timeline/ClipBars.tsx`.

Parts of the loop with a name ("Walk"), to play and export alone, one system for drawings and pixel pictures.
A drawing's are times (`doc.animation.clips`: `id`, `name`, `start`, `end` in seconds; not there until there's one), which go with the loop when it's stretched (`retimedClips()`) and are kept when it's cut short, as keyframes are; a picture's are runs of its frames (`pixels.clips`), so they go where the frames go.
Whoever shows, plays or exports them asks `clipTimesOf()`, which gives both as times inside the loop.
The one in hand is the editor's (`useClipInHand`), never the document's: Play goes round in it.

The timeline draws them as bars over the lanes (a drag moves one or an end of it, each drag one undo step), and `ClipMenu` is the one menu, in the timeline's bar and in the frame strip.

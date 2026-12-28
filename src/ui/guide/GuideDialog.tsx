import { type ReactNode, useState } from "react";

import { useEditor } from "#/editor/store/store";
import { APP_NAME } from "#/lib/app";

import { Dialog, Kbd, TabPanel, Tabs } from "../kit";

import styles from "./GuideDialog.module.css";

type TChapter = "start" | "draw" | "look" | "animate" | "import" | "export" | "icon";

const CHAPTERS: { value: TChapter; label: string }[] = [
	{ value: "start", label: "Start here" },
	{ value: "draw", label: "Draw" },
	{ value: "look", label: "Fill and style" },
	{ value: "animate", label: "Animate" },
	{ value: "import", label: "Import" },
	{ value: "export", label: "Export" },
	{ value: "icon", label: "Make an icon" },
];

const Topic = ({ title, children }: { title: string; children: ReactNode }) => (
	<section className={styles.topic}>
		<h3 className={styles.heading}>{title}</h3>

		<div className={styles.text}>{children}</div>
	</section>
);

const StartChapter = () => (
	<>
		<Topic title="Shapes">
			<p>
				A shape is a set of points joined by straight or curved lines. Where lines close a loop,
				they form a surface that you can fill. You can animate a shape's position, colors, stroke
				and individual points with keyframes. Effects add looping motion without keyframes.
			</p>
		</Topic>

		<Topic title="Documents">
			<p>
				Documents are saved in this browser as you work. <b>File → New…</b> lists them. From there
				you can open, duplicate or delete a document. For a file you can back up or share, click{" "}
				<b>Autosaved</b> at the top right or choose <b>File → Save</b>. In browsers that can write
				to your files, Save goes back to the file the document was opened from or last saved to, and{" "}
				<b>Save as…</b> picks another; elsewhere it downloads a copy. To always download a copy,
				turn off <b>Save to the same file</b> in <b>Edit → Preferences</b>. Click the name to rename
				the document.
			</p>

			<p>
				<b>File → Close</b> goes to the start page, which has your last document, the others, the
				templates and a place to draw: a line drawn there turns into patterns beside it, and{" "}
				<b>Open in editor</b> makes a document of it.
			</p>
		</Topic>

		<Topic title="Search and groups">
			<p>
				<Kbd>Ctrl+K</Kbd> searches commands, view options, templates, layers and groups. Type a few
				letters and press <Kbd>Enter</Kbd>; <b>Find in settings</b> there opens the inspector's
				search with what you typed. The layers list and the inspector each have their own search
				box. <b>Search layers</b> (<Kbd>Ctrl+F</Kbd>) filters the layers by name.{" "}
				<b>Search settings</b>, the magnifier beside the selection's name, searches every tab of the
				inspector at once.
			</p>

			<p>
				<Kbd>Ctrl+G</Kbd> groups the selected shapes. A group is one row in the layers list that you
				can fold. Hiding, locking or dragging it affects every shape inside. Click a grouped shape
				on the canvas to select the whole group. Hold <Kbd>Ctrl</Kbd> and click to select a single
				shape. <Kbd>Ctrl+Shift+G</Kbd> ungroups. Groups can hold other groups: group a selection
				that includes a whole group, or drag a row onto an open group in the layers list.
			</p>

			<p>
				A diamond at the end of a layer's row says it has keyframes, and a wand that effects are on.
				A folded group's row shows them for everything inside it.
			</p>

			<p>
				<b>Object → Make clipping mask</b> <Kbd>Ctrl+Alt+M</Kbd> groups the selected shapes and
				makes the bottom one a mask: the others show only inside it. The mask keeps its own fill and
				stroke, and can be moved and animated like any shape. <b>Release clipping mask</b> shows
				everything again.
			</p>

			<p>
				Double-click a group on the canvas to step into it. Its shapes are then selected one by one,
				shapes you draw join it, and everything outside it is drawn faint and can't be selected.{" "}
				<Kbd>Esc</Kbd>, a click on nothing, or <b>Exit group</b> in the options bar steps back out.
			</p>

			<p>
				With a whole group selected, the inspector shows the group's own settings.{" "}
				<b>Select shapes inside</b> steps into it with every shape in it selected, to change their
				stroke, fill or effects together; a double click on the group steps in too, and{" "}
				<Kbd>Ctrl+A</Kbd> there selects everything in it. The group's opacity fades it as one, so
				its shapes don't show through each other, and its blend mixes the whole group with what's
				under it. Its effects spin, pulse, float or fade the group around its own middle, and its
				transform moves, turns and resizes the whole group around its middle. The diamonds beside
				these and the group's opacity set keyframes, so a whole group can fly in, spin or fade as
				one.
			</p>
		</Topic>

		<Topic title="Selecting">
			<p>
				A click selects the top shape. Pointing at a layer in the list outlines it on the canvas,
				and a group's row outlines everything in it. With <b>Auto-select</b> off (in the bar above
				the canvas), a drag moves what's already selected wherever it starts, and <Kbd>Ctrl</Kbd>{" "}
				selects for one press: for a shape picked in the layers that something else covers. To
				select a shape underneath, hold <Kbd>Alt</Kbd> and click again. Each click goes one shape
				deeper. <Kbd>[</Kbd> and <Kbd>]</Kbd> do the same from the keyboard. Right-click to list
				every shape under the pointer by name; each is outlined on the canvas as you point at its
				name.
			</p>

			<ul>
				<li>
					<b>View → Outline view</b> <Kbd>Alt</Kbd>+<Kbd>O</Kbd> draws every path as a thin line
					with nothing filled, so any shape can be clicked by its edge.
				</li>

				<li>
					<b>View → Solo</b> <Kbd>Alt</Kbd>+<Kbd>S</Kbd> shows only the selected shapes on the
					canvas; again, and everything is back. Exports always show everything.
				</li>

				<li>
					<Kbd>Alt</Kbd>+<Kbd>H</Kbd> hides the selection and <Kbd>Alt</Kbd>+<Kbd>L</Kbd> locks it.
					With <Kbd>Shift</Kbd> they hide or lock everything else. <b>Object → Show all</b> and{" "}
					<b>Unlock all</b> bring everything back.
				</li>

				<li>
					<b>Select → Select same</b> selects every shape with the same fill, stroke, glow or
					effects as the selected one.
				</li>
			</ul>
		</Topic>

		<Topic title="Layout">
			<ul>
				<li>
					The tools are on the left. The two color squares below them are the brush: the stroke and
					fill color of the next shape you draw.
				</li>

				<li>
					The options for the active tool are under the menus, with snapping at the right end.
				</li>

				<li>
					The layers (every shape, topmost first) and the inspector are on the right. The icons down
					the inspector's side are its tabs: the document's on top, then the brush's, then those of
					what's selected: <b>Shape</b> (where it is), <b>Style</b> (how it's drawn), <b>Motion</b>{" "}
					(what it rides) and <b>Effects</b>. The top row says whose settings you see. A dot marks a
					tab with something set. Click the name to rename what's selected.
				</li>

				<li>The timeline is at the bottom. The status bar below it describes the active tool.</li>
			</ul>

			<p>
				Drag a panel's edge to resize it. Double-click the edge to reset its size. To fold the
				layers or the timeline down to its top bar, click the arrow at the end of the bar.
			</p>
		</Topic>

		<Topic title="Two modes">
			<p>
				The <b>Select</b> tool <Kbd>V</Kbd> works on whole shapes: move, rotate, scale, align and
				reorder them. Press <Kbd>Tab</Kbd> or double-click a shape to edit its points. In this mode
				you select points, edges and surfaces. Press <Kbd>Tab</Kbd> again to exit.
			</p>
		</Topic>

		<Topic title="Navigating the canvas">
			<ul>
				<li>Scroll the wheel to zoom toward the pointer.</li>

				<li>
					<Kbd>Shift+2</Kbd>, or the target button beside the layers' search, brings what's selected
					to the middle of the canvas.
				</li>

				<li>
					Hold <Kbd>Space</Kbd> and drag to pan. Tap <Kbd>Space</Kbd> to play or pause.
				</li>

				<li>
					<Kbd>Ctrl+0</Kbd> fits the artboard. <Kbd>Ctrl+1</Kbd> shows it at actual size.
				</li>

				<li>Right-click the canvas for the commands that apply there.</li>

				<li>
					On a touch screen, pinch to zoom and move two fingers to pan. One finger works the tool in
					hand: tap to select, drag to move or draw.
				</li>

				<li>
					<Kbd>?</Kbd> lists every shortcut.
				</li>
			</ul>
		</Topic>

		<Topic title="With the keyboard alone">
			<ul>
				<li>
					<Kbd>Tab</Kbd> goes from control to control, and <Kbd>F6</Kbd> from one part of the window
					to the next: the tools, the canvas, the layers, the timeline.
				</li>

				<li>
					On the canvas the arrow keys move a crosshair (ten times as far with <Kbd>Shift</Kbd>) and{" "}
					<Kbd>Enter</Kbd> clicks there. <Kbd>Shift+Enter</Kbd> holds the button down for a drag,
					until <Kbd>Enter</Kbd> lets go.
				</li>

				<li>
					With a shape selected, the arrow keys move it and <Kbd>Enter</Kbd> goes to its points.
				</li>

				<li>
					A handle that's dragged (a color's place in the picker, a row's grip, a keyframe) moves
					with the arrow keys too.
				</li>

				<li>
					If letters pressed alone get in the way, turn off <b>Single-key shortcuts</b> under{" "}
					<b>Edit → Preferences</b>.
				</li>
			</ul>
		</Topic>

		<Topic title="Saving and templates">
			<p>
				The document is saved in this browser as you work. <b>File → Save</b> saves it to a file you
				can open anywhere. <b>File → New…</b> offers a blank artboard and templates you can take
				apart.
			</p>
		</Topic>

		<Topic title="Sharing a link">
			<p>
				<b>File → Share this document…</b> puts a snapshot of the document on this site for an hour,
				a day, a week or 30 days. Anyone with the link can open it until then, so share nothing
				private. Later changes aren't in it: share again to send them. The same window lists the
				links this browser shared, with <b>Stop sharing</b> to end one early.
			</p>

			<p>
				A shared link, or a link to a template, opens to be looked at: the artwork plays across the
				window, with a bar under it to pause and scrub through the animation, and you can drag to
				move it, scroll to zoom, or Fit it back. Nothing is kept until you click <b>Edit a copy</b>,
				which opens it in the editor as your own document. <b>Close</b> goes back to what you had
				open.
			</p>
		</Topic>
	</>
);

const DrawChapter = () => (
	<>
		<Topic title="The pen">
			<p>
				<Kbd>P</Kbd>. Click to add a corner. Click and drag to add a curve. Click an existing point
				or line to end on it. This connects the lines, and a closed loop becomes a surface. Ending
				on a curve's point, or picking a line up again at its end, follows that curve; hold{" "}
				<Kbd>Alt</Kbd> for a corner, or drag out of the click to shape it yourself. <Kbd>Enter</Kbd>{" "}
				or <Kbd>Esc</Kbd> ends the line without connecting it, and <Kbd>Esc</Kbd> again goes back to
				the Select tool. Hold <Kbd>Shift</Kbd> to constrain the angle. Hold <Kbd>Ctrl</Kbd> to turn
				off snapping.
			</p>

			<p>
				While you draw, you are editing that shape, so the next line is added to the same shape.
				Press <Kbd>Tab</Kbd> first to start a new shape.
			</p>
		</Topic>

		<Topic title="Other drawing tools">
			<ul>
				<li>
					<b>Pencil</b> <Kbd>B</Kbd>: draws freehand and smooths the result into curves. Hold{" "}
					<Kbd>Shift</Kbd> to draw straight, along the nearest of eight directions; move off the
					line and it turns a corner.
				</li>

				<li>
					<b>Dot</b> <Kbd>D</Kbd>: click for a single dot, or drag for a row of dots.
				</li>

				<li>
					<b>Rectangle</b> <Kbd>R</Kbd>, <b>Ellipse</b> <Kbd>O</Kbd>, <b>Polygon</b> <Kbd>Y</Kbd>,{" "}
					<b>Star</b> <Kbd>S</Kbd>, <b>Grid</b> <Kbd>M</Kbd>: drag to draw. Hold <Kbd>Shift</Kbd>{" "}
					for equal width and height. Hold <Kbd>Alt</Kbd> to draw from the center. Set corners,
					spokes, rows and columns in the bar under the menus.
				</li>
			</ul>
		</Topic>

		<Topic title="Drawing with symmetry">
			<p>
				Switch on <b>Symmetry</b> in the bar under the menus (<Kbd>Shift+S</Kbd>, or{" "}
				<b>Object → Draw with symmetry</b>), and what you draw with the pen, the pencil, dots or a
				shape tool repeats around a center while you draw it. Choose how beside the switch: a
				kaleidoscope, copies turned around the center, or a mirror. Switch it off the same way.
			</p>

			<p>
				Lines snap to the center and to the dashed mirror lines, and join their mirror images there.
				Each line is a shape of its own, so <Kbd>Ctrl+Z</Kbd> takes back one line at a time, and its
				copies can be changed later in its Symmetry section. To move the center, press{" "}
				<b>Move center</b>, then click the canvas.
			</p>

			<p>
				<b>Line colors</b> gives each new line the next color of a set, <b>Glow</b> makes new lines
				glow, and <b>Spin</b> turns them around the center, each against the one before.
			</p>
		</Topic>

		<Topic title="Text">
			<p>
				<Kbd>T</Kbd>, then click where the text should go. Type the text, then choose a font, a size
				and a color, from the five fonts the app includes.
			</p>

			<p>
				Text stays text. Select it and change its words, font, size, spacing or alignment in the
				side panel, or double-click it to open them. Fill, stroke, glow, effects and keyframes work
				as on any shape.
			</p>

			<p>
				To edit the letters' points, use <b>Object → Convert to shapes</b>. Each letter becomes a
				regular shape in a group, and the words can no longer be retyped.
			</p>

			<p>
				<b>Wrap lines</b> in the Text section breaks lines between words at a box width. With the
				Select tool, drag the bar beside a selected text to set that width on the canvas;
				double-click the bar to stop wrapping.
			</p>

			<p>
				<b>Text on a path.</b> Click a line with the Text tool and what you type is set along it.
				For a text that's already there, <b>Put on path</b> in its Text section waits for a click on
				a line, and <b>Object → Put text on path</b> does the same for a text and a line selected
				together. <b>Path offset</b> slides the letters along the line, and takes keyframes (the
				diamond beside it), which sends the text along a line that stays still. The text follows its
				line from then on: move, resize or reshape the line and the letters go with it. Animate the
				line (keyframes on its points, a wiggle, a spin) and the text rides it. A selected text
				shows its line dashed on the canvas and names it under <b>Path</b>; the line names its text
				in turn. Hide the line to show the text alone. <b>Release from path</b> sets the words in
				rows again where they were.
			</p>
		</Topic>

		<Topic title="Editing points">
			<p>
				Press <Kbd>Tab</Kbd> with a shape selected, or use the <b>Edit points</b> tool <Kbd>A</Kbd>.
			</p>

			<ul>
				<li>Drag points and edges to move them. Drop a point on another point to join them.</li>

				<li>
					Select corner points and drag the ring inside a corner to round it. The corner stays a
					point, so the radius can be changed later. <b>Corner radius</b> under Appearance rounds
					every corner of a shape and can be keyframed.
				</li>

				<li>
					<Kbd>Alt</Kbd>-drag an edge to bend it. Double-click an edge to add a point. Double-click
					a point to smooth it.
				</li>

				<li>
					<Kbd>F</Kbd> connects two selected points with a line (<b>Connect points</b>).{" "}
					<Kbd>U</Kbd> splits the selected edges in half (<b>Subdivide</b>). <Kbd>X</Kbd> removes
					the selected points and keeps the line (<b>Dissolve points</b>). <Kbd>W</Kbd> merges
					points that touch (<b>Weld points</b>).
				</li>

				<li>
					<Kbd>Ctrl+A</Kbd> selects all. <Kbd>Ctrl+I</Kbd> inverts the selection. <Kbd>Ctrl+L</Kbd>{" "}
					runs <b>Select connected</b>, which selects everything joined to the selection.
				</li>
			</ul>
		</Topic>

		<Topic title="Combining shapes">
			<p>
				Select two or more closed shapes and pick one from the <b>Object</b> menu or the options
				bar. <b>Unite</b> makes one shape covering all of them. <b>Subtract</b> cuts the shapes on
				top out of the bottom one. <b>Intersect</b> keeps only where they all overlap.{" "}
				<b>Exclude</b> keeps everything except where they overlap. The result takes the look of the
				bottom shape, and curves stay curves.
			</p>

			<p>
				<b>Object → Outline stroke</b> <Kbd>Ctrl+Alt+O</Kbd> turns a stroke into a filled shape with
				points of its own. <b>Object → Offset path</b> makes a copy of a shape's outline moved out
				or in by a distance, with round or sharp corners.
			</p>

			<p>
				<b>Object → Repeat</b> makes copies of what's selected, groups and keyframes included:{" "}
				<b>Around</b> a point, each turned a step further round (the beams of a sun, the teeth of a
				gear), or in a <b>Row</b>, each a step further along. The boxes of the copies show on the
				canvas before they're made. With <b>Stays live</b> on, the copies are stamps along a circle
				or a line instead, so their count, spacing and turn stay settings to change later in its{" "}
				<b>Stamps</b>; the original is hidden, and the copies still show it as it changes.
			</p>

			<p>
				<b>Linked copies</b> are one drawing in several places. <b>Edit → Duplicate linked</b>{" "}
				<Kbd>Ctrl+Alt+D</Kbd> makes one, and <b>Repeat</b> can with <b>Link copies</b> on. Change
				the points, colors, stroke, glow or effects of any of them and all change; each keeps its
				own name, position, rotation and scale. Their rows say <b>linked</b> in the layers list, and{" "}
				<b>Unlink</b> makes the selected ones shapes of their own again.
			</p>

			<p>
				<b>Object → Scatter dots</b> strews many dots at once: along the selected shape's line, to
				either side of it within a <b>Spread</b>, or inside the area it encloses. The dots show on
				the canvas before they're made, <b>Shuffle</b> throws them again, and <b>Sizes</b> makes
				them in several sizes, each a layer of its own. Their look is the brush's.
			</p>

			<p>
				<b>Object → Generate pattern</b> (Shift+G, the wand in the tool rail, or the start page)
				makes a background from settings: pick a kind by its picture. Tilings are triangles, shards,
				splinters, cells, squares, hexagons, cubes, bricks, herringbone, chevrons, a quilt, a
				Penrose tiling, stripes or rays; layers are waves, peaks, steps, rings, plaid, fish scales,
				arches or a color wash; scattered are bubbles, dots, blobs or confetti; and lines are
				contours (a topographic map, its lines alone or tinted by height), Truchet tiles or lines
				that flow. Many have a <b>Style</b> of their own (bricks running, stacked or in a basket
				weave; waves as bands or lines) or a <b>Shape</b> for their marks. It shows on the canvas as
				the settings change, and <b>Add</b> makes it ordinary shapes in a group. <b>Fills</b> is the
				artboard, the box around the selection, or the inside of the one selected shape. A mesh is
				one shape with a surface for each cell, so its <b>Facets</b> can be lit by other shapes. The
				group keeps its settings: select it, and the same command is <b>Change pattern</b>, as is
				the panel's <b>Pattern</b> section, which also throws it again with <b>Shuffle</b>. A
				gradient is laid across a tiling's cells along the angle, out from the center, round it, or
				as a spiral; <b>Tiled</b> colors each cell by its place in the tiling instead (checks, a
				cube's faces), so no two neighbors are alike. <b>Randomize</b>, in the dialog, is a whole
				new pattern: its kind, its colors and every setting, and <b>Remix</b> throws new colors and
				settings for the same kind. <b>Patterns</b>, beside the app's name at the top (or{" "}
				<b>File → Patterns page</b>), leads to the same generator by itself, with a large picture to
				save as PNG or SVG and a link that holds the pattern. <Kbd>Ctrl+Z</Kbd> takes back a throw
				you didn't mean, there and in the editor.
			</p>

			<p>
				<b>Repeats</b> makes a pattern a tile whose edges meet, for fabric, wallpaper and web
				backgrounds: copies of it join without a seam in a straight grid, or as a <b>Half-drop</b>{" "}
				or <b>Brick</b>. The patterns page shows the tile among its copies (<b>Tiles</b>, under the
				picture) and saves the one tile, or copies it as a CSS background.
			</p>
		</Topic>

		<Topic title="Resizing the artboard">
			<p>
				Take the <b>Artboard</b> tool <Kbd>Shift+O</Kbd> and drag an edge or a corner. Hold{" "}
				<Kbd>Shift</Kbd> to keep the proportion, <Kbd>Alt</Kbd> to resize from the center and{" "}
				<Kbd>Ctrl</Kbd> to stop it snapping. Drag inside the artboard to move it over the artwork.
			</p>

			<p>
				For an exact size, type it in the bar under the menus, or in the inspector's <b>Artboard</b>{" "}
				section with nothing selected. The artwork stays as it is, and <b>Anchor</b> says which part
				of it stays in place. Turn on <b>Scale artwork</b> to make the artwork larger or smaller
				with the artboard. A generated pattern that fills the artboard fills the new size either
				way.
			</p>

			<p>
				<b>Object → Artboard → Resize to artwork</b> fits the artboard around everything that's
				drawn, through the whole animation, and <b>Resize to selection</b> around what's selected.
			</p>
		</Topic>

		<Topic title="Snapping">
			<p>
				In the bar under the menus, the magnet button snaps to points and lines. The grid button
				turns on <b>Snap to grid</b>, and the field next to it sets the grid size. A small grid
				gives icons crisp, even spacing.
			</p>

			<p>
				The <b>rulers</b> along the top and left of the canvas measure in pixels from the artboard's
				corner. Drag down out of the top one, or right out of the left one, to make a <b>guide</b>:
				a line that points and shapes snap to as you draw and drag. With the Select tool, drag a
				guide to move it, double-click it to type its exact position, and drag it off the canvas to
				remove it. Guides are kept with the document and never show in an export. The View menu
				hides the rulers or the guides, locks the guides and clears them.
			</p>

			<p>
				<b>View → Extras</b> hides everything the editor draws over the artwork at once (the
				selection's box and handles, guides, the grid), to see the picture alone while still working
				on it. The bar under the menus says so while they're hidden.
			</p>
		</Topic>
	</>
);

const LookChapter = () => (
	<>
		<Topic title="Filling surfaces">
			<ul>
				<li>
					<b>Fill surfaces</b> tool <Kbd>G</Kbd>: click a surface to apply the brush's fill, or drag
					across several. <Kbd>Shift</Kbd>-click removes a fill.
				</li>

				<li>
					Or edit the shape's points, click a surface, and set its fill in the inspector: a color, a
					gradient (along a line, out from a middle, or round one, which with <b>Spiral</b> turns as
					it goes out), halftone dots, a hatch, or grain (specks fixed to the page, like paper: a
					white grain over everything, blended with Add, gives a whole picture a printed texture).
				</li>

				<li>
					The inspector's <b>Fill</b> section fills every surface of the shape that has no fill of
					its own.
				</li>

				<li>
					<b>Flat per surface</b>, on a gradient, gives each surface the one color the gradient has
					at its middle: a mesh colored by a single gradient, which every cell follows as you change
					or keyframe it. A generated pattern colored by a gradient is made this way.
				</li>

				<li>
					<b>Gradient</b> tool <Kbd>L</Kbd>: drag across a shape to lay a gradient from where the
					drag starts to where it ends. Then drag its two ends and the stops between them on the
					shape itself. Double-click the line to add a stop; drag a stop off the line to remove it.
					Click a surface with a fill of its own to work on that one.
				</li>

				<li>
					<b>Gradient editor</b>: the expand button beside a gradient's stops, or a double click on
					them, opens a wide strip for gradients with many stops. The wheel zooms around the pointer
					and Shift+wheel pans; the bar under the strip shows where you are. Drag across the strip
					to pick the stops there, or click them (Shift or Ctrl picks more), then drag one to move
					them all (Alt moves copies), use the arrow keys to nudge them, and Up and Down to step
					from stop to stop. Every stop is also listed, with its color and place. With several
					picked, the color picker recolors them all, each keeping its own shade (Same color makes
					them one flat color), and Hue, Lightness and Opacity change every picked stop at once,
					Space evenly spreads them out, and Simplify takes away the stops that make no visible
					difference. Edits show on the artwork as you make them, and the whole visit undoes in one
					step.
				</li>

				<li>
					<b>Facets</b> (Style tab) shades each surface of a shape slightly differently, as if lit
					from one side, so a flat drawing looks cut and folded. Keyframe the light angle and the
					light moves round it, or make other shapes its lights: surfaces nearest a light are the
					lightest, wherever you drag or animate it, several lights add up, and Light color lets
					each one tint what it lights. A light shines from its whole shape, so a long thin shape is
					a ray of light; its own Light section sets where it shines from and how strongly, and Cone
					makes it a spotlight that turns with the shape: drag the ring on its middle line to aim it
					and the dots on its edges to open it, and set how soft its edge is and how much its beam
					shows. Surfaces given a fill of their own keep it.
				</li>
			</ul>
		</Topic>

		<Topic title="Strokes">
			<p>
				<b>Stroke</b> sets the width, caps, corners, dashes and <b>trim</b>. Trim draws only the
				part of the line between its start and end values. Keyframe the trim to make a line draw
				itself. A single edge can have its own color and width: edit the points, then click the
				edge. <b>Profile</b> changes the width along each line: pick a taper, a lens or a wedge, or
				shape your own in the <b>Shape</b> under it by dragging its handles (click to add one,
				double-click to remove it).
			</p>
		</Topic>

		<Topic title="Other style settings">
			<ul>
				<li>
					<b>Glow</b> adds a soft light around the shape, in the shape's colors or one you choose.
				</li>

				<li>
					<b>Dots</b> puts a dot on every point, on line ends, or on the points you mark.
				</li>

				<li>
					<b>Stamps</b> sets copies of another shape or group along the line, in place of its
					stroke: pick the shape by name or with <b>Pick on canvas</b>, then set the spacing or the
					count, the size, and whether they turn with the line. <b>Flow</b> moves them along the
					line as the animation loops, and <b>Trim</b> draws only those on part of it, so keyframing
					it lays them down one by one; under <b>More</b>, turn sets them at an angle, and scatter,
					size and turn variation throw them about at random. The copies show the shape as it is, so
					change or animate it and every copy follows; hide it to show only the copies. Select a
					shape and a line and choose <b>Object → Stamp along line</b> to do it in one step, and{" "}
					<b>Object → Expand stamps</b> to make the copies shapes of their own, linked to the
					original.
				</li>

				<li>
					<b>Symmetry</b> (Effects tab) mirrors the shape, or repeats it around its origin, so you
					draw one half and the other follows every edit. The dashed line is where it's mirrored:
					Mirror line puts it on an edge of the shape or in its middle, and its origin mark can be
					dragged on the canvas, where it snaps onto the shape's points. Apply symmetry (also in the
					Object menu) makes the copies real points of the shape, joined where they meet.
				</li>

				<li>
					<b>Appearance</b> has opacity, blend mode, and a hue shift that applies to all of the
					shape's colors.
				</li>
			</ul>
		</Topic>

		<Topic title="The brush">
			<p>
				With nothing selected, the inspector's <b>Style</b> tab shows the brush. The brush is the
				style of the next shape you draw. The <b>Eyedropper</b> <Kbd>I</Kbd> copies a shape's style
				to the brush. To paint with a shape, turn on the brush's <b>Stamps</b> and choose the shape:
				the pencil then lays copies of it along each stroke, and each click of the <b>Dot</b> tool
				places one.
			</p>
		</Topic>
	</>
);

const AnimateChapter = () => (
	<>
		<Topic title="The loop">
			<p>
				Every document is one loop. Set its <b>Length</b> and <b>FPS</b> (frames per second) at the
				right end of the timeline's bar. <Kbd>Space</Kbd> plays the loop. Playback in the editor is
				as smooth as your screen allows. Turn on <b>Play in whole frames</b> (the film button) to
				preview the loop the way a sprite sheet shows it. GIF and video exports set their own frame
				rate.
			</p>

			<p>
				Changing <b>Length</b> moves every keyframe with it, so a longer loop plays everything
				slower and a shorter one faster. Turn off <b>Stretch keyframes with length</b> (the link
				button beside Length) to keep keyframes at their times and add room after them instead. To
				slow down or speed up only a file you export, set <b>Speed</b> in the Export dialog.
			</p>
		</Topic>

		<Topic title="Effects">
			<p>
				The inspector's <b>Effects</b> tab adds motion that loops automatically: pulse, breathe,
				spin, sway, float, wiggle, wave, flowing dashes, a line that draws itself, a hue cycle and
				more. Each effect repeats a whole number of times per loop, so the loop is seamless.
			</p>
		</Topic>

		<Topic title="Keyframes">
			<ol>
				<li>Select a shape and move the playhead to where the change should start.</li>

				<li>
					Press <Kbd>K</Kbd> to keyframe position, rotation and scale, or click the diamond next to
					any property in the inspector.
				</li>

				<li>
					Move the playhead, then change the shape. A property that already has keyframes gets a new
					one each time you change it.
				</li>
			</ol>

			<p>
				The background takes keyframes too. In the document's Background tab, the background color,
				pattern color, cell size and line width each have a diamond, and the timeline lists them
				under <b>Document</b>.
			</p>

			<p>
				The red dot in the timeline is <b>Auto-key</b>. When it is on, every change adds a keyframe,
				even for a property that has none yet.
			</p>

			<p>
				<b>Move along a path.</b> Draw the line to travel (a curve, a circle, anything), select what
				should travel, and in the inspector's <b>Motion</b> tab choose the line by name in{" "}
				<b>Path</b>, or click <b>Pick on canvas</b> beside it and then the line. It rides the line
				once per loop: <b>Laps</b> makes it go round more often,
				<b>Start</b> sets where it begins, <b>Turn with path</b> faces it where it's going,{" "}
				<b>Back and forth</b> sends it to the end and home again. A shape rides by its origin, a
				group as one by its middle. No keyframes are made: reshape, move or animate the line and
				what rides it goes along. Hide the line to show only the motion. <b>Pace</b> is <b>Even</b>{" "}
				all along the line, or <b>By points</b>: the same time between each pair of the line's
				points, so points set closer together slow it down. <b>Ease</b> paces each trip along the
				line: slow at its ends, or by a curve of your own. <b>Leave a trail</b>, in the <b>Trail</b>{" "}
				section, draws the stretch of the path just behind it, tapered and fading, as a comet's tail
				or a streak of light. <b>Offset</b> rides it beside the line, and dragging it on the canvas
				slides it along the line. <b>Path</b> lists every line by name, with a search, to choose one
				without clicking it. To take it off its line, hold <Kbd>Ctrl</Kbd> while dragging it, or
				press <b>Release</b>: it stays where it is.
			</p>

			<p>
				<b>Animation → Add motion</b> (Shift+K, or the panel's <b>Motion</b> tab) shows your own
				drawing moving in many ways at once: drawn line by line, popping up part by part, dropping
				in, catching the light. Pick one and it plays large on the canvas. <b>Length</b>,{" "}
				<b>Amount</b>, <b>Order</b> (which parts go first) and <b>Parts</b> (what moves by itself)
				shape it, and <b>Goes out</b> says whether it leaves again before the loop starts over or
				stays, to be exported to play once. It's put on the whole drawing or on what's selected, and{" "}
				<b>Add another</b> joins one that comes in with one that stays alive. What you get is
				ordinary keyframes and effects, to change as you like. The same command is then{" "}
				<b>Change motion</b>: it makes them anew from other settings, and asks first where you
				changed them by hand. Keyframes you made yourself are left alone. A text that moves letter
				by letter stays a text: double-click a letter, or press <b>Edit text</b>, to change its
				words, and the new letters move as the old ones did.
			</p>

			<p>
				Drag across the lanes to select keyframes, then drag one to move them all. Hold{" "}
				<Kbd>Alt</Kbd> while dragging and they stretch instead, about the far end of what's
				selected: two seconds of motion become three. <b>Animation → Reverse keyframes</b> plays the
				selected ones backwards, and <b>Repeat keyframes to loop end</b> copies them again and again
				until the loop is full.
			</p>

			<p>
				Fills and stroke colors are keyframed whole. Set a color at one keyframe and a gradient at
				the next and the fill blends between them; so do two gradients or two patterns of a kind. A
				selected surface's own fill has a keyframe button too.
			</p>
		</Topic>

		<Topic title="Animating points">
			<p>
				Points have keyframes too. Edit a shape's points and press <Kbd>K</Kbd> to keyframe their
				positions. Move the playhead, then drag the points. The shape morphs between the keyframes.
			</p>
		</Topic>

		<Topic title="The timeline">
			<ul>
				<li>Drag on the ruler to move the playhead. A click on a track moves it there too.</li>

				<li>
					Click a keyframe to select it (<Kbd>Shift</Kbd>-click adds to the selection), or drag
					across the tracks to box several. Drag one to move all the selected ones in time.{" "}
					<Kbd>Delete</Kbd> removes them.
				</li>

				<li>
					<Kbd>Ctrl+C</Kbd> copies the selected keyframes and <Kbd>Ctrl+V</Kbd> pastes them with the
					first at the playhead. With another shape selected, they are pasted onto that shape.
				</li>

				<li>
					<b>Ease</b> sets how the selected keyframes move to the next ones: at a constant speed,
					with a smooth start and stop, with a bounce, or with a hold until the next keyframe.{" "}
					<b>Custom curve</b> opens a graph of progress over time with two handles to shape it.
				</li>

				<li>
					With <b>Stretch keyframes with length</b> off, keyframes past the end of a shortened loop
					can't play. <b>Fit keyframes</b>, shown next to Length, squeezes every keyframe into the
					loop.
				</li>

				<li>
					The timeline lists the selected shapes; with nothing selected, every shape that moves.{" "}
					<b>Show all shapes</b>, beside the search, lists them all whatever is selected. The arrow
					on a shape's row folds its tracks away, and the search finds shapes and tracks by name.
				</li>

				<li>
					<Kbd>,</Kbd> and <Kbd>.</Kbd> step one frame back and forward.
				</li>
			</ul>
		</Topic>
	</>
);

const ImportChapter = () => (
	<>
		<Topic title="How to import">
			<p>
				Choose <b>File → Import…</b>, or drop files on the canvas.
			</p>

			<p>
				You can also paste. Copy an SVG file or SVG code (from a file or a web page's HTML), then
				press <Kbd>Ctrl+V</Kbd> on the canvas. <b>File → Paste SVG code…</b> opens a text box for
				the same code. Shapes you copy here are also put on the clipboard as SVG, so you can paste
				them into other apps.
			</p>
		</Topic>

		<Topic title="SVG">
			<p>
				Each path, rectangle, circle, line and polygon in the file becomes its own shape. It keeps
				its fill, stroke and position, and the artwork is scaled to fit the artboard. Imported
				shapes are regular shapes: edit their points, restyle them, and add effects and keyframes.
			</p>

			<ul>
				<li>Shapes are named after the ids in the file, if it has any.</li>

				<li>Holes are preserved. A ring is one shape whose inner surface has no fill.</li>

				<li>
					An icon is often a single path made of several parts. <b>Object → Split shape</b> makes
					each part its own shape, so you can move them separately.
				</li>

				<li>
					Text and images inside an SVG are skipped, and a message says how many. Convert text to
					outlines in the app that made the SVG, and it imports as shapes.
				</li>

				<li>Icons that use currentColor get the brush's stroke color.</li>
			</ul>
		</Topic>

		<Topic title="PDF and AI files">
			<p>
				The first page of a PDF comes in the same way as an SVG: each path a shape, with its fill,
				stroke and colors. An .ai file comes in too when it was saved with PDF content, which is the
				usual way to save one. EPS files can't be read: save them as SVG or PDF first.
			</p>

			<ul>
				<li>
					Text, images and smooth shadings on the page are skipped, and a message says how many.
				</li>

				<li>Clipping masks in the file aren't applied, so what they hid shows.</li>
			</ul>
		</Topic>

		<Topic title="Images">
			<p>
				Images (PNG, JPEG, WebP, GIF) can't be imported: a document holds drawings only, made of
				lines, shapes and text. Bring artwork in as SVG or PDF instead.
			</p>
		</Topic>
	</>
);

const ExportChapter = () => (
	<>
		<Topic title="File → Export">
			<ul>
				<li>
					<b>PNG</b> and <b>SVG</b> export one frame: the one at the playhead, or another picked in
					the dialog. SVG stays sharp at any size and opens in other drawing tools. Set the{" "}
					<b>Unit</b> to mm, cm or in to give either a real width, for a program that cuts, engraves
					or prints. A PNG then has a <b>Resolution</b> too: 300 dpi for a print shop, or 150 for a
					large poster.
				</li>

				<li>
					<b>PDF</b> puts one frame on paper, for a printer or a print shop. See <b>Printing</b>{" "}
					below.
				</li>

				<li>
					<b>Copy as PNG</b>, in the dialog, puts the picture on the clipboard instead, to paste
					into a chat or another app.
				</li>

				<li>
					<b>GIF</b> exports the whole loop. It plays anywhere, but files are large. Up to 50 fps.
				</li>

				<li>
					<b>Video</b> exports the whole loop, up to 60 fps. The smoothest option, and much smaller
					than a GIF. Each step down in <b>Quality</b> makes it about half as large.
				</li>

				<li>
					<b>Animated SVG</b> exports the whole loop as vectors that play on their own in a browser.
					Most motion is smooth at any frame rate. What has to be redrawn frame by frame is smaller
					with fewer frames.
				</li>

				<li>
					<b>Sprite sheet</b> puts every frame side by side in one PNG, for game engines.
				</li>
			</ul>

			<p>
				<b>Scale</b> multiplies the artboard size for pixel formats. A 64 × 64 sprite at 8× is 512 ×
				512. <b>Frame rate</b> sets the fps of a GIF, video or animated SVG, independent of the
				document's FPS.
			</p>

			<p>
				<b>Part</b> takes only some of the loop. The end of a part seldom matches its start, so it
				jumps when it repeats: set <b>Playback</b> to <b>Back and forth</b>, or to <b>Once</b> to
				stop at the end.
				<b>Length</b> plays it several times in one GIF or video: set how many <b>Loops</b>, or type
				a <b>Total</b> such as 15 seconds. It goes to the nearest whole number of loops, so the end
				meets the start. Extra loops take almost no time to make.
			</p>

			<p>
				Only what is on the artboard is exported. <b>View → Crop to artboard</b> shows the canvas
				the same way.
			</p>
		</Topic>

		<Topic title="Printing">
			<p>
				<b>File → Print…</b> (<b>Ctrl+P</b>) opens the same dialog on PDF. Pick a <b>Paper</b> or
				type a size, and a <b>Placement</b>: <b>Fit</b> shows all of the picture, <b>Fill</b> covers
				the paper, <b>Actual size</b> goes by <b>Resolution</b>, and <b>Repeat</b> lays a pattern
				with Repeats on all over the paper. Lines and shapes stay sharp at any size. Glows are saved
				as pictures at up to 300 dpi.
			</p>

			<p>
				A print shop usually asks for 3 mm or 1/8 in of <b>Bleed</b>: the drawing goes on past where
				the paper is cut. Draw past the artboard's edge to have something there. A drawing that ends
				at the edge is printed a little larger instead, and the dialog says by how much. The colors
				are sRGB, which the shop converts to its inks.
			</p>

			<p>
				<b>Poster</b> spreads the picture over several sheets of the paper you have. Pick how many,
				or a <b>Finished size</b> that works them out. Cut each sheet along its left and top edges
				and glue it over the one before, where the picture meets. The dashed line and the sheet's
				number end up under the next sheet.
			</p>

			<p>
				<b>Print…</b> in the dialog opens your browser's print window. Set its scale to 100% to keep
				the size.
			</p>
		</Topic>

		<Topic title="Transparent background">
			<p>
				With nothing selected, turn on <b>Transparent</b> in the inspector's <b>Background</b>{" "}
				section. PNG, SVG and sprite sheets keep soft edges. A GIF has hard edges, so glows are cut
				off.
			</p>
		</Topic>

		<Topic title="Smaller, smoother files">
			<p>
				GIFs and sprite sheets grow with the artboard size, the scale, the loop length and the frame
				rate. A short loop at a high frame rate usually looks better than a long loop at a low one.
				For a long or detailed loop, export a video.
			</p>
		</Topic>
	</>
);

const IconChapter = () => (
	<>
		<Topic title="1. An artboard the icon's size">
			<p>
				Choose <b>File → New… → Blank</b>. With nothing selected, the inspector's <b>Artboard</b>{" "}
				section has size presets. 64 or 128 suits an icon. Turn on <b>Transparent</b> under{" "}
				<b>Background</b>.
			</p>
		</Topic>

		<Topic title="2. Something to start from">
			<p>
				If you have the icon as an SVG, import it. It arrives as editable shapes. If you only have
				an image of it, keep it open beside the editor and draw it with the pen.
			</p>
		</Topic>

		<Topic title="3. A grid to draw on">
			<p>
				In the bar under the menus, turn on the grid button and set <b>Grid</b> to an eighth or a
				sixteenth of the artboard. Points snap to the grid, which keeps spacing even.
			</p>
		</Topic>

		<Topic title="4. The brush">
			<p>
				With nothing selected, set the brush's <b>Stroke</b>. Use a width of about a twelfth of the
				artboard. Round caps and corners look friendly, square ones look technical. Turn off the
				brush's glow for a clean icon.
			</p>
		</Topic>

		<Topic title="5. Draw it">
			<p>
				Use rectangles <Kbd>R</Kbd> and ellipses <Kbd>O</Kbd> for the large forms and the pen{" "}
				<Kbd>P</Kbd> for the rest. End lines on existing points so the outline closes. Fill the
				solid areas with <Kbd>G</Kbd>.
			</p>
		</Topic>

		<Topic title="6. Animate it">
			<ul>
				<li>
					A line that draws itself: select the shape and add <b>Effects → Draw on</b>.
				</li>

				<li>
					A part that rotates or bobs: add <b>Spin</b>, <b>Sway</b> or <b>Float</b>. Move the
					shape's origin to set the point it rotates around.
				</li>

				<li>
					Precise motion, such as a check mark that pops in: keyframe its scale from 0 to 100% and
					choose the ease that overshoots.
				</li>
			</ul>
		</Topic>

		<Topic title="7. Export">
			<p>
				Export <b>SVG</b> for the still icon, and <b>Animated SVG</b> or <b>GIF</b> for the animated
				one.
			</p>
		</Topic>
	</>
);

/** Help → Guide: how the editor is used, a chapter at a time. */
export const GuideDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "guide");
	const setDialog = useEditor((s) => s.setDialog);
	const [chapter, setChapter] = useState<TChapter>("start");

	return (
		<Dialog
			open={isOpen}
			onOpenChange={(open) => setDialog(open ? "guide" : null)}
			title={`${APP_NAME} guide`}
			wide
		>
			<Tabs value={chapter} onChange={setChapter} tabs={CHAPTERS}>
				<div className={styles.chapter}>
					<TabPanel value="start">
						<StartChapter />
					</TabPanel>

					<TabPanel value="draw">
						<DrawChapter />
					</TabPanel>

					<TabPanel value="look">
						<LookChapter />
					</TabPanel>

					<TabPanel value="animate">
						<AnimateChapter />
					</TabPanel>

					<TabPanel value="import">
						<ImportChapter />
					</TabPanel>

					<TabPanel value="export">
						<ExportChapter />
					</TabPanel>

					<TabPanel value="icon">
						<IconChapter />
					</TabPanel>
				</div>
			</Tabs>
		</Dialog>
	);
};

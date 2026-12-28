import { Kbd } from "#/ui/kit";

import { Topic } from "./chapterParts";

export const DrawChapter = () => (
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

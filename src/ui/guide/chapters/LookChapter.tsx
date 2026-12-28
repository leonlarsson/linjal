import { Kbd } from "#/ui/kit";

import { Topic } from "./chapterParts";

export const LookChapter = () => (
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

import { Kbd } from "#/ui/kit";

import { Topic } from "./chapterParts";

export const StartChapter = () => (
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

import { Kbd } from "#/ui/kit";

import { Topic } from "./chapterParts";

export const IconChapter = () => (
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

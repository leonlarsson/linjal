import { Kbd } from "#/ui/kit";

import { Topic } from "./chapterParts";

export const ImportChapter = () => (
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

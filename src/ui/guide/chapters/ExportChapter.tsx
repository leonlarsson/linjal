import { Topic } from "./chapterParts";

export const ExportChapter = () => (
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

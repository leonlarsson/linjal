import { drawsAddAsScreen, picturesIn } from "#/doc/pdf/pdfArtwork";
import {
	MM_PER_INCH,
	mmOf,
	PRINT_UNITS,
	SHEETS_SIZE,
	type TPrintSettings,
} from "#/doc/print/paper";
import type { IPosterLayout } from "#/doc/print/printLayout";
import type { IPrintable } from "#/render/exports/printExport";

import { Hint } from "../kit";

interface IPrintNotesProps {
	printable: IPrintable;
	settings: TPrintSettings;
}

/** A size in the unit that's picked, as finely as anyone measures paper. */
const sizeText = (
	{ width, height }: { width: number; height: number },
	{ unit, pixelsPerInch }: TPrintSettings,
) => {
	const times = { mm: 1, cm: 10, in: 100, px: 1 }[unit];
	const [across, down] = [width, height].map(
		(mm) => Math.round((mm / mmOf(unit, pixelsPerInch)) * times) / times,
	);

	return `${across} × ${down} ${PRINT_UNITS.find(({ id }) => id === unit)?.label}`;
};

const POINTS_PER_INCH = 72;

/** From how many tiles on a pattern takes a while. */
const MANY_TILES = 300;

/** What the settings come to: how large each part is, and what a print shop asks about. */
export const PrintFacts = ({ printable: { list, layout }, settings }: IPrintNotesProps) => {
	const [page] = layout.pages;
	const toMm = MM_PER_INCH / POINTS_PER_INCH;
	const pictureCount = picturesIn(list);
	const what = list.groups.some(({ layers }) => layers?.some(({ glass }) => glass))
		? "part"
		: "glow";

	return (
		<>
			{layout.poster && (
				<li>
					{layout.poster.columnCount} × {layout.poster.rowCount} sheets,{" "}
					{sizeText(layout.poster.finished, settings)} once glued
				</li>
			)}

			<li>
				{layout.poster ? "Sheet" : "Paper"} {sizeText(layout.paper, settings)},{" "}
				{layout.tiles
					? `tile ${sizeText(
							{
								width: layout.picture.width / layout.tiles[0],
								height: layout.picture.height / layout.tiles[1],
							},
							settings,
						)}`
					: `picture ${sizeText(layout.picture, settings)}`}
			</li>

			{page.trim.minX > 0 && (
				<li>
					Page {sizeText({ width: page.width * toMm, height: page.height * toMm }, settings)} with{" "}
					{page.marks.length === 0
						? "bleed"
						: page.bleed.minX < page.trim.minX
							? "bleed and marks"
							: "marks"}
				</li>
			)}

			<li>
				{pictureCount === 0
					? "All lines and shapes, sharp at any size"
					: `Lines and shapes, but ${pictureCount === 1 ? `1 ${what} is a picture` : `${pictureCount} ${what}s are pictures`} at up to 300 dpi`}
			</li>

			{drawsAddAsScreen(list) && (
				<li>Shapes blended with Add are drawn with Screen, a little darker where they overlap</li>
			)}

			<li>The colors are sRGB. A print shop converts them to its inks.</li>
		</>
	);
};

/** Whether a poster asked for in sheets has fewer of them, which a picture of another shape does. */
const leavesSheetsOut = ({ columnCount, rowCount }: IPosterLayout, { poster }: TPrintSettings) =>
	poster.size === SHEETS_SIZE && (columnCount < poster.columnCount || rowCount < poster.rowCount);

/** What someone should know before they print it like this. */
export const PrintNotes = ({ printable: { layout }, settings }: IPrintNotesProps) => (
	<>
		{layout.bleedWay === "enlarged" && (
			<Hint>
				The drawing ends at its edge, so it's printed {Math.ceil((layout.enlarged - 1) * 1000) / 10}
				% larger to fill the bleed.
			</Hint>
		)}

		{layout.tiles && layout.tiles[0] * layout.tiles[1] > MANY_TILES && (
			<Hint tone="warning">
				That's {Math.round(layout.tiles[0] * layout.tiles[1])} tiles, which may take long to make. A
				lower Resolution makes them larger and fewer.
			</Hint>
		)}

		{layout.isCutOff && settings.placement === "actual" && (
			<Hint tone="warning">
				The picture is larger than the {layout.poster ? "sheets" : "paper"}, so its edges are cut
				off.
			</Hint>
		)}

		{layout.poster && leavesSheetsOut(layout.poster, settings) && (
			<Hint>
				The picture's shape needs only {layout.poster.columnCount} × {layout.poster.rowCount}{" "}
				sheets. {settings.placement === "fit" && "Fill covers all of them."}
			</Hint>
		)}

		{layout.poster && (
			<Hint>
				Print at 100%, not fitted to the page. Then cut each sheet along its left and top edges and
				glue it over the one before, where the picture meets.
			</Hint>
		)}
	</>
);

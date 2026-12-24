import { buildDisplayList } from "#/doc/displayList";
import { type IPdfPage, writePdf } from "#/doc/pdfWriter";
import type { TDoc } from "#/doc/schema";

import { glowPixelsOf } from "./drawCanvas";

/** How soft a glow is where it's made, in its own px: any finer adds nothing anyone could see. */
const MOST_BLUR = 8;

/** The most pixels a part drawn as a picture has. */
const MOST_PIXELS = 24_000_000;

/** A document as a PDF, one moment of it, with its pages as `pages` has them. */
export const exportPdf = async (
	doc: TDoc,
	{
		time,
		pages,
		bleed,
		pixelsPerUnit,
		breathe,
	}: {
		time: number;
		pages: IPdfPage[];
		bleed: number;
		/** How finely the parts that have to be pictures are drawn, in pixels to one of the document's px. */
		pixelsPerUnit: number;
		breathe: () => Promise<void>;
	},
) => {
	const list = buildDisplayList(doc, time);
	const room = {
		minX: -bleed,
		minY: -bleed,
		maxX: doc.width + bleed,
		maxY: doc.height + bleed,
	};
	const most = Math.sqrt(MOST_PIXELS / ((room.maxX - room.minX) * (room.maxY - room.minY)));
	const { parts, pictureCount } = await writePdf(list, {
		title: doc.name,
		pages,
		bleed,
		madeAt: new Date(),
		drawGlow: (group) =>
			glowPixelsOf(
				group,
				room,
				Math.min(pixelsPerUnit, most, (MOST_BLUR * 2) / (group.glow?.radius ?? 1)),
			),
		pixelsPerUnit,
		breathe,
	});
	return {
		blob: new Blob(parts as Uint8Array<ArrayBuffer>[], { type: "application/pdf" }),
		pictureCount,
	};
};

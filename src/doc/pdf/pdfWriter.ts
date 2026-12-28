import { APP_NAME } from "#/lib/app";
import type { IBounds, TMatrix } from "#/lib/math";

import { type IDisplayList } from "../display/drawList";
import type { TPath } from "../geometry/path";

import { addArtwork, type IPdfArtworkOptions } from "./pdfArtwork";
import { PdfContent } from "./pdfContent";
import { PdfFile, pdfNumber, refText, type TPdfRef } from "./pdfFile";
import { srgbProfile } from "./srgbProfile";

/**
 * A PDF of a display list: the drawing once, and the pages that show it, each with its own part of
 * it, its marks for a print shop and the boxes that say where the paper is cut. What's on which
 * page is worked out by `doc/print/printLayout.ts`; this only writes it down.
 */

/** Lines or shapes drawn round the picture for whoever cuts and folds the paper. */
export interface IPrintMarks {
	path: TPath;
	/** How wide its lines are, or null when it's shapes to fill (letters). */
	lineWidth: number | null;
	/** Drawn as bare paper, for what has to show on any picture; else in every ink. */
	isWhite?: boolean;
}

/** The drawing on a page: where its px land, and the part of the page it stays inside. */
export interface IPlacedArtwork {
	matrix: TMatrix;
	clip: IBounds;
}

/** One sheet. Everything on it is in points (72 to an inch) from its top left corner, down. */
export interface IPdfPage {
	width: number;
	height: number;
	/** The finished piece once it's cut, and that with the bleed round it. */
	trim: IBounds;
	bleed: IBounds;
	artworks: IPlacedArtwork[];
	marks: IPrintMarks[];
}

export interface IPdfOptions extends IPdfArtworkOptions {
	title: string;
	pages: IPdfPage[];
	madeAt: Date;
}

export interface IPdfMade {
	parts: Uint8Array[];
	/** How many parts of the drawing had to be pictures. */
	pictureCount: number;
}

const n = (value: number) => pdfNumber(value, 3);

/** A box as a PDF has it: from the bottom left corner of the page, up. */
const boxText = ({ minX, minY, maxX, maxY }: IBounds, height: number) =>
	`[${n(minX)} ${n(height - maxY)} ${n(maxX)} ${n(height - minY)}]`;

/**
 * The ink of every plate at once, which is what marks are drawn in: a shop that prints in four
 * inks, or five, sees on each plate whether it lines up with the rest. On a screen it's black.
 */
const allInks = (file: PdfFile) =>
	file.add("[/Separation/All/DeviceRGB<</FunctionType 2/Domain[0 1]/C0[1 1 1]/C1[0 0 0]/N 1>>]");

const addPage = async (
	file: PdfFile,
	page: IPdfPage,
	pagesRef: TPdfRef,
	colorSpace: TPdfRef,
	artwork: { ref: TPdfRef; isSeeThrough: boolean },
) => {
	const { width, height, trim, bleed, artworks, marks } = page;
	const content = new PdfContent(3);
	// Down the page from its top, as everything in it is told.
	content.concat([1, 0, 0, -1, 0, height]);

	for (const { matrix, clip } of artworks) {
		content.save();
		content.write(
			`${n(clip.minX)} ${n(clip.minY)} ${n(clip.maxX - clip.minX)} ${n(clip.maxY - clip.minY)} re W n`,
		);
		content.concat(matrix);
		content.write(`${content.nameOf("XObject", artwork.ref)} Do`);
		content.restore();
	}

	if (marks.length > 0) {
		content.write("/Marks CS /Marks cs");

		for (const { path, lineWidth, isWhite } of marks) {
			// None of any ink leaves the paper as it is, whatever is under it.
			content.set("ink", isWhite ? "0 SCN 0 scn" : "1 SCN 1 scn");

			if (lineWidth !== null) {
				content.set("w", `${n(lineWidth)} w`);
			}

			content.path(path);
			content.write(lineWidth === null ? "f" : "S");
		}
	}

	const contents = await file.addStream("", content.text);
	const resources = content.resources(
		colorSpace,
		marks.length > 0 ? `/Marks ${refText(allInks(file))}` : "",
	);

	return file.add(
		`<</Type/Page/Parent ${refText(pagesRef)}/MediaBox[0 0 ${n(width)} ${n(height)}]/BleedBox${boxText(bleed, height)}/TrimBox${boxText(trim, height)}/Contents ${refText(contents)}/Resources ${resources}${artwork.isSeeThrough ? "/Group<</S/Transparency/CS/DeviceRGB/I true>>" : ""}>>`,
	);
};

/** The whole file, as the pieces it's made of. */
export const writePdf = async (list: IDisplayList, options: IPdfOptions): Promise<IPdfMade> => {
	const file = new PdfFile();
	const profile = await file.addStream("/N 3/Alternate/DeviceRGB", srgbProfile());
	const colorSpace = file.add(`[/ICCBased ${refText(profile)}]`);
	const artwork = await addArtwork(file, colorSpace, list, options);
	const pagesRef = file.reserve();
	const pageRefs: TPdfRef[] = [];

	for (const page of options.pages) {
		pageRefs.push(await addPage(file, page, pagesRef, colorSpace, artwork));
		await options.breathe();
	}

	file.put(
		pagesRef,
		`<</Type/Pages/Kids[${pageRefs.map(refText).join(" ")}]/Count ${pageRefs.length}>>`,
	);
	const intent = file.add(
		`<</Type/OutputIntent/S/GTS_PDFA1/OutputConditionIdentifier(sRGB IEC61966-2.1)/Info(sRGB IEC61966-2.1)/RegistryName(http://www.color.org)/DestOutputProfile ${refText(profile)}>>`,
	);
	// Printed as large as it says it is: a reader otherwise shrinks a page to what a printer reaches.
	const root = file.add(
		`<</Type/Catalog/Pages ${refText(pagesRef)}/OutputIntents[${refText(intent)}]/ViewerPreferences<</DisplayDocTitle true/PrintScaling/None/PickTrayByPDFSize true>>>>`,
	);
	const parts = await file.finish(root, {
		title: options.title,
		creator: APP_NAME,
		madeAt: options.madeAt,
	});

	return { parts, pictureCount: artwork.pictureCount };
};

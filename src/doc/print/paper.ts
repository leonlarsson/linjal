import { z } from "zod";

/**
 * The papers there are, and what's picked for a print: which paper, how the picture lies on it, how
 * it's cut and how many sheets it's spread over. Lengths someone sets are kept in millimetres,
 * whatever unit they were typed in.
 */

export const MM_PER_INCH = 25.4;
/** What's laid on a page is in points, 72 to an inch, which is what a PDF is measured in. */
export const POINTS_PER_MM = 72 / MM_PER_INCH;

export const PrintUnitSchema = z.enum(["mm", "cm", "in", "px"]);
export type TPrintUnit = z.output<typeof PrintUnitSchema>;

/** The units, with how much one step of a field is in each and how finely it's shown. */
export const PRINT_UNITS: { id: TPrintUnit; label: string; step: number; decimals: number }[] = [
	{ id: "mm", label: "mm", step: 1, decimals: 2 },
	{ id: "cm", label: "cm", step: 0.5, decimals: 3 },
	{ id: "in", label: "in", step: 0.25, decimals: 4 },
	{ id: "px", label: "px", step: 10, decimals: 1 },
];

/** How many millimetres one of a unit is. A px is as large as the resolution makes it. */
export const mmOf = (unit: TPrintUnit, pixelsPerInch: number) =>
	unit === "mm"
		? 1
		: unit === "cm"
			? 10
			: unit === "in"
				? MM_PER_INCH
				: MM_PER_INCH / pixelsPerInch;

interface IPaper {
	id: string;
	name: string;
	/** Its sides standing up, in its own unit. */
	size: [number, number];
	unit: "mm" | "cm" | "in";
}

/** Every paper with a name, in the order they're listed. A new one is a line here. */
export const PAPERS: IPaper[] = [
	{ id: "a6", name: "A6", size: [105, 148], unit: "mm" },
	{ id: "a5", name: "A5", size: [148, 210], unit: "mm" },
	{ id: "a4", name: "A4", size: [210, 297], unit: "mm" },
	{ id: "a3", name: "A3", size: [297, 420], unit: "mm" },
	{ id: "a2", name: "A2", size: [420, 594], unit: "mm" },
	{ id: "a1", name: "A1", size: [594, 841], unit: "mm" },
	{ id: "letter", name: "Letter", size: [8.5, 11], unit: "in" },
	{ id: "legal", name: "Legal", size: [8.5, 14], unit: "in" },
	{ id: "tabloid", name: "Tabloid", size: [11, 17], unit: "in" },
	{ id: "photo4x6", name: "Photo", size: [4, 6], unit: "in" },
	{ id: "photo8x10", name: "Photo", size: [8, 10], unit: "in" },
	{ id: "poster30x40", name: "Poster", size: [30, 40], unit: "cm" },
	{ id: "poster50x70", name: "Poster", size: [50, 70], unit: "cm" },
	{ id: "poster70x100", name: "Poster", size: [70, 100], unit: "cm" },
	{ id: "poster12x18", name: "Poster", size: [12, 18], unit: "in" },
	{ id: "poster18x24", name: "Poster", size: [18, 24], unit: "in" },
	{ id: "poster24x36", name: "Poster", size: [24, 36], unit: "in" },
	{ id: "square30", name: "Square", size: [30, 30], unit: "cm" },
	{ id: "square12", name: "Square", size: [12, 12], unit: "in" },
];

/** A paper's name with its size, as it's listed. */
export const paperLabelOf = ({ name, size: [width, height], unit }: IPaper) =>
	`${name}, ${width} × ${height} ${unit}`;

/** The paper that's as large as the picture is, and the one whose sides are typed. */
export const PICTURE_PAPER = "picture";
export const CUSTOM_PAPER = "custom";

export const OrientationSchema = z.enum(["portrait", "landscape"]);
export type TOrientation = z.output<typeof OrientationSchema>;

/** `repeat` is for a pattern that repeats: its tiles, at their actual size, all over the paper. */
export const PlacementSchema = z.enum(["fit", "fill", "actual", "repeat"]);
export type TPlacement = z.output<typeof PlacementSchema>;

export const MarkKindSchema = z.enum(["crop", "registration"]);
export type TMarkKind = z.output<typeof MarkKindSchema>;

const MmSchema = z.number().min(0).max(5000);

/** A poster that's as large as the sheets asked for cover. */
export const SHEETS_SIZE = "sheets";

/** The most sheets a poster has each way. */
export const MOST_SHEETS_ACROSS = 30;

/** `lines` are those to cut along and to lay the next sheet on, `label` each sheet's place. */
export const PosterMarkKindSchema = z.enum(["lines", "label"]);
export type TPosterMarkKind = z.output<typeof PosterMarkKindSchema>;

/** One picture over several sheets of the paper, to cut and glue together. */
export const PosterSchema = z.object({
	enabled: z.boolean().default(false),
	/** How large it is once it's glued: the id of a paper, `picture`, `custom` or `sheets`. */
	size: z.string().default(SHEETS_SIZE),
	customWidth: MmSchema.min(5).default(600),
	customHeight: MmSchema.min(5).default(400),
	columnCount: z.number().int().min(1).max(MOST_SHEETS_ACROSS).default(2),
	rowCount: z.number().int().min(1).max(MOST_SHEETS_ACROSS).default(2),
	/** How much two sheets side by side share, to glue one on the other. */
	overlap: MmSchema.max(100).default(10),
	/** What the printer can't reach along each edge of a sheet. */
	margin: MmSchema.max(100).default(5),
	/** What's drawn on the sheets for whoever puts them together, one of a kind at most for now. */
	marks: z.array(z.object({ id: z.string(), kind: PosterMarkKindSchema })).default([
		{ id: "lines", kind: "lines" },
		{ id: "label", kind: "label" },
	]),
});
export type TPosterSettings = z.output<typeof PosterSchema>;

export const PrintSettingsSchema = z.object({
	/** The id of a paper, `picture` or `custom`. */
	paper: z.string().default("a4"),
	customWidth: MmSchema.min(5).default(200),
	customHeight: MmSchema.min(5).default(200),
	/** The unit lengths are shown and typed in. */
	unit: PrintUnitSchema.default("mm"),
	/** Which way the paper lies; null goes by the picture, the way it fills most of it. */
	orientation: OrientationSchema.nullable().default(null),
	placement: PlacementSchema.default("fit"),
	/** How many of the picture's px go to an inch, where it's printed at its actual size. */
	pixelsPerInch: z.number().min(1).max(2400).default(96),
	/** How far in from the paper's edges the picture stays. */
	margin: MmSchema.max(500).default(0),
	/** How far past where the paper is cut the picture goes on. */
	bleed: MmSchema.max(50).default(0),
	/** What's drawn outside the picture for whoever cuts it, one of a kind at most for now. */
	marks: z.array(z.object({ id: z.string(), kind: MarkKindSchema })).default([]),
	poster: PosterSchema.prefault({}),
});
export type TPrintSettings = z.output<typeof PrintSettingsSchema>;

export interface ISize {
	width: number;
	height: number;
}

/** The paper in millimetres, lying the way it's asked to. */
export const paperSizeOf = (picture: ISize, settings: TPrintSettings): ISize => {
	const { paper, customWidth, customHeight, pixelsPerInch, margin } = settings;

	if (paper === PICTURE_PAPER) {
		const perPx = mmOf("px", pixelsPerInch);

		return {
			width: picture.width * perPx + margin * 2,
			height: picture.height * perPx + margin * 2,
		};
	}

	if (paper === CUSTOM_PAPER) {
		return { width: customWidth, height: customHeight };
	}

	const { size, unit } = PAPERS.find(({ id }) => id === paper) ?? PAPERS[2];
	const [short, long] = size.map((side) => side * mmOf(unit, pixelsPerInch));

	return orientationOf(picture, settings) === "landscape"
		? { width: long, height: short }
		: { width: short, height: long };
};

/** Which way the paper lies: as picked, else as the picture does. */
export const orientationOf = (picture: ISize, { orientation }: TPrintSettings): TOrientation =>
	orientation ?? (picture.width > picture.height ? "landscape" : "portrait");

/** Whether the paper's name says how long its sides are, so it can be turned. */
export const canTurnPaper = ({ paper }: TPrintSettings) => {
	const named = PAPERS.find(({ id }) => id === paper);

	return !!named && named.size[0] !== named.size[1];
};

/** Whether the picture is spread over several sheets, for which the paper has to be a real one. */
export const isPoster = ({ poster, paper }: TPrintSettings) =>
	poster.enabled && paper !== PICTURE_PAPER;

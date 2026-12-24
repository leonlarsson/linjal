import { z } from "zod";

import type { IBounds } from "#/lib/math";

import type { TPath } from "./path";
import type { IPdfPage, IPrintMarks } from "./pdfWriter";

/**
 * How a picture lies on paper: how large the paper is, how large the picture on it, what goes past
 * the edge for the knife, and the marks that say where to cut. Worked out here once, for the PDF
 * and the preview alike.
 *
 * Lengths someone sets are kept in millimetres, whatever unit they were typed in; what's laid on a
 * page is in points, 72 to an inch, which is what a PDF is measured in.
 */

export const MM_PER_INCH = 25.4;
const POINTS_PER_MM = 72 / MM_PER_INCH;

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
});
export type TPrintSettings = z.output<typeof PrintSettingsSchema>;

interface ISize {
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

/** How the picture gets past where the paper is cut. */
export type TBleedWay =
	/** It doesn't: no bleed is asked for, or the picture ends inside the paper. */
	| "none"
	/** The drawing goes on outside its artboard, or there's more of it than the paper shows. */
	| "continues"
	/** It ends at its artboard, so it's printed a little larger. */
	| "enlarged";

export interface IPrintLayout {
	/** The finished piece, in millimetres. */
	paper: ISize;
	/** The picture as it's printed, in millimetres, what's cut off it included. */
	picture: ISize;
	pages: IPdfPage[];
	/** How many points one of the drawing's px takes. */
	scale: number;
	/** How far past its artboard the drawing is shown, in its px. */
	reach: number;
	bleedWay: TBleedWay;
	/** How much larger it's printed for the bleed: 1.02 is two hundredths. */
	enlarged: number;
	/** Some of the picture is off the paper. */
	isCutOff: boolean;
	/** How many tiles, across and down, one that repeats is laid as; null for one picture. */
	tiles: [number, number] | null;
}

/** How far from the edge a mark starts, how long it is and what's left outside it, in mm. */
const MARK_GAP = 1;
const LEAST_MARK_START = 3;
const MARK_LENGTH = 5;
const MARK_ROOM = 2;
/** How wide the lines of marks are, in points: as thin as every printer can still make. */
const MARK_WIDTH = 0.25;
/** How large the circle of a registration mark is, in mm. */
const TARGET_RADIUS = 1.5;

/** How near two places in points count as one. */
const NEARLY = 0.01;

const grown = ({ minX, minY, maxX, maxY }: IBounds, x: number, y = x): IBounds => ({
	minX: minX - x,
	minY: minY - y,
	maxX: maxX + x,
	maxY: maxY + y,
});

/** Two lines at each corner, running away from it, that a knife is laid along. */
const cropMarks = ({ minX, minY, maxX, maxY }: IBounds, start: number): TPath => {
	const end = start + MARK_LENGTH * POINTS_PER_MM;
	return [
		...[minY, maxY].flatMap(
			(y): TPath => [
				["M", minX - end, y],
				["L", minX - start, y],
				["M", maxX + start, y],
				["L", maxX + end, y],
			],
		),
		...[minX, maxX].flatMap(
			(x): TPath => [
				["M", x, minY - end],
				["L", x, minY - start],
				["M", x, maxY + start],
				["L", x, maxY + end],
			],
		),
	];
};

/** A circle with a cross in it at the middle of each side, which lies on itself on every plate. */
const registrationMarks = ({ minX, minY, maxX, maxY }: IBounds, start: number): TPath => {
	const half = (MARK_LENGTH / 2) * POINTS_PER_MM;
	const out = start + half;
	const [x, y] = [(minX + maxX) / 2, (minY + maxY) / 2];
	return [
		[x, minY - out],
		[x, maxY + out],
		[minX - out, y],
		[maxX + out, y],
	].flatMap(
		([cx, cy]): TPath => [
			["O", cx, cy, TARGET_RADIUS * POINTS_PER_MM],
			["M", cx - half, cy],
			["L", cx + half, cy],
			["M", cx, cy - half],
			["L", cx, cy + half],
		],
	);
};

const MARKS: Record<TMarkKind, (trim: IBounds, start: number) => TPath> = {
	crop: cropMarks,
	registration: registrationMarks,
};

/**
 * Lays a picture on its paper. `goesOn` says whether the drawing has something to show outside its
 * artboard; if not, a bleed is made by printing it a little larger.
 */
export const layOutPrint = (
	drawing: ISize,
	settings: TPrintSettings,
	goesOn: boolean,
): IPrintLayout => {
	const { placement, pixelsPerInch, marks } = settings;
	const paper = paperSizeOf(drawing, settings);
	const [width, height] = [paper.width * POINTS_PER_MM, paper.height * POINTS_PER_MM];
	// Some of the paper is always left to print on.
	const margin = Math.min(settings.margin * POINTS_PER_MM, width / 2 - 1, height / 2 - 1);
	// A picture that ends inside the paper isn't cut anywhere.
	const bleedMm = settings.margin > 0 ? 0 : settings.bleed;
	const bleed = bleedMm * POINTS_PER_MM;
	const start = Math.max(bleedMm + MARK_GAP, LEAST_MARK_START) * POINTS_PER_MM;
	const room = marks.length > 0 ? start + (MARK_LENGTH + MARK_ROOM) * POINTS_PER_MM : bleed;
	const trim = { minX: room, minY: room, maxX: room + width, maxY: room + height };
	const area = grown(trim, -margin);
	const [areaWidth, areaHeight] = [width - margin * 2, height - margin * 2];
	const repeats = placement === "repeat";
	const isActual = repeats || placement === "actual" || settings.paper === PICTURE_PAPER;
	// Tiles go on for as long as there's paper, so what's laid on it is as large as it is.
	const perPx = 72 / pixelsPerInch;
	const picture = repeats ? { width: areaWidth / perPx, height: areaHeight / perPx } : drawing;
	const [across, down] = [areaWidth / picture.width, areaHeight / picture.height];
	const plain = isActual
		? perPx
		: placement === "fit"
			? Math.min(across, down)
			: Math.max(across, down);
	// Which ways the picture goes right up to where the paper is cut.
	const isAtEdge = {
		x: margin === 0 && picture.width * plain >= width - NEARLY,
		y: margin === 0 && picture.height * plain >= height - NEARLY,
	};
	const needsBleed = bleed > 0 && (isAtEdge.x || isAtEdge.y);
	const shown = grown(trim, isAtEdge.x ? bleed : 0, isAtEdge.y ? bleed : 0);
	// How much larger the picture has to be to reach all that by itself.
	const enlarged = needsBleed
		? Math.max(
				isAtEdge.x ? (width + bleed * 2) / (picture.width * plain) : 1,
				isAtEdge.y ? (height + bleed * 2) / (picture.height * plain) : 1,
				1,
			)
		: 1;
	const isEnlarged = enlarged > 1 && !goesOn;
	const scale = plain * (isEnlarged ? enlarged : 1);
	const [x, y] = [
		(trim.minX + trim.maxX - picture.width * scale) / 2,
		(trim.minY + trim.maxY - picture.height * scale) / 2,
	];
	const placed = {
		minX: x,
		minY: y,
		maxX: x + picture.width * scale,
		maxY: y + picture.height * scale,
	};
	const within = margin > 0 ? area : shown;
	const clip = {
		minX: isAtEdge.x ? shown.minX : Math.max(placed.minX, within.minX),
		minY: isAtEdge.y ? shown.minY : Math.max(placed.minY, within.minY),
		maxX: isAtEdge.x ? shown.maxX : Math.min(placed.maxX, within.maxX),
		maxY: isAtEdge.y ? shown.maxY : Math.min(placed.maxY, within.maxY),
	};
	const reach = Math.max(
		(placed.minX - clip.minX) / scale,
		(placed.minY - clip.minY) / scale,
		(clip.maxX - placed.maxX) / scale,
		(clip.maxY - placed.maxY) / scale,
		0,
	);
	const page: IPdfPage = {
		width: width + room * 2,
		height: height + room * 2,
		trim,
		bleed: grown(trim, bleed),
		artworks: [{ matrix: [scale, 0, 0, scale, placed.minX, placed.minY], clip }],
		marks: marks.map(
			({ kind }): IPrintMarks => ({ path: MARKS[kind](trim, start), lineWidth: MARK_WIDTH }),
		),
	};
	return {
		paper,
		picture: {
			width: (picture.width * scale) / POINTS_PER_MM,
			height: (picture.height * scale) / POINTS_PER_MM,
		},
		pages: [page],
		scale,
		reach: reach > NEARLY ? reach : 0,
		bleedWay: !needsBleed ? "none" : isEnlarged ? "enlarged" : "continues",
		enlarged: isEnlarged ? enlarged : 1,
		isCutOff: placed.minX < area.minX - 0.5 || placed.minY < area.minY - 0.5,
		tiles: repeats ? [picture.width / drawing.width, picture.height / drawing.height] : null,
	};
};

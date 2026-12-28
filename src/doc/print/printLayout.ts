import type { IBounds } from "#/lib/math";
import type { ISize } from "#/lib/size";

import type { TPath } from "../geometry/path";
import type { IPdfPage, IPrintMarks } from "../pdf/pdfWriter";

import {
	isPoster,
	orientationOf,
	PICTURE_PAPER,
	POINTS_PER_MM,
	paperSizeOf,
	type TMarkKind,
	type TOrientation,
	type TPrintSettings,
} from "./paper";
import { layOutPoster, posterOrientationOf } from "./posterLayout";

/**
 * How a picture lies on paper: how large the paper is, how large the picture on it, what goes past
 * the edge for the knife, and the marks that say where to cut. Worked out here once, for the PDF
 * and the preview alike. What's picked is in `paper.ts`, and a picture over several sheets is laid
 * out in `posterLayout.ts`.
 */

/** How the picture gets past where the paper is cut. */
export type TBleedWay =
	/** It doesn't: no bleed is asked for, or the picture ends inside the paper. */
	| "none"
	/** The drawing goes on outside its artboard, or there's more of it than the paper shows. */
	| "continues"
	/** It ends at its artboard, so it's printed a little larger. */
	| "enlarged";

/** The sheets a picture is spread over. */
export interface IPosterLayout {
	/** How many sheets lie side by side, and how many rows of them. The pages go row by row. */
	columnCount: number;
	rowCount: number;
	/** How large it is once it's cut and glued, in millimetres. */
	finished: ISize;
}

export interface IPrintLayout {
	/** The finished piece, or one sheet of a poster, in millimetres. */
	paper: ISize;
	/** Which way the paper lies. */
	orientation: TOrientation;
	/** Null for a picture on one sheet. */
	poster: IPosterLayout | null;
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
	if (isPoster(settings)) {
		return layOutPoster(drawing, settings);
	}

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
		orientation: orientationOf(drawing, settings),
		poster: null,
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

/** Which way the paper lies: a poster's sheets lie the way that suits the whole of it. */
export const printOrientationOf = (drawing: ISize, settings: TPrintSettings) =>
	isPoster(settings) ? posterOrientationOf(drawing, settings) : orientationOf(drawing, settings);

/** How far apart a poster's sheets lie, as a share of a sheet's shorter side. */
const SHEET_GAP = 0.05;

/**
 * Where every page is when they're all laid out to look at: a poster's sheets in their rows, a
 * little apart, as they'd lie on the floor before they're cut. In points.
 */
export const floorOf = ({ pages, poster }: IPrintLayout) => {
	const [{ width, height }] = pages;
	const { columnCount, rowCount } = poster ?? { columnCount: 1, rowCount: 1 };
	const gap = Math.min(width, height) * SHEET_GAP;

	return {
		width: columnCount * (width + gap) - gap,
		height: rowCount * (height + gap) - gap,
		places: pages.map((_, i) => ({
			x: (i % columnCount) * (width + gap),
			y: Math.floor(i / columnCount) * (height + gap),
		})),
	};
};

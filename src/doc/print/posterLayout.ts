import type { IBounds, TMatrix } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { polygonPath, type TPath, type TSegment, transformPath } from "../geometry/path";
import type { IPdfPage, IPrintMarks } from "../pdf/pdfWriter";
import { LETTERING } from "../starters/lettering";
import { parsePathData } from "../svg/svgPath";

import {
	orientationOf,
	PICTURE_PAPER,
	POINTS_PER_MM,
	paperSizeOf,
	SHEETS_SIZE,
	type TOrientation,
	type TPosterMarkKind,
	type TPosterSettings,
	type TPrintSettings,
} from "./paper";
import type { IPrintLayout } from "./printLayout";

/**
 * A picture over several sheets of paper, to be cut and glued. Each sheet shows its own part and a
 * strip of the next one's, to the right of it and below. Its left and top edges are cut along the
 * picture and laid over the strips of the sheets before it, just past the dashed lines there. So all that's
 * drawn to help lies in a strip that the next sheet covers, or just outside the picture, where it's
 * cut away, and none of it is seen on the poster.
 */

const LEAST_PRINTED = 10;

const CUT_WIDTH = 0.25;
const LAY_WIDTH = 0.5;
/** What's white round a dashed line, so it shows on a picture of any color. */
const LAY_GROUND = 1.5;
/**
 * How far past where the next sheet starts its dashed line lies, in mm. Right there, it would show
 * as soon as a sheet is glued a hair off, while the picture goes on under it and shows nothing.
 */
const LAY_INSET = 1;
const DASH = 2;

const LETTER_HEIGHT = 2;
const LETTER_ROOM = 0.8;
/** How far from the picture a label is that has no strip to lie in, in mm. */
const LABEL_GAP = 0.6;

const NEARLY = 0.01;

interface IWay {
	count: number;
	step: number;
	start: number;
	length: number;
	overlap: number;
}

/** As few sheets as `length` takes. What they cover more than it is left evenly on both sides, so no sheet is a sliver. */
const wayOf = (length: number, printed: number, overlap: number): IWay => {
	const step = printed - overlap;
	const count = Math.max(Math.ceil((length - overlap - NEARLY) / step), 1);

	return { count, step, start: (count * step + overlap - length) / 2, length, overlap };
};

interface ISheets {
	orientation: TOrientation;
	sheet: ISize;
	margin: number;
	printed: ISize;
	overlap: number;
}

const sheetsOf = (drawing: ISize, settings: TPrintSettings, orientation: TOrientation): ISheets => {
	const { width, height } = paperSizeOf(drawing, { ...settings, orientation });
	const { poster } = settings;
	const shorter = Math.min(width, height);
	const margin = Math.min(poster.margin, Math.max((shorter - LEAST_PRINTED) / 2, 0));
	const overlap = Math.min(poster.overlap, (shorter - margin * 2) / 2);

	return {
		orientation,
		sheet: { width: width * POINTS_PER_MM, height: height * POINTS_PER_MM },
		margin: margin * POINTS_PER_MM,
		printed: {
			width: (width - margin * 2) * POINTS_PER_MM,
			height: (height - margin * 2) * POINTS_PER_MM,
		},
		overlap: overlap * POINTS_PER_MM,
	};
};

const coveredBy = ({ printed, overlap }: ISheets, { columnCount, rowCount }: TPosterSettings) => ({
	width: (printed.width - overlap) * columnCount + overlap,
	height: (printed.height - overlap) * rowCount + overlap,
});

const sizesOf = (drawing: ISize, settings: TPrintSettings, sheets: ISheets) => {
	const { poster, placement, pixelsPerInch } = settings;
	const perPx = 72 / pixelsPerInch;
	const sizeAt = (scale: number) => ({
		width: drawing.width * scale,
		height: drawing.height * scale,
	});

	if (poster.size === PICTURE_PAPER) {
		return { scale: perPx, picture: sizeAt(perPx), finished: sizeAt(perPx) };
	}

	const isBySheets = poster.size === SHEETS_SIZE;
	const { size, customWidth, customHeight } = poster;
	const asked = paperSizeOf(drawing, {
		...settings,
		paper: size,
		customWidth,
		customHeight,
		orientation: null,
	});
	const area = isBySheets
		? coveredBy(sheets, poster)
		: { width: asked.width * POINTS_PER_MM, height: asked.height * POINTS_PER_MM };

	if (placement === "repeat") {
		return { scale: perPx, picture: area, finished: area };
	}

	const [across, down] = [area.width / drawing.width, area.height / drawing.height];
	const scale =
		placement === "actual"
			? perPx
			: placement === "fit"
				? Math.min(across, down)
				: Math.max(across, down);
	const picture = sizeAt(scale);
	// Asked for in sheets, it's no larger than the picture: nobody wants bare sheets round it.
	const finished = isBySheets
		? {
				width: Math.min(picture.width, area.width),
				height: Math.min(picture.height, area.height),
			}
		: area;

	return { scale, picture, finished };
};

/**
 * The way the paper lies: as it's picked, else the way that makes the picture largest, or that
 * takes the fewest sheets where the size is given. When it's all the same, as the picture does.
 */
const bestSheets = (drawing: ISize, settings: TPrintSettings): ISheets => {
	const natural = orientationOf(drawing, settings);
	const other = natural === "portrait" ? "landscape" : "portrait";
	const asked = sheetsOf(drawing, settings, natural);

	if (settings.orientation) {
		return asked;
	}

	const turned = sheetsOf(drawing, settings, other);
	const { poster } = settings;
	const worthOf = (sheets: ISheets) => {
		if (poster.size === SHEETS_SIZE) {
			const area = coveredBy(sheets, poster);

			return Math.min(area.width / drawing.width, area.height / drawing.height);
		}

		const { finished } = sizesOf(drawing, settings, sheets);
		const { printed, overlap } = sheets;

		return (
			-wayOf(finished.width, printed.width, overlap).count *
			wayOf(finished.height, printed.height, overlap).count
		);
	};

	return worthOf(turned) > worthOf(asked) + NEARLY / 100 ? turned : asked;
};

/** Which way a poster's sheets lie. */
export const posterOrientationOf = (drawing: ISize, settings: TPrintSettings) =>
	bestSheets(drawing, settings).orientation;

const dashed = (x: number, y: number, toX: number, toY: number): TPath => {
	const length = Math.hypot(toX - x, toY - y);
	const dash = DASH * POINTS_PER_MM;
	const at = (along: number): [number, number] => [
		x + ((toX - x) * along) / length,
		y + ((toY - y) * along) / length,
	];

	return Array.from({ length: Math.ceil(length / (dash * 2)) }, (_, i): TPath => {
		const from = i * dash * 2;

		return [
			["M", ...at(from)],
			["L", ...at(Math.min(from + dash, length))],
		];
	}).flat();
};

interface IMarkedSheet {
	page: ISize;
	shown: IBounds;
	/** Where the sheet to the right, and the one below, start on this one; null at the end. */
	next: { x: number | null; y: number | null };
	column: number;
	row: number;
}

/** Where in a strip the dashed line's middle lies: in one place, or none if it's too narrow. */
const layPlacesOf = (from: number | null, to: number) => {
	const room = from === null ? 0 : to - from - LAY_GROUND;

	return from === null || room <= 0
		? []
		: [from + Math.min(LAY_INSET * POINTS_PER_MM, room / 2) + LAY_GROUND / 2];
};

const linesOf = ({ page, shown, next }: IMarkedSheet): IPrintMarks[] => {
	const { minX, minY, maxX, maxY } = shown;
	// Just outside the picture, so none of a line is left on the poster.
	const out = CUT_WIDTH / 2;
	const cuts: TPath = [
		["M", minX - out, 0],
		["L", minX - out, page.height],
		["M", 0, minY - out],
		["L", page.width, minY - out],
	];

	if (next.x === null) {
		cuts.push(["M", maxX + out, 0], ["L", maxX + out, page.height]);
	}

	if (next.y === null) {
		cuts.push(["M", 0, maxY + out], ["L", page.width, maxY + out]);
	}

	const lays = [
		...layPlacesOf(next.x, maxX).map((x) => [x, minY, x, maxY] as const),
		...layPlacesOf(next.y, maxY).map((y) => [minX, y, maxX, y] as const),
	];

	return [
		{ path: cuts, lineWidth: CUT_WIDTH },
		...(lays.length > 0
			? [
					{
						path: lays.flatMap(
							([x, y, toX, toY]): TPath => [
								["M", x, y],
								["L", toX, toY],
							],
						),
						lineWidth: LAY_GROUND,
						isWhite: true,
					},
					{ path: lays.flatMap((line) => dashed(...line)), lineWidth: LAY_WIDTH },
				]
			: []),
	];
};

/** Each letter's outline as it's baked, kept: hundreds of sheets say the same few. */
const outlines = new Map<string, TPath>();

const outlineOf = (letter: string): TPath => {
	const known = outlines.get(letter);

	if (known) {
		return known;
	}

	const outline = parsePathData(LETTERING.grotesk.glyphs[letter]?.d ?? "").flatMap(
		({ start, pieces }): TPath => [
			["M", ...start],
			...pieces.map(
				({ to, c1, c2 }): TSegment =>
					c1 || c2 ? ["C", ...(c1 ?? to), ...(c2 ?? to), ...to] : ["L", ...to],
			),
			["Z"],
		],
	);
	outlines.set(letter, outline);

	return outline;
};

/** Words in capitals 1 tall, standing on 0 from x = 0, and how long they are. */
const wordsPath = (text: string) => {
	const { capHeight, glyphs } = LETTERING.grotesk;
	const scale = 1 / capHeight;
	let x = 0;
	const path: TPath = [];

	for (const letter of text) {
		const glyph = glyphs[letter];
		path.push(...transformPath(outlineOf(letter), [scale, 0, 0, scale, x, 0]));
		x += (glyph?.advance ?? glyphs["0"].advance / 2) * scale;
	}

	return { path, width: x };
};

/**
 * A sheet's row and column, small: in the strip the sheet below it covers, or the one to its right,
 * running down it. The last sheet has neither, so its label is right under the picture.
 */
const labelOf = ({ page, shown, next, column, row }: IMarkedSheet): IPrintMarks[] => {
	const size = LETTER_HEIGHT * POINTS_PER_MM;
	const room = LETTER_ROOM * POINTS_PER_MM;
	const { path, width } = wordsPath(`ROW ${row + 1} COLUMN ${column + 1}`);
	const [long, tall] = [width * size + room * 2, size + room * 2];
	const labelAt = (x: number, y: number, isDown: boolean): IPrintMarks[] => {
		const turn = ([along, off]: [number, number]): [number, number] =>
			isDown ? [x - off, y + along] : [x + along, y + off];
		const [tx, ty] = turn([room, size / 2]);
		const matrix: TMatrix = isDown ? [0, size, -size, 0, tx, ty] : [size, 0, 0, size, tx, ty];
		const ground = polygonPath(
			[
				[0, -tall / 2],
				[long, -tall / 2],
				[long, tall / 2],
				[0, tall / 2],
			].map(([along, off]) => turn([along, off])),
		);

		return [
			{ path: ground, lineWidth: null, isWhite: true },
			{ path: transformPath(path, matrix), lineWidth: null },
		];
	};
	const taken = LAY_INSET * POINTS_PER_MM + LAY_GROUND;
	const middleOf = (from: number, to: number) => (from + taken + to) / 2;
	const holds = (from: number, to: number) => to - from - taken >= tall;
	const indent = room * 3;

	if (next.y !== null && holds(next.y, shown.maxY) && long + indent < shown.maxX - shown.minX) {
		return labelAt(shown.minX + indent, middleOf(next.y, shown.maxY), false);
	}

	if (next.x !== null && holds(next.x, shown.maxX) && long + indent < shown.maxY - shown.minY) {
		return labelAt(middleOf(next.x, shown.maxX), shown.minY + indent, true);
	}

	// On bare paper it needs no white behind it, which would cover the picture's last row.
	const top = shown.maxY + LABEL_GAP * POINTS_PER_MM;

	return top + size <= page.height
		? labelAt(shown.minX, top + size / 2, false).filter(({ isWhite }) => !isWhite)
		: [];
};

const MARKS: Record<TPosterMarkKind, (sheet: IMarkedSheet) => IPrintMarks[]> = {
	lines: linesOf,
	label: labelOf,
};

/** Lays a picture on as many sheets as it takes, or as large as the sheets asked for make it. */
export const layOutPoster = (drawing: ISize, settings: TPrintSettings): IPrintLayout => {
	const sheets = bestSheets(drawing, settings);
	const { sheet, margin, printed, overlap } = sheets;
	const { scale, picture, finished } = sizesOf(drawing, settings, sheets);
	const across = wayOf(finished.width, printed.width, overlap);
	const down = wayOf(finished.height, printed.height, overlap);
	const partOf = ({ step, start, length }: IWay, at: number, longest: number) => ({
		from: margin + Math.max(start - at * step, 0),
		to: margin + Math.min(start + length - at * step, longest),
	});
	/** Where the sheet after this one starts, if they share a strip to glue. */
	const nextOf = ({ count, step }: IWay, at: number) =>
		at < count - 1 && overlap > NEARLY ? margin + step : null;
	const pages = Array.from({ length: down.count * across.count }, (_, i): IPdfPage => {
		const [column, row] = [i % across.count, Math.floor(i / across.count)];
		const x = partOf(across, column, printed.width);
		const y = partOf(down, row, printed.height);
		const shown = { minX: x.from, minY: y.from, maxX: x.to, maxY: y.to };
		const whole = { minX: 0, minY: 0, maxX: sheet.width, maxY: sheet.height };
		const marked: IMarkedSheet = {
			page: sheet,
			shown,
			next: { x: nextOf(across, column), y: nextOf(down, row) },
			column,
			row,
		};

		return {
			...sheet,
			trim: whole,
			bleed: whole,
			artworks: [
				{
					matrix: [
						scale,
						0,
						0,
						scale,
						margin + across.start - column * across.step + (finished.width - picture.width) / 2,
						margin + down.start - row * down.step + (finished.height - picture.height) / 2,
					],
					clip: shown,
				},
			],
			marks: settings.poster.marks.flatMap(({ kind }) => MARKS[kind](marked)),
		};
	});
	const toMm = ({ width, height }: ISize) => ({
		width: width / POINTS_PER_MM,
		height: height / POINTS_PER_MM,
	});
	const isRepeated = settings.placement === "repeat" && settings.poster.size !== PICTURE_PAPER;

	return {
		paper: toMm(sheet),
		orientation: sheets.orientation,
		poster: { columnCount: across.count, rowCount: down.count, finished: toMm(finished) },
		picture: toMm(picture),
		pages,
		scale,
		reach: 0,
		bleedWay: "none",
		enlarged: 1,
		isCutOff: picture.width > finished.width + NEARLY || picture.height > finished.height + NEARLY,
		tiles: isRepeated
			? [picture.width / scale / drawing.width, picture.height / scale / drawing.height]
			: null,
	};
};

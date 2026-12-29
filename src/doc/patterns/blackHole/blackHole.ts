import { makeGroup, newShapeOf } from "#/doc/makers";
import type { TPoint, TShape } from "#/doc/schema/shape";
import { mixColors } from "#/lib/color";
import { clamp, degToRad, lerp, seededRandom, type TVec, thousandths } from "#/lib/math";

import { levelsFor } from "../dither/ditherLevels";
import type { TPattern } from "../patternSchema";
import { middleOf } from "../shared/outlines";
import { backdropOf, NO_STROKE, numberedIds } from "../shared/outlinesShape";
import type { IPatternMade } from "../shared/patternMade";
import { makePen, type TPen } from "../shared/pen";
import { markColorsOf } from "../shared/shares";

import { drawnHoles } from "./holes";
import { lensingOf } from "./lensing";
import { cornersOf, orbitsOf } from "./orbits";
import { type ISeen, lightIn } from "./scene";
import { throughScreen } from "./screen";
import { type IGrid, unitOf } from "./trace";

const MOST_SPECKS = 90_000;
const SIZES = 9;

/** A grid of places as far apart as that, square but for the hair that rows are apart to fill it. */
const gridOf = ({ box }: Pick<TPattern, "box">, apart: number): IGrid => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const wanted = Math.max(apart, Math.sqrt((width * height) / MOST_SPECKS), 0.5);
	const columns = Math.max(Math.round(width / wanted), 1);

	return { box, columns, rows: Math.max(Math.round(height / (width / columns)), 1) };
};

/** The color each place has, counted from 1, by how light it is or by what's there. */
const inksOf = ({ tones, tints }: ISeen, { columns, rows }: IGrid, options: TPattern) => {
	const { seed, blackHole: own } = options;
	const many = markColorsOf(options.colors).length;
	// Only specks on a grid show how they're laid out: drops of ink lie as they fall.
	const isOnGrid = own.drawnWith === "specks";
	const method = isOnGrid ? own.method : "smooth";
	const strength = isOnGrid ? own.dithering : 1;

	if (own.coloring === "light" || many === 1) {
		return levelsFor(method, { seed, levels: many, strength }, columns, rows, tones);
	}

	const shown = levelsFor(method, { seed, levels: 1, strength }, columns, rows, tones);
	const which = levelsFor(
		"bayer4",
		{ seed, levels: many - 1, strength },
		columns,
		rows,
		Float64Array.from(tints),
	);

	return shown.map((isShown, i) => (isShown > 0 ? which[i] + 1 : 0));
};

const pointAt = (id: string, x: number, y: number): TPoint => ({
	id,
	x: thousandths(x),
	y: thousandths(y),
	isDot: false,
	cornerRadius: null,
});

interface IDotsLook {
	name: string;
	color: string;
	size: number;
	shape: TShape["dots"]["shape"];
}

const dotsShape = (points: TPoint[], options: TPattern, groupId: string, look: IDotsLook) =>
	newShapeOf({
		name: look.name,
		groupId,
		points,
		edges: [],
		origin: middleOf(options.box),
		fill: null,
		stroke: NO_STROKE,
		dots: {
			enabled: true,
			placement: "everyPoint",
			shape: look.shape,
			size: Math.max(thousandths(look.size), 0.5),
			color: look.color,
		},
	} as unknown as Partial<TShape>);

/** Specks on a grid, or drops of ink that lie loosely where those would be. */
const specks = (options: TPattern, groupId: string, inks: string[]): TShape[] => {
	const { box, seed, size, blackHole: own } = options;
	const isInk = own.drawnWith === "ink";
	const grid = gridOf(options, size);
	const { columns, rows } = grid;
	const seen = throughScreen(lightIn(options, grid), grid, options);
	const found = inksOf(seen, grid, options);
	const cell = (box.maxX - box.minX) / columns;
	const tall = (box.maxY - box.minY) / rows;
	const idOf = numberedIds("s");
	const byInk = inks.map(() => [] as TPoint[]);
	const random = seededRandom(seed * 271 + 3);

	for (let i = 0; i < found.length; i++) {
		// Drawn for every place, so one that goes on or off moves no other.
		const [aside, down] = isInk ? [(random() - 0.5) * 0.85, (random() - 0.5) * 0.85] : [0, 0];

		if (found[i] > 0) {
			byInk[found[i] - 1].push(
				pointAt(
					idOf(),
					box.minX + ((i % columns) + 0.5 + aside) * cell,
					box.minY + (Math.floor(i / columns) + 0.5 + down) * tall,
				),
			);
		}
	}

	return byInk.flatMap((points, i) =>
		points.length === 0
			? []
			: [
					dotsShape(points, options, groupId, {
						name: `Light ${i + 1}`,
						color: inks[i],
						shape: isInk ? "circle" : "square",
						// Specks lap a hair, so nothing shows between them.
						size: isInk ? cell * 0.82 : Math.max(cell, tall) + Math.min(cell * 0.06, 0.4),
					}),
				],
	);
};

/** Round dots on a slanted grid, larger the lighter it is, as in print. */
const printed = (options: TPattern, groupId: string, inks: string[]): TShape[] => {
	const { box, blackHole: own } = options;
	const grid = gridOf(options, options.size * 0.8);
	const { columns, rows } = grid;
	const seen = throughScreen(lightIn(options, grid), grid, options);
	const cell = (box.maxX - box.minX) / columns;
	const tall = (box.maxY - box.minY) / rows;
	const idOf = numberedIds("s");
	const byLook = inks.map(() => Array.from({ length: SIZES }, () => [] as TPoint[]));

	for (let row = 0; row < rows; row++) {
		// Every other place of every other row, which is a grid that lies on its corner.
		for (let column = row % 2; column < columns; column += 2) {
			const i = row * columns + column;
			const tone = seen.tones[i];
			const size = Math.round(Math.sqrt(tone) * SIZES);

			if (size === 0) {
				continue;
			}

			const share = own.coloring === "light" ? tone : seen.tints[i];
			const ink = Math.min(Math.floor(share * inks.length), inks.length - 1);
			byLook[ink][size - 1].push(
				pointAt(idOf(), box.minX + (column + 0.5) * cell, box.minY + (row + 0.5) * tall),
			);
		}
	}

	return byLook.flatMap((bySize, ink) =>
		bySize.flatMap((points, i) =>
			points.length === 0
				? []
				: [
						dotsShape(points, options, groupId, {
							name: `Light ${ink + 1}, size ${i + 1}`,
							color: inks[ink],
							shape: "circle",
							size: cell * 1.62 * ((i + 1) / SIZES),
						}),
					],
		),
	);
};

/** Level lines across the picture, thicker the lighter it is. */
const scanned = (options: TPattern, pen: TPen, inks: string[]) => {
	const { box, size, blackHole: own } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const rows = Math.max(Math.round(height / Math.max(size * 1.35, height / 500)), 1);
	const columns = clamp(Math.round(width / Math.max(size * 0.5, 0.5)), 1, 900);
	const grid = { box, columns, rows };
	const { tones, tints } = throughScreen(lightIn(options, grid), grid, options);
	const tall = height / rows;

	for (let row = 0; row < rows; row++) {
		const y = box.minY + (row + 0.5) * tall;
		let [start, last] = [0, -1];

		for (let column = 0; column <= columns; column++) {
			const i = row * columns + column;
			const thick = column < columns ? Math.round(tones[i] * SIZES) : -1;
			const share = own.coloring === "light" ? tones[i] : tints[i];
			const ink = Math.min(Math.floor(share * inks.length), inks.length - 1);
			const look = column < columns && thick > 0 ? ink * 100 + thick : -1;

			if (look === last && column < columns) {
				continue;
			}

			if (last > 0) {
				const ends: TVec[] = [
					[box.minX + (start / columns) * width, y],
					[box.minX + (column / columns) * width, y],
				];
				pen.line(ends, {
					color: inks[Math.floor(last / 100)],
					width: tall * 0.94 * ((last % 100) / SIZES),
				});
			}

			[start, last] = [column, look];
		}
	}
};

/** The rings of every disk as fine lines, over the sky in specks. */
const drawnOrbits = (options: TPattern, pen: TPen, inks: string[]) => {
	const { box, size, blackHole: own } = options;
	const short = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	const lensing = lensingOf(own.bend);
	const holes = drawnHoles(options);
	const darks = holes.map((hole) => ({
		x: box.minX + hole.x * (box.maxX - box.minX),
		y: box.minY + hole.y * (box.maxY - box.minY),
		reach: lensing.edge * unitOf(hole, short, lensing),
	}));

	for (const [i, hole] of holes.entries()) {
		const isInDark = ([x, y]: TVec) =>
			darks.some((dark, k) => k !== i && Math.hypot(x - dark.x, y - dark.y) < dark.reach);

		const unit = unitOf(hole, short, lensing);
		const reach = (hole.outer - hole.inner) * lensing.edge * unit;
		const many = clamp(Math.round(reach / (size * 1.25)), 4, 90);

		for (const { spots, tone, inward, side, isClosed } of orbitsOf(
			options,
			hole,
			i,
			lensing,
			many,
			isInDark,
		)) {
			const share = own.coloring === "light" ? tone : own.coloring === "side" ? side : inward;
			pen.line(spots, {
				color: inks[clamp(Math.floor(share * inks.length), 0, inks.length - 1)],
				width: size * lerp(0.1, 0.62, tone),
				isRound: true,
				isClosed,
			});
		}

		if (own.ringStrength > 0) {
			const [x, y] = [
				box.minX + hole.x * (box.maxX - box.minX),
				box.minY + hole.y * (box.maxY - box.minY),
			];
			const far = lensing.edge * unit * 1.01;
			const sides = cornersOf(own.angularity) || 180;
			pen.line(
				Array.from({ length: sides }, (_, k): TVec => {
					const angle = degToRad(hole.turn) - (k / sides) * Math.PI * 2;

					return [x + Math.cos(angle) * far, y + Math.sin(angle) * far];
				}),
				{
					color: inks[inks.length - 1],
					width: size * 0.4 * Math.min(own.ringStrength, 2),
					isClosed: true,
				},
			);
		}
	}
};

/** A picture of black holes: the light of their disks and of the sky, bent on its way past them. */
export const blackHole = (options: TPattern): IPatternMade => {
	const { box, colors, size, blackHole: own } = options;
	const group = makeGroup("Black hole");
	const marks = markColorsOf(colors);
	const ground = mixColors(colors[0], marks[Math.floor(marks.length / 2)], own.washed * 0.35);
	const inks = marks.map((color) => mixColors(color, ground, own.washed * 0.3));
	const backdrop = backdropOf({ box, colors: [ground, ...colors.slice(1)] }, group.id);

	if (own.drawnWith === "scan" || own.drawnWith === "orbits") {
		const pen = makePen({
			groupId: group.id,
			origin: middleOf(box),
			glow: { strength: 0, radius: 0 },
		});
		pen.through({
			x: box.minX,
			y: box.minY,
			width: box.maxX - box.minX,
			height: box.maxY - box.minY,
		});

		if (own.drawnWith === "scan") {
			scanned(options, pen, inks);

			return { shapes: [backdrop, ...pen.shapes()], groups: [group] };
		}

		drawnOrbits(options, pen, inks);
		// Only the sky, and what's in the air: the disks are the lines.
		const without = {
			...options,
			size: size * 0.7,
			blackHole: {
				...own,
				dealsHoles: false,
				holeScale: 1,
				ringStrength: 0,
				holes: drawnHoles(options).map((hole) => ({ ...hole, light: 0 })),
			},
		};

		return {
			shapes: [backdrop, ...specks(without, group.id, inks), ...pen.shapes()],
			groups: [group],
		};
	}

	const draw = own.drawnWith === "dots" ? printed : specks;

	return { shapes: [backdrop, ...draw(options, group.id, inks)], groups: [group] };
};

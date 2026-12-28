import { makeGroup } from "#/doc/makers";
import { seededRandom } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { patternStrokeOf } from "../shared/linePaint";
import { backdropOf, type IPatternMade, middleOf } from "../shared/parts";

import { pick } from "./codes";
import { boxLoop, type ILoop } from "./icons";
import { drawMark, type IPen, iconMark, marksOf } from "./marks";
import {
	drawGrids,
	drawHeroes,
	groundsOf,
	layPoster,
	layTapes,
	plateLoop,
	printSmall,
	roomOfHero,
} from "./poster";
import {
	dealtOf,
	doOverlap,
	type IRect,
	inkAcross,
	inksOn,
	inset,
	makeSheet,
	type TLevel,
} from "./sheet";

const MOST_PLACES = 520;

interface IPlace {
	column: number;
	row: number;
	wide: number;
	tall: number;
}

export const finestCell = (width: number, height: number) =>
	Math.max(Math.sqrt((width * height) / MOST_PLACES), 8);

const gridOf = ({ box, size }: TPattern) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const wanted = Math.max(size, finestCell(width, height));
	const columns = Math.max(Math.round(width / wanted), 1);
	const rows = Math.max(Math.round(height / wanted), 1);
	const [across, down] = [width / columns, height / rows];
	const taken = new Uint8Array(columns * rows);

	return {
		columns,
		rows,
		cell: Math.min(across, down),
		isFree: ({ column, row, wide, tall }: IPlace) => {
			if (column < 0 || row < 0 || column + wide > columns || row + tall > rows) {
				return false;
			}

			for (let y = row; y < row + tall; y++) {
				for (let x = column; x < column + wide; x++) {
					if (taken[y * columns + x]) {
						return false;
					}
				}
			}

			return true;
		},
		take: ({ column, row, wide, tall }: IPlace) => {
			for (let y = Math.max(row, 0); y < Math.min(row + tall, rows); y++) {
				for (let x = Math.max(column, 0); x < Math.min(column + wide, columns); x++) {
					taken[y * columns + x] = 1;
				}
			}
		},
		rectOf: ({ column, row, wide, tall }: IPlace): IRect => ({
			x: box.minX + column * across,
			y: box.minY + row * down,
			width: wide * across,
			height: tall * down,
		}),
	};
};

export type TGrid = ReturnType<typeof gridOf>;

export const sheetIn = (options: TPattern): IPatternMade => {
	const { box, colors, nuIndustrial, seed, stray, variant, cellGap } = options;
	const group = makeGroup("Nu Industrial");
	const sheet = makeSheet();
	const grid = gridOf(options);
	// Kept apart from the rest.
	// So a large mark that moves hides what it comes to lie over and moves nothing else.
	const underHeroes = gridOf(options);
	const { columns, rows, cell, rectOf } = grid;
	const unit = cell / 8;
	const flow = ((options.flowShift % 1) + 1) % 1;
	const [ground, ...rest] = colors;
	const penOn = (random: () => number, on: string, level: TLevel): IPen => {
		const { ink, accents } = inksOn(on, colors);

		return {
			sheet,
			random,
			unit,
			level,
			ground: on,
			ink,
			accent: dealtOf(colors, random(), (color) => accents.includes(color)) ?? ink,
			flow,
			nuIndustrial,
		};
	};
	/** A cell's own numbers, so a change to one leaves the others as they were. */
	const randomAt = (column: number, row: number) =>
		seededRandom(seed * 40503 + row * 1013 + column * 7 + 11);
	const plates: { rect: IRect; color: string }[] = [];
	const groundAt = (x: number, y: number) => {
		for (let i = plates.length - 1; i >= 0; i--) {
			const { rect, color } = plates[i];

			if (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) {
				return color;
			}
		}

		return ground;
	};
	const outlines: ILoop[] = [];
	const lay = (place: IRect, color: string, random: () => number, level: TLevel = 0.5) => {
		plates.push({ rect: place, color });
		const cuts = [random() < 0.3, random() < 0.6, random() < 0.3, random() < 0.6];
		// A field or a tape runs on past the edge, so only what lies on them has corners to take off.
		const plate =
			level === 0
				? boxLoop(place.x, place.y, place.width, place.height)
				: plateLoop(place, nuIndustrial, cell, cuts);
		sheet.fill(level, color, [plate]);
		outlines.push(plate);
	};
	const thrown = seededRandom(seed * 2654435 + 5);
	/** The size of a plate: larger ones oftener as the layout strays from even. */
	const extentOf = (random: () => number): [number, number] => {
		if (random() > stray * 1.1) {
			return [1, 1];
		}

		return pick(random, [
			[2, 1],
			[2, 1],
			[1, 2],
			[2, 2],
			[2, 2],
			[3, 1],
			[3, 2],
			[1, 3],
			[4, 1],
			[3, 3],
			[4, 2],
		] as [number, number][]);
	};
	const gap = cell * cellGap;
	const marks = marksOf(options);

	if (variant === "sheet") {
		const fields = [
			thrown() < nuIndustrial.accentShare * 1.6,
			thrown() < nuIndustrial.accentShare * 0.8,
		];
		fields.forEach((isThere, i) => {
			const [share, side, dealt] = [thrown(), Math.floor(thrown() * 4), thrown()];

			if (!isThere || rest.length === 0) {
				return;
			}

			const isAcross = side % 2 === (i === 0 ? 0 : 1);
			const deep = Math.max(Math.round((isAcross ? rows : columns) * (0.12 + share * 0.26)), 1);
			const at = side < 2 ? 0 : (isAcross ? rows : columns) - deep;
			const field = rectOf(
				isAcross
					? { column: 0, row: at, wide: columns, tall: deep }
					: { column: at, row: 0, wide: deep, tall: rows },
			);
			// Under a large mark, only a colour that leaves one to draw it in on every ground.
			const under = nuIndustrial.heroes
				.filter(({ subject }) => subject !== "none")
				.map((hero) => roomOfHero(hero, box))
				.filter((room) => doOverlap(room, field))
				.map((room) => groundsOf(room, groundAt));
			const color = dealtOf(rest, dealt, (one) =>
				under.every((grounds) => inkAcross([...grounds, one], colors).worst > 1.8),
			);

			if (color) {
				lay(field, color, () => 1, 0);
			}
		});
		drawGrids(options, grid, sheet, groundAt, colors, 0.25);
		drawHeroes(options, underHeroes, penOn, groundAt);
	}

	if (variant === "poster") {
		layPoster(options, sheet, flow, lay, groundAt);
	}

	if (variant === "tape") {
		layTapes(options, grid, penOn, lay, thrown);
	}

	// How many of a sheet's places are filled: more where they're larger and so fewer.
	const filled = 1 - (1 - nuIndustrial.fullness * 0.7) ** (1 + Math.min(stray * 1.1, 1) * 1.2);
	const isGridded = variant !== "tape" && variant !== "poster";

	for (let row = 0; row < rows && isGridded; row++) {
		for (let column = 0; column < columns; column++) {
			const random = randomAt(column, row);
			const [wide, tall] = variant === "icons" ? [1, 1] : extentOf(random);
			const [isThere, isPlate, dealt, isPrinted] = [random(), random(), random(), random()];
			const place = [
				{ column, row, wide, tall },
				{ column, row, wide, tall: 1 },
				{ column, row, wide: 1, tall: 1 },
			].find((one) => grid.isFree(one) && groundsOf(rectOf(one), groundAt).length === 1);

			if (!place) {
				continue;
			}

			if (variant === "sheet") {
				// Its room is taken whether or not anything's in it, so filling the sheet up only ever adds to it.
				grid.take(place);

				if (isThere >= filled || !underHeroes.isFree(place)) {
					continue;
				}

				const whole = rectOf(place);
				let on = groundAt(whole.x + 1, whole.y + 1);
				let room = inset(whole, unit * 0.8);

				if (isPlate < nuIndustrial.accentShare * 0.6 && rest.length > 0) {
					const others = colors.filter((color) => color !== on);
					on = others[Math.floor(dealt * others.length)] ?? on;
					lay(whole, on, random);
					room = inset(whole, unit);
				}

				drawMark(penOn(random, on, 2), room, marks);
				continue;
			}

			grid.take(place);
			const whole = inset(rectOf(place), gap / 2);
			const color =
				isPlate < nuIndustrial.accentShare && rest.length > 0
					? rest[Math.floor(dealt * rest.length)]
					: ground;

			if (color !== ground || gap > 0 || options.hasLines) {
				lay(whole, color, random);
			}

			const pen = penOn(random, color, 2);
			let room = inset(whole, unit * (variant === "icons" ? 1.4 : 1));

			if (variant === "icons") {
				iconMark(pen, room);
				continue;
			}

			if (isThere >= 0.35 + nuIndustrial.fullness * 0.65) {
				continue;
			}

			if (isPrinted < nuIndustrial.finePrint) {
				printSmall(pen, room);
				room = { ...room, y: room.y + unit * 1.1, height: room.height - unit * 1.1 };
			}

			drawMark(pen, room, marks);
		}
	}

	if (variant === "panels" || variant === "icons") {
		drawGrids(options, grid, sheet, groundAt, colors, 1);
	}

	const backdrop = backdropOf(options, group.id);
	const drawnIn = (groupId: string) => {
		const shapes = sheet.shapes(groupId, middleOf(box));

		if (!options.hasLines || outlines.length === 0) {
			return shapes;
		}

		const { ink } = inksOn(ground, colors);
		const traced = makeSheet();
		traced.fill(1, ink, outlines);
		const lines = traced.shapes(groupId, middleOf(box)).map((shape) => ({
			...shape,
			name: "Plate lines",
			fill: null,
			stroke: patternStrokeOf(options, { kind: "solid", color: options.lineColor ?? ink }),
		}));
		const at = shapes.map(({ name }) => name).lastIndexOf("Plates") + 1;

		return [...shapes.slice(0, at), ...lines, ...shapes.slice(at)];
	};
	// Only these reach past the box: a mark drawn large, and tapes, which run in from outside it.
	const reachesOut =
		variant === "tape" ||
		variant === "poster" ||
		(variant === "sheet" && nuIndustrial.heroes.some(({ subject }) => subject !== "none"));

	if (!reachesOut) {
		return { shapes: [backdrop, ...drawnIn(group.id)], groups: [group] };
	}

	const inside = makeGroup("Inside", { parentId: group.id, isClipped: true });
	const edge = {
		...backdropOf(options, inside.id),
		id: `${inside.id}-edge`,
		name: "Edge",
		fill: null,
	};

	return {
		shapes: [backdrop, edge, ...drawnIn(inside.id)],
		groups: [group, inside],
	};
};

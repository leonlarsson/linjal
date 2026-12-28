import {
	applyMatrix,
	around,
	degToRad,
	IDENTITY,
	invert,
	multiply,
	rotation,
	scaling,
	TAU,
	type TMatrix,
	type TVec,
	translation,
} from "#/lib/math";

import { type IDrawGroup, type IDrawLayer, type IPrint } from "../display/drawList";

import { boxPath, filled, grownBox, type IFinishSheet, laid, sheetCut } from "./finishParts";
import { type TFinish } from "./finishSchema";

/**
 * A picture whose light has come apart: put down once in each of a few colors that together are all
 * of it, each a step further out of place than the last. Where they lie on each other they add up to
 * the picture again, so color shows only along its edges. It's drawn once, however many colors.
 */

type TSplit = Extract<TFinish, { kind: "split" }>;

/** How much of its red, green and blue a copy keeps. */
type TKept = [number, number, number];

/** Which of red, green and blue are the first, the middle and the last, by which is in the middle. */
const ORDERS: Record<TSplit["middleColor"], TKept> = {
	red: [1, 0, 2],
	green: [0, 1, 2],
	blue: [0, 2, 1],
};

/** How far along each copy is, from -1 for the first to 1 for the last. */
const stepsOf = (count: number) =>
	Array.from({ length: count }, (_, i) => (i / (count - 1)) * 2 - 1);

/**
 * What each copy keeps: the first of the three at one end, the last at the other and shares of two
 * between, so many copies run through the colors as a rainbow does. All of each is shared out.
 */
const keptBy = (steps: number[], middleColor: TSplit["middleColor"]): TKept[] => {
	const kept = steps.map((): TKept => [0, 0, 0]);
	ORDERS[middleColor].forEach((channel, i) => {
		const near = steps.map((step) => Math.max(1 - Math.abs(step - (i - 1)), 0));
		const all = near.reduce((sum, one) => sum + one, 0);
		near.forEach((one, k) => {
			// Of two copies neither is in the middle: each has half of that.
			kept[k][channel] = all > 0 ? one / all : 1 / steps.length;
		});
	});

	return kept;
};

/** Whether its colors go round or grow from a place, which then matters. */
export const hasSplitMiddle = ({ zoom, turn, slant }: Pick<TSplit, "zoom" | "turn" | "slant">) =>
	zoom !== 0 || turn !== 0 || slant !== 0;

/** Where each copy lies, in the sheet's space. */
const placesOf = (finish: TSplit, steps: number[], { box, unit }: IFinishSheet): TMatrix[] => {
	const way = degToRad(finish.angle) + finish.shift * TAU;
	const middle: TVec = [
		box.minX + (box.maxX - box.minX) * finish.x,
		box.minY + (box.maxY - box.minY) * finish.y,
	];

	return steps.map((step) => {
		const far = finish.distance * unit * step;
		const larger = 1 + finish.zoom * step;
		const lean: TMatrix = [1, 0, -Math.tan(degToRad(finish.slant * step)), 1, 0, 0];

		return multiply(
			translation(Math.cos(way) * far, Math.sin(way) * far),
			around(
				middle,
				multiply(multiply(rotation(degToRad(finish.turn * step)), lean), scaling(larger, larger)),
			),
		);
	});
};

/** How much larger all of them have to be for none to leave an edge of the picture bare. */
const bleedOf = (places: TMatrix[], { box }: IFinishSheet) => {
	const [halfWidth, halfHeight] = [(box.maxX - box.minX) / 2, (box.maxY - box.minY) / 2];
	const [x, y] = [box.minX + halfWidth, box.minY + halfHeight];
	const corners: TVec[] = [
		[box.minX, box.minY],
		[box.maxX, box.minY],
		[box.maxX, box.maxY],
		[box.minX, box.maxY],
	];

	return places.reduce((most, place) => {
		const back = invert(place);

		return corners.reduce((furthest, corner) => {
			const [cx, cy] = applyMatrix(back, corner);

			return Math.max(furthest, Math.abs(cx - x) / halfWidth, Math.abs(cy - y) / halfHeight);
		}, most);
	}, 1);
};

/** Curves this plain are a tint, which a graphics card gives a picture without its pixels being read. */
const tinted = (kept: TKept) => kept.map((share) => [0, share]) as IPrint["curves"];

export const splitApart = (
	groups: IDrawGroup[],
	finish: TSplit,
	sheet: IFinishSheet,
): IDrawGroup[] => {
	const { strength, distance, copies, middleColor } = finish;

	if (groups.length === 0 || strength === 0 || (distance === 0 && !hasSplitMiddle(finish))) {
		return groups;
	}

	const { box, matrix, ground } = sheet;
	const steps = stepsOf(Math.round(copies));
	const places = placesOf(finish, steps, sheet);
	const bleed = bleedOf(places, sheet);
	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const back = invert(matrix);
	const printed = (place: TMatrix, kept: TKept): IPrint => ({
		matrix: multiply(
			multiply(matrix, multiply(place, around(middle, scaling(bleed, bleed)))),
			back,
		),
		curves: tinted(kept),
	});
	const prints = keptBy(steps, middleColor).map((kept, i) =>
		printed(places[i], kept.map((share) => share * strength) as TKept),
	);

	if (strength < 1) {
		// What hasn't come apart, in the middle, where the picture is drawn sharpest.
		const rest = 1 - strength;
		prints.splice(Math.floor((prints.length + 1) / 2), 0, printed(IDENTITY, [rest, rest, rest]));
	}

	const layer: IDrawLayer = {
		id: `${sheet.id}:${finish.id}`,
		opacity: 1,
		blend: "add",
		clips: sheetCut(sheet),
		prints,
	};
	const depth = sheet.layers.length;

	return [
		// Light adds up from none. A picture with nothing behind it adds up on nothing, and stays see-through.
		...(ground
			? [
					laid(sheet, `${finish.id}-dark`, [filled(boxPath(box), "#000000")]),
					laid(sheet, `${finish.id}-ground`, [filled(boxPath(grownBox(box, 1)), ground)], {
						layers: [layer],
					}),
				]
			: []),
		...groups.map((group) => ({
			...group,
			layers: [
				...(group.layers ?? []).slice(0, depth),
				layer,
				...(group.layers ?? []).slice(depth),
			],
		})),
	];
};

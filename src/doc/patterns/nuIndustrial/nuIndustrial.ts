import { makeGroup } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { clamp, lerp } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { largestAlike } from "../shared/cellSizes";
import { backdropOf } from "../shared/outlinesShape";

import { sheetIn } from "./dealtSheet";
import { FINEST_POSTER } from "./sheet";
import { finestCell } from "./sheetGrid";

/** The smallest size that still changes a sheet, or a Poster, in this box. */
export const finestNuIndustrial = ({ box, variant }: TPattern) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];

	return variant === "poster"
		? Math.min(width, height) * FINEST_POSTER
		: Math.floor(largestAlike(box, finestCell(width, height)));
};

/**
 * How far `colorOffset` has the colors.
 * Each is held a while before the next comes.
 */
const wipeOf = ({ colors, colorOffset }: TPattern) => {
	if (colors.length < 2) {
		return { turned: 0, share: 0 };
	}

	const steps = (((colorOffset % 1) + 1) % 1) * colors.length;
	const turned = Math.floor(steps);
	const share = clamp((steps - turned - 0.2) / 0.6, 0, 1);

	// All the way across, there's nothing left of the one before to draw.
	return share > 0.999
		? { turned: turned + 1, share: 0 }
		: { turned, share: share * share * (3 - 2 * share) };
};

/**
 * The colors turn by a wipe, never by blending.
 * So each place on, the ground too, is the whole sheet drawn in those colors.
 */
export const nuIndustrialIn = (options: TPattern): IPatternMade => {
	const { box, colors } = options;
	const { turned, share } = wipeOf(options);
	const sheetTurned = (by: number) => {
		const first = by % colors.length;

		return sheetIn({ ...options, colors: [...colors.slice(first), ...colors.slice(0, first)] });
	};
	const under = sheetTurned(turned);
	const [group] = under.groups;

	if (share === 0) {
		return under;
	}

	const over = sheetTurned(turned + 1);
	const [top, ...inner] = over.groups;
	const wiped = makeGroup("Next colors", { parentId: group.id, isClipped: true });
	const isTall = box.maxY - box.minY > box.maxX - box.minX;
	const reached = isTall
		? { ...box, maxY: lerp(box.minY, box.maxY, share) }
		: { ...box, maxX: lerp(box.minX, box.maxX, share) };
	const edge = {
		...backdropOf({ ...options, box: reached }, wiped.id),
		id: `${wiped.id}-edge`,
		name: "Edge",
		fill: null,
	};

	return {
		shapes: [
			...under.shapes,
			edge,
			...over.shapes.map((shape) =>
				shape.groupId === top.id ? { ...shape, groupId: wiped.id } : shape,
			),
		],
		groups: [
			...under.groups,
			wiped,
			...inner.map((one) => (one.parentId === top.id ? { ...one, parentId: wiped.id } : one)),
		],
	};
};

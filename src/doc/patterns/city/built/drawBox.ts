import type { TVec } from "#/lib/math";

import { faceOf, type IFace } from "../../shared/horizon";
import type { IVolume } from "../cityBuildings";
import { facePart, PART } from "../citySheet";

import type { TCityPen } from "./cityPen";
import type { IShadedRoof } from "./cityShadows";
import type { TCityWindows } from "./cityWindows";
import { isTurnedHere, roofSidesOf } from "./roofSides";

/** How far in from the edge of a flat roof its rim is, in plots. */
const RIM = 0.055;

/** Draws a roof of teeth, the back one first, each hiding what's behind it. */
const drawSawRoof = (
	{ view, seen, horizon, shareOf }: TCityPen,
	{ i0, j0, i1, j1, z1, pitch, shade, roofShade, wallSet, roofSet }: IVolume,
	level: number,
) => {
	const top = z1 + pitch;
	const share = shareOf(shade);
	const roofShare = shareOf(roofShade);
	const count = Math.max(Math.round((j1 - j0) / 0.5), 1);
	const step = (j1 - j0) / count;

	for (let k = count - 1; k >= 0; k--) {
		const [back, front] = [j0 + k * step, j0 + (k + 1) * step];
		const pane = faceOf([
			view.at(i0, front, z1),
			view.at(i1, front, z1),
			view.at(i1, front, top),
			view.at(i0, front, top),
		]);
		const side = faceOf([view.at(i1, front, z1), view.at(i1, front, top), view.at(i1, back, z1)]);
		const slope = faceOf([
			view.at(i0, front, top),
			view.at(i1, front, top),
			view.at(i1, back, z1),
			view.at(i0, back, z1),
		]);
		seen(level, facePart(roofShare, "light", -0.12, roofSet), pane, true);
		seen(level, facePart(share, "shade", 0, wallSet), side, true);
		seen(level, facePart(roofShare, "up", 0, roofSet), slope, true);

		for (const face of [pane, side, slope]) {
			horizon.cover(face);
		}
	}
};

/** Draws any other roof, and gives its faces. A flat one is kept for the shadows that fall on it. */
const drawRoof = (
	{ view, unit, city, seen, horizon, shareOf }: TCityPen,
	roofs: IShadedRoof[],
	one: IVolume,
	level: number,
) => {
	const { i0, j0, i1, j1, z1 } = one;
	const roofShare = shareOf(one.roofShade);
	const hasDetail = city.detail > 0 && !one.isPlain;
	const isPitched = one.roof === "ridgeI" || one.roof === "ridgeJ" || one.roof === "point";
	const faces: IFace[] = [];

	for (const { facing, corners } of roofSidesOf(one)) {
		const spots = corners.map(([i, j, z]) => view.at(i, j, z));

		if (!isTurnedHere(spots)) {
			continue;
		}

		const face = faceOf(spots);
		const isSeen = seen(
			level,
			one.isGreen ? PART.lawn : facePart(roofShare, facing, 0, one.roofSet),
			face,
			true,
		);
		faces.push(face);

		if (!isSeen || isPitched) {
			continue;
		}

		if (
			hasDetail &&
			!one.isGreen &&
			RIM * view.halfWidth > unit * 1.1 &&
			i1 - i0 > 0.3 &&
			j1 - j0 > 0.3
		) {
			seen(
				level + 0.3,
				facePart(roofShare, "up", -0.1, one.roofSet),
				faceOf([
					view.at(i0 + RIM, j0 + RIM, z1),
					view.at(i1 - RIM, j0 + RIM, z1),
					view.at(i1 - RIM, j1 - RIM, z1),
					view.at(i0 + RIM, j1 - RIM, z1),
				]),
			);
		}

		const xs = spots.map(([x]) => x);
		roofs.push({
			roof: one,
			level: level + 0.4,
			front: horizon.partOf(Math.min(...xs), Math.max(...xs)),
		});
	}

	return faces;
};

/** Draws a house with corners, and gives the faces that hide what's behind them. */
export const drawBox = (
	pen: TCityPen,
	windows: TCityWindows,
	roofs: IShadedRoof[],
	one: IVolume,
	level: number,
) => {
	const { view, city, seen, shareOf } = pen;
	const { i0, j0, i1, j1, z0, z1 } = one;
	const faces: IFace[] = [];
	const share = shareOf(one.shade);
	const wall = (facing: "light" | "shade", face: IFace) => {
		faces.push(face);
		const part = one.isGreen
			? facing === "light"
				? PART.treeLight
				: PART.treeShade
			: facePart(share, facing, 0, one.wallSet);

		return seen(level, part, face, true);
	};
	const top = z1 + one.pitch;
	const gableOf = (from: TVec, to: TVec, low: [TVec, TVec], ridge: TVec): IFace => ({
		upper: [from, ridge, to],
		lower: low,
	});
	// The side the light's on, along `i`, and the one in shade, along `j`.
	const lit = wall(
		"light",
		one.roof === "ridgeJ"
			? gableOf(
					view.at(i0, j1, z1),
					view.at(i1, j1, z1),
					[view.at(i0, j1, z0), view.at(i1, j1, z0)],
					view.at((i0 + i1) / 2, j1, top),
				)
			: {
					upper: [view.at(i0, j1, z1), view.at(i1, j1, z1)],
					lower: [view.at(i0, j1, z0), view.at(i1, j1, z0)],
				},
	);
	const shaded = wall(
		"shade",
		one.roof === "ridgeI"
			? gableOf(
					view.at(i1, j1, z1),
					view.at(i1, j0, z1),
					[view.at(i1, j1, z0), view.at(i1, j0, z0)],
					view.at(i1, (j0 + j1) / 2, top),
				)
			: {
					upper: [view.at(i1, j1, z1), view.at(i1, j0, z1)],
					lower: [view.at(i1, j1, z0), view.at(i1, j0, z0)],
				},
	);
	const hasDetail = city.detail > 0 && !one.isPlain;

	if (hasDetail || one.isPlain) {
		if (lit) {
			windows.windowsOn(one, "light", i1 - i0, (at, z) => view.at(i0 + at, j1, z), level + 0.3);
		}

		if (shaded) {
			windows.windowsOn(one, "shade", j1 - j0, (at, z) => view.at(i1, j1 - at, z), level + 0.3);
		}
	}

	if (one.roof === "saw") {
		drawSawRoof(pen, one, level);
	} else {
		faces.push(...drawRoof(pen, roofs, one, level));
	}

	return faces;
};

import { mixColors, withAlpha } from "#/lib/color";
import { clamp, degToRad, type TVec } from "#/lib/math";

import { type IDrawGroup, type IDrawLayer } from "../display/drawList";
import { polygonPath, type TPath } from "../geometry/path";
import type { TResolvedPaint } from "../look/paint";
import { SPECK_ACROSS } from "../look/specks";

import {
	boxPath,
	easedStops,
	filled,
	type IFinishSheet,
	laid,
	sheetCut,
	strewn,
} from "./finishParts";
import { type TFinish } from "./finishSchema";

/**
 * Light on a picture: lamps that fall on it, and the shade where none of them reach. The shade is
 * one sheet with the lamps cut out of it, softly, laid over the picture as a shadow is; or it's
 * strewn in specks or set in dots, closer the darker it is.
 */

type TLight = Extract<TFinish, { kind: "light" }>;
type TLamp = TLight["lamps"][number];

/** How strong a light is from its middle (0) to the end of its reach (1): soft at both ends. */
const falloff = (share: number) => {
	const t = clamp(1 - share, 0, 1);

	return t * t * (3 - 2 * t);
};

const diagonalOf = ({ box }: IFinishSheet) => Math.hypot(box.maxX - box.minX, box.maxY - box.minY);
const placeOf = ({ box }: IFinishSheet, { x, y }: TLamp): TVec => [
	box.minX + (box.maxX - box.minX) * x,
	box.minY + (box.maxY - box.minY) * y,
];

/** How much of a lamp's light falls at a place, from 0 to 1. */
const lightAt = (sheet: IFinishSheet, lamp: TLamp) => {
	const [cx, cy] = placeOf(sheet, lamp);
	const reach = lamp.reach * diagonalOf(sheet);
	const way = degToRad(lamp.turn);
	const [cos, sin] = [Math.cos(way), Math.sin(way)];

	if (lamp.shape === "pool") {
		return (x: number, y: number) => falloff(Math.hypot(x - cx, y - cy) / reach);
	}

	// A band lies along its turn: only how far off its middle line a place is counts.
	return (x: number, y: number) => falloff(Math.abs((y - cy) * cos - (x - cx) * sin) / (reach / 2));
};

/** A lamp as a paint in one color, as strong as its light is in each place. */
const paintOfLamp = (
	sheet: IFinishSheet,
	lamp: TLamp,
	color: string,
	strength: number,
): TResolvedPaint => {
	const [cx, cy] = placeOf(sheet, lamp);
	const reach = lamp.reach * diagonalOf(sheet);

	if (lamp.shape === "pool") {
		return {
			kind: "radial",
			cx,
			cy,
			r: reach,
			stops: easedStops((share) => withAlpha(color, clamp(falloff(share) * strength, 0, 1))),
		};
	}

	const way = degToRad(lamp.turn + 90);
	const [dx, dy] = [(Math.cos(way) * reach) / 2, (Math.sin(way) * reach) / 2];

	return {
		kind: "linear",
		x1: cx - dx,
		y1: cy - dy,
		x2: cx + dx,
		y2: cy + dy,
		stops: easedStops(
			(share) => withAlpha(color, clamp(falloff(Math.abs(share * 2 - 1)) * strength, 0, 1)),
			20,
		),
	};
};

/** A window's light: its panes, as they fall slantwise. */
const PANES = { columns: 2, rows: 3, bar: 0.09 };
const panesOf = (sheet: IFinishSheet, lamp: TLamp): TPath => {
	const [cx, cy] = placeOf(sheet, lamp);
	const size = lamp.reach * diagonalOf(sheet);
	const way = degToRad(lamp.turn);
	const [width, height] = [size * 0.62, size];
	const at = (u: number, v: number): TVec => {
		// Slanted, and wider the further it has fallen.
		const x = (u - 0.5) * width * (0.86 + v * 0.28) + (v - 0.5) * height * 0.34;
		const y = (v - 0.5) * height + (u - 0.5) * width * 0.22;

		return [cx + x * Math.cos(way) - y * Math.sin(way), cy + x * Math.sin(way) + y * Math.cos(way)];
	};
	const path: TPath = [];

	for (let column = 0; column < PANES.columns; column++) {
		for (let row = 0; row < PANES.rows; row++) {
			const [u0, u1] = [
				(column + PANES.bar / 2) / PANES.columns,
				(column + 1 - PANES.bar / 2) / PANES.columns,
			];
			const [v0, v1] = [(row + PANES.bar / 2) / PANES.rows, (row + 1 - PANES.bar / 2) / PANES.rows];
			path.push(...polygonPath([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]));
		}
	}

	return path;
};

/** How much of the shade is left at a place, 0 to 1, with every lamp's light taken out of it. */
const shadeAt = (sheet: IFinishSheet, { lamps }: TLight) => {
	const lights = lamps.map((lamp) => ({ at: lightAt(sheet, lamp), strength: lamp.strength }));

	return (x: number, y: number) =>
		lights.reduce((left, { at, strength }) => left * (1 - clamp(at(x, y) * strength, 0, 1)), 1);
};

/** How much light falls on a place from every lamp, 0 to 1, falling off sooner than its shade does. */
const litAt = (sheet: IFinishSheet, { lamps }: TLight) => {
	const lights = lamps
		.filter((lamp) => lamp.shape !== "window")
		.map((lamp) => ({ at: lightAt(sheet, lamp), strength: lamp.strength }));

	return (x: number, y: number) =>
		clamp(
			lights.reduce((sum, { at, strength }) => sum + at(x, y) ** 2 * strength, 0),
			0,
			1,
		);
};

/**
 * Dots on a slanted grid, each as large as `coverAt` says its square is covered. Those of the
 * light lie between those of the shade.
 */
const DOT_SIZES = 72;
const dotsOf = (
	sheet: IFinishSheet,
	finish: TLight,
	coverAt: (x: number, y: number) => number,
	isBetween = false,
): TPath => {
	const { box, unit } = sheet;
	const apart = Math.max(finish.textureSize * unit * 4, 2);
	const by = isBetween ? 0.5 : 0;
	const way = degToRad(45);
	const [cos, sin] = [Math.cos(way), Math.sin(way)];
	const [cx, cy] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const half = Math.ceil(Math.hypot(box.maxX - box.minX, box.maxY - box.minY) / 2 / apart) + 1;
	const bySize: number[][] = Array.from({ length: DOT_SIZES + 1 }, () => []);

	for (let row = -half; row <= half; row++) {
		for (let column = -half; column <= half; column++) {
			const [u, v] = [(column + by) * apart, (row + by) * apart];
			const [x, y] = [cx + u * cos - v * sin, cy + u * sin + v * cos];

			if (
				x < box.minX - apart ||
				y < box.minY - apart ||
				x > box.maxX + apart ||
				y > box.maxY + apart
			) {
				continue;
			}

			// The share of its square a dot covers goes by its size squared.
			const size = Math.round(Math.sqrt(coverAt(x, y)) * DOT_SIZES);

			if (size > DOT_SIZES * 0.08) {
				bySize[size].push(x, y);
			}
		}
	}

	return bySize.flatMap((spots, size) =>
		spots.length > 0
			? [["D", "circle", (size / DOT_SIZES) * apart * 1.28, new Float64Array(spots)] as const]
			: [],
	) as unknown as TPath;
};

export const lightOver = (finish: TLight, sheet: IFinishSheet): IDrawGroup[] => {
	const all = boxPath(sheet.box);
	const made: IDrawGroup[] = [];

	if (finish.shade > 0) {
		if (finish.texture === "smooth") {
			const windows = finish.lamps.filter((lamp) => lamp.shape === "window");
			const items = [
				filled(all, mixColors("#ffffff", finish.shadeColor, finish.shade)),
				...finish.lamps
					.filter((lamp) => lamp.shape !== "window")
					.map((lamp) => filled(all, paintOfLamp(sheet, lamp, "#ffffff", lamp.strength))),
			];
			// A window's edges are blurred, so with one it takes more than a group to be one shade.
			const layer: IDrawLayer = {
				id: `${sheet.id}:${finish.id}:shade`,
				opacity: 1,
				blend: "multiply",
				clips: sheetCut(sheet),
			};
			made.push(
				laid(
					sheet,
					`${finish.id}-shade`,
					items,
					windows.length > 0 ? { layers: [layer] } : { blend: "multiply" },
				),
				...windows.map((lamp) =>
					laid(
						sheet,
						`${finish.id}-${lamp.id}`,
						[filled(panesOf(sheet, lamp), withAlpha("#ffffff", clamp(lamp.strength, 0, 1)))],
						{
							layers: [
								layer,
								{
									id: `${sheet.id}:${finish.id}:${lamp.id}`,
									opacity: 1,
									blend: "normal",
									blur: 10 * sheet.unit,
								},
							],
						},
					),
				),
			);
		} else if (finish.texture === "dots") {
			const at = shadeAt(sheet, finish);
			const dots = dotsOf(sheet, finish, (x, y) => at(x, y) * finish.shade);

			if (dots.length > 0) {
				made.push(
					laid(sheet, `${finish.id}-shade`, [{ ...filled(dots, finish.shadeColor), clip: all }], {
						blend: "multiply",
					}),
				);
			}
		} else {
			const at = shadeAt(sheet, finish);
			const items = strewn(sheet, {
				tile: "fine",
				seed: finish.seed,
				color: finish.shadeColor,
				size: Math.max(finish.textureSize * sheet.unit, 0.75) / SPECK_ACROSS,
				step: 9 * sheet.unit,
				depths: 24,
				wanders: 24 * sheet.unit,
				coverAt: (x, y) => at(x, y) * finish.shade,
			});
			// The depths lie over each other: as one group, they're put together before it darkens.
			made.push(laid(sheet, `${finish.id}-shade`, items, { blend: "multiply" }));
		}
	}

	// Shade in dots or specks hides in the dark, so there the light is drawn in them too: pale ones,
	// thickest where it falls, which in turn hide where the picture's light.
	const pale = finish.lamps.find((lamp) => lamp.shape !== "window")?.color;

	if (pale && finish.shade > 0 && finish.texture !== "smooth") {
		const lit = litAt(sheet, finish);
		const items =
			finish.texture === "dots"
				? [dotsOf(sheet, finish, (x, y) => lit(x, y) * finish.shade * 0.4, true)]
						.filter((dots) => dots.length > 0)
						.map((dots) => ({ ...filled(dots, withAlpha(pale, 0.34)), clip: all }))
				: strewn(sheet, {
						tile: "fine",
						seed: finish.seed + 1,
						color: withAlpha(pale, 0.62),
						size: Math.max(finish.textureSize * sheet.unit, 0.75) / SPECK_ACROSS,
						step: 9 * sheet.unit,
						depths: 24,
						wanders: 24 * sheet.unit,
						coverAt: (x, y) => lit(x, y) * finish.shade * 0.15,
					});
		made.push(laid(sheet, `${finish.id}-pale`, items, { blend: "screen" }));
	}

	// What the light itself adds: its color, strongest where it falls straight on. Over what's dark
	// that's nothing, but for the little any surface throws back.
	for (const lamp of finish.lamps) {
		if (lamp.strength <= 0) {
			continue;
		}

		const glint = lamp.strength * 0.28;
		const thrownBack = withAlpha(lamp.color, clamp(lamp.strength * 0.11, 0, 1));

		if (lamp.shape === "window") {
			const panes = panesOf(sheet, lamp);

			for (const [name, blend, color] of [
				["light", "overlay", withAlpha(lamp.color, clamp(glint, 0, 1))],
				["sheen", "screen", thrownBack],
			] as const) {
				const layer: IDrawLayer = {
					id: `${sheet.id}:${finish.id}:${lamp.id}-${name}`,
					opacity: 1,
					blend,
					blur: 10 * sheet.unit,
					clips: sheetCut(sheet),
				};
				made.push(
					laid(sheet, `${finish.id}-${lamp.id}-${name}`, [filled(panes, color)], {
						layers: [layer],
					}),
				);
			}

			continue;
		}

		const nearer = { ...lamp, reach: lamp.reach * 0.8 };
		made.push(
			laid(
				sheet,
				`${finish.id}-${lamp.id}-light`,
				[filled(all, paintOfLamp(sheet, nearer, lamp.color, glint))],
				{ blend: "overlay" },
			),
			laid(
				sheet,
				`${finish.id}-${lamp.id}-sheen`,
				[filled(all, paintOfLamp(sheet, nearer, lamp.color, lamp.strength * 0.05))],
				{ blend: "screen" },
			),
		);
	}

	return made;
};

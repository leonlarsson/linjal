import type { TSetting } from "#/doc/pixels/recipe";
import { mod } from "#/lib/math";

import { hashAt } from "../../field";
import type { TMaterial } from "../../ramps";
import { colorOfText, type TValues } from "../../settings";
import { archOf, type IMade, type Model } from "../../solid/model";
import type { TLook } from "../../solid/shapes";
import type { T3 } from "../../solid/vector";
import type { TLayout } from "../../textures";

/** What built blocks share: how walls and roofs are laid, windows, trims, and the settings they all have. */

export const SNOW: TSetting = { id: "snow", name: "Snow", kind: "switch", starts: false };
export const LIT: TSetting = { id: "lit", name: "Light inside", kind: "switch", starts: true };

/** Puts the snow on a model, if it's set. */
export const letItSnow = (m: Model, { snow }: TValues, much = 0.8) => {
	if (snow) {
		m.snow = { much, of: "metal", shade: 6.4 };
	}
};

/** A color setting's value as what something is made of, lighter or darker by some shades. */
export const madeOf = (color: unknown, shade: number): { of: TMaterial; shade: number } => {
	const { of, tone } = colorOfText(String(color));

	return { of, shade: shade + tone };
};

const laid = (
	layout: TLayout,
	{ vary = 0.6, joint = 1, relief = 0.25 }: { vary?: number; joint?: number; relief?: number } = {},
) => ({ id: "", name: "", of: "stone" as const, layout, vary, joint, relief });

/** Walls of cut stone, and roofs of slates, shakes or tiles, each piece a little another shade. */
export const COURSES = laid({ kind: "rows", heights: [5], widths: [9, 12, 7], shift: [0, 0.5] });
export const FIELDSTONE = laid(
	{ kind: "rows", heights: [4, 6, 5], widths: [7, 10, 6], jitter: 4 },
	{ vary: 1 },
);
export const SLATES = laid(
	{ kind: "rows", heights: [4], widths: [7, 5, 6], shift: [0, 0.5] },
	{ vary: 1.1, joint: 1.1 },
);
export const SMALL_SLATES = laid(
	{ kind: "rows", heights: [4], widths: [6], shift: [0, 0.5] },
	{ vary: 0.7, joint: 0.9 },
);

/** Broken rock in layers, with cracks through it. */
export const ROCK = {
	...laid({ kind: "layers", thickness: [3, 6], wave: 3 }, { vary: 1, joint: 1.3, relief: 0.5 }),
	cracks: 0.5,
};

/** Colored glass in lead, each pane one of a few, lit from inside. */
export const stained =
	(isLit: boolean): TLook =>
	(u, v) => {
		const pane = hashAt(Math.floor((u + 900) / 3), Math.floor((v + 900) / 4), 3);
		const isLead = mod(v, 4) < 0.9;
		const of = pane > 0.88 ? "bloom" : pane > 0.76 ? "brick" : pane > 0.7 ? "cloth" : "light";
		const shade = isLead ? 1 : pane > 0.7 ? 4.6 : pane > 0.35 ? 5 : 3.6;

		return isLit ? { of, shade, glows: true } : { of, shade: shade - 3 };
	};

/** Plain panes with thin bars between, warm when someone's in. */
export const panes =
	(isLit: boolean, wide = 4, tall = 6): TLook =>
	(u, v) => {
		const isBar = mod(u, wide) < 1 || mod(v, tall) < 1;

		if (!isLit) {
			return isBar ? { of: "wood", shade: 3 } : { of: "water", shade: 1.6 };
		}

		return { of: "light", shade: isBar ? 1.6 : 5 - (v % 1) * 0.6, glows: true };
	};

/** Slats laid sloping, as in a belfry. */
export const slats: TLook = (_, v) => ({ shade: mod(v, 3) < 1.2 ? 3.6 : 0.8 });

export interface IOpening {
	/** Its foot's middle on a wall that faces x: how far out, along, up. */
	at: T3;
	size: readonly [width: number, height: number];
	isPointed?: boolean;
}

/** What to cut a wall with where something is let into it. */
export const openingIn = (m: Model, { at, size, isPointed = true }: IOpening, deep = 4) =>
	m.slab({ at, points: archOf(...size, isPointed), thick: deep * 2 });

/** What's let into an opening: glass or a door set back in it, with a frame of stone round it and a sill. */
export const letIn = (
	m: Model,
	{ at: [x, y, z], size: [width, height], isPointed = true }: IOpening,
	{
		filled,
		trim,
		sill = true,
		bar = false,
		deep = 2.4,
	}: { filled: IMade; trim: IMade; sill?: boolean; bar?: boolean; deep?: number },
) => {
	m.slab({ at: [x - deep, y, z], points: archOf(width, height, isPointed), thick: 0.8, ...filled });

	if (bar) {
		m.box({ at: [x - 1.2, y, z], size: [1.6, 1.2, height * 0.8], ...trim });
	}

	m.slab({
		at: [x, y, z],
		points: archOf(width + 4, height + 2.6, isPointed),
		thick: 1.8,
		...trim,
		cuts: m.hole(() =>
			m.slab({ at: [x, y, z - 1], points: archOf(width, height + 1, isPointed), thick: 8 }),
		),
	});

	if (sill) {
		m.box({ at: [x + 0.8, y, z - 1.8], size: [3.4, width + 5, 2], ...trim });
	}
};

/** A small spire on a post, with buds along its edges and a gilded ball on its tip. */
export const pinnacle = (m: Model, at: T3, wide: number, tall: number, trim: IMade, tip: IMade) =>
	m.within(at, 0, () => {
		m.box({ size: [wide, wide, tall * 0.35], ...trim });
		m.box({ at: [0, 0, tall * 0.35], size: [wide + 2, wide + 2, 1.4], ...trim });
		m.box({ at: [0, 0, tall * 0.35 + 1.4], size: [wide, wide, tall * 0.65], top: 0, ...trim });

		for (let i = 1; i < 4; i++) {
			const out = (wide / 2) * (1 - i / 4) + 0.3;

			for (const [a, b] of [
				[1, 1],
				[1, -1],
				[-1, 1],
			] as const) {
				m.ball({
					at: [a * out, b * out, tall * (0.35 + (0.65 * i) / 4) + 1.4],
					size: 0.9,
					...trim,
				});
			}
		}

		m.ball({ at: [0, 0, tall + 1.6], size: 1.2, ...tip });
	});

/** A cross, seen from the front. */
export const crossOn = (m: Model, at: T3, tall: number, made: IMade) =>
	m.within(at, 0, () => {
		m.beam({ from: [0, 0, 0], to: [0, 0, tall], thick: 1.5, ...made });
		m.beam({
			from: [0, -tall * 0.3, tall * 0.68],
			to: [0, tall * 0.3, tall * 0.68],
			thick: 1.5,
			...made,
		});
	});

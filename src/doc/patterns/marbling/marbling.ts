import { makeGroup, rectShape } from "#/doc/makers";
import type { TMarbledPaint } from "#/doc/schema/marbled";
import type { TShape } from "#/doc/schema/shape";
import { lightnessOf, withAlpha } from "#/lib/color";
import type { TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { backdropOf, NO_STROKE } from "../shared/outlinesShape";
import type { IPatternMade } from "../shared/patternMade";
import { throwAt } from "../shared/shares";

import { inkStepsOf } from "./marblingSteps";
import { headingAt } from "./marblingStyles";

/**
 * Marbling, as it's done: ink is dropped on water, each drop pushing the others out of its way.
 * Then combs, a stylus and swirls are drawn through it, and a style is only which steps those are.
 * One shape holds the whole sheet: its fill says what was done, and `doc/look/marbled/` draws it.
 */

const SHADE = "#1a1020";

export const marbling = (options: TPattern): IPatternMade => {
	const { box, colors, marbling: own, seed, angle } = options;
	const group = makeGroup("Marbling");
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = Math.min(width, height);
	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const isDark = lightnessOf(colors[0]) < 0.5;
	const whole = (name: string, rest: Partial<TShape>) =>
		rectShape(box.minX, box.minY, width, height, {
			name,
			groupId: group.id,
			stroke: NO_STROKE,
			...rest,
		} as Partial<TShape>);
	const ink: TMarbledPaint = {
		kind: "marbled",
		place: middle,
		unit,
		sheetSize: [width / unit, height / unit],
		waterColor: colors[0],
		colors,
		steps: inkStepsOf(options),
		look: {
			bleed: own.bleed,
			rimStrength: own.rimStrength,
			rimWidth: own.rimWidth,
			relief: own.relief,
			reliefWidth: own.reliefWidth,
			lightTurn: (own.lightAngle / 180) * Math.PI,
			thinning: own.thinning,
			unevenness: own.unevenness,
			patchSize: own.patchSize,
			mirror: own.mirror,
			sliced: own.sliced,
			sliceCount: own.sliceCount,
			seed,
		},
	};
	const over: TShape[] = [];

	if (own.foldStrength > 0) {
		// The sheet laid down in little jerks: a soft dark fold where it stopped each time.
		const turn = angle + 90;
		const [dx, dy] = headingAt((turn / 180) * Math.PI);
		const long = Math.abs(dx) * width + Math.abs(dy) * height;
		const shareOf = (way: number): TVec => [
			0.5 + (way * dx * long) / 2 / width,
			0.5 + (way * dy * long) / 2 / height,
		];
		const wide = 1 / own.foldCount;
		const stops = Array.from({ length: own.foldCount }, (_, i) => {
			const strong = own.foldStrength * (0.3 + 0.35 * throwAt(i, 9, seed));

			return [
				{ offset: i * wide, color: withAlpha(SHADE, strong) },
				{ offset: i * wide + wide * 0.55, color: withAlpha(SHADE, 0) },
				{ offset: i * wide + wide * 0.98, color: withAlpha(SHADE, strong * 0.12) },
			];
		}).flat();
		over.push(
			whole("Folds", {
				fill: {
					kind: "linear",
					stops,
					gradientAngle: turn,
					gradientLine: [shareOf(-1), shareOf(1)],
				},
			} as Partial<TShape>),
		);
	}

	if (own.grainStrength > 0) {
		over.push(
			whole("Grain", {
				fill: {
					kind: "grain",
					color: isDark ? "#ffffff" : "#2a1d14",
					backgroundColor: null,
					grainSize: Math.max(unit / 700, 1),
					grainStrength: own.grainStrength * 0.4,
					grainSeed: 1,
				},
				blend: isDark ? "add" : "multiply",
			}),
		);
	}

	return {
		shapes: [backdropOf(options, group.id), whole("Ink", { fill: ink }), ...over],
		groups: [group],
	};
};

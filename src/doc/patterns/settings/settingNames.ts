import { finishSettingName } from "#/doc/finishes/finishSettings";

import { patternKindOf } from "../kinds/kinds";
import type { TPattern } from "../patternSchema";
import { CROP_NAMES } from "../shared/crop";

import { ownItemName } from "./itemLists";
import { ownSettingName } from "./ownSettings";

/** What the switch that turns its lines on is called, or null where there's none to turn on. */
/**
 * What a pattern's setting is called, by its path in the settings (`size`, `colors.2`, `lineOpacity`).
 * The name its field shows, by the kind's own names where it has them.
 * The timeline names a pattern's keyframed settings by it, so they read as the fields do.
 */
export const patternSettingName = (
	options: Pick<TPattern, "kind"> & Partial<Pick<TPattern, "heat" | "ridgelines" | "finishes">>,
	path: string,
): string => {
	const kind = patternKindOf(options.kind);
	const [first, second] = path.split(".");

	if (first === "colors") {
		return `Color ${Number(second) + 1}`;
	}

	if (first === "crop") {
		return `Crop ${CROP_NAMES[second as keyof typeof CROP_NAMES]?.toLowerCase()}`;
	}

	const names: Record<string, string> = {
		size: kind.sizeName ?? "Size",
		count: kind.countName ?? "Count",
		stray: kind.strayName ?? "Irregular",
		height: kind.heightName ?? "Height",
		twist: "Twist",
		cellGap: kind.gapName ?? "Gap",
		shadeStrength: "Shading",
		center: "Center",
		angle: "Angle",
		lineWidth: "Line width",
		lineColor: "Line color",
		lineOpacity: "Line opacity",
		lineGapScale: "Line gap",
		lineDashScale: "Dash length",
		heavyLineEvery: "Heavier every",
		margin: "Margin",
		marginPaint: "Margin fill",
		lineDashOffset: "Dash offset",
		colorOffset: "Color offset",
		fieldShift: "Drift",
		fieldShiftReach: "Drift reach",
		flowShift: "Flow",
	};

	return (
		finishSettingName(options, path) ??
		ownItemName(options, path) ??
		ownSettingName(path, options) ??
		names[first] ??
		first.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase())
	);
};

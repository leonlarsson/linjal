import { type IDrawItem, MITER_LIMIT } from "#/doc/display/drawList";
import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { splitAlpha } from "#/lib/color";
import { applyMatrix, type IBounds, scaleOf, type TMatrix } from "#/lib/math";

import { NotCompactError, References } from "./references";
import { numberOf } from "./shortPaths";

/** A color in as few letters as it takes: #abc, or with how see-through it is, #abcd. */
export const shortColor = (color: string) => {
	const { color: plain, alpha } = splitAlpha(color);
	const seen = Math.round(alpha * 255);
	const whole = (
		seen < 255 ? `${plain}${seen.toString(16).padStart(2, "0")}` : plain
	).toLowerCase();
	const pairs = whole.slice(1).match(/../g) ?? [];

	return pairs.every(([a, b]) => a === b) ? `#${pairs.map(([a]) => a).join("")}` : whole;
};

export const isSeeThrough = (paint: TResolvedPaint) =>
	paint.kind === "solid"
		? splitAlpha(paint.color).alpha < 1
		: "stops" in paint && paint.stops.some((stop) => splitAlpha(stop.color).alpha < 1);

/** `around`, the box of what's painted, when that's one thing alone. */
export const paintOf = (
	paint: TResolvedPaint,
	matrix: TMatrix,
	references: References,
	around?: IBounds,
) => {
	if (paint.kind === "solid") {
		return shortColor(paint.color);
	}

	if (paint.kind !== "linear" && paint.kind !== "radial") {
		throw new NotCompactError(paint.kind);
	}

	const stops = [...paint.stops]
		.sort((a, b) => a.offset - b.offset)
		.map(({ offset, color }) => {
			const at = numberOf(offset, 3);

			return `<stop${at === "0" ? "" : ` offset='${at}'`} stop-color='${shortColor(color)}'/>`;
		})
		.join("");

	if (paint.kind === "linear") {
		const [x1, y1] = applyMatrix(matrix, [paint.x1, paint.y1]);
		const [x2, y2] = applyMatrix(matrix, [paint.x2, paint.y2]);
		const places = Object.entries({ x1, y1, x2, y2 })
			.map(([name, value]) => ` ${name}='${numberOf(value)}'`)
			.join("");

		return `url(#${references.add((id) => `<linearGradient id='${id}' gradientUnits='userSpaceOnUse'${places}>${stops}</linearGradient>`)})`;
	}

	const [cx, cy] = applyMatrix(matrix, [paint.cx, paint.cy]);
	const r = paint.r * scaleOf(matrix);
	// One that just fills the box it's in needn't say where it is, so all of its colors share it.
	const fillsBox =
		around &&
		[cx - r - around.minX, cx + r - around.maxX, cy - r - around.minY, cy + r - around.maxY].every(
			(off) => Math.abs(off) < 0.05,
		);

	if (fillsBox) {
		return `url(#${references.add((id) => `<radialGradient id='${id}'>${stops}</radialGradient>`)})`;
	}

	return `url(#${references.add((id) => `<radialGradient id='${id}' gradientUnits='userSpaceOnUse' cx='${numberOf(cx)}' cy='${numberOf(cy)}' r='${numberOf(r)}'>${stops}</radialGradient>`)})`;
};

/** Whether a matrix keeps shapes' shapes, so a line's width can be worked into it. */
export const isEven = ([a, b, c, d]: TMatrix) =>
	Math.abs(a - d) < 1e-6 && Math.abs(b + c) < 1e-6 && Math.abs(a * d - b * c) > 1e-9;

export const strokeLook = (
	stroke: NonNullable<IDrawItem["stroke"]>,
	matrix: TMatrix,
	references: References,
) => {
	const scale = scaleOf(matrix);
	const look = new Map([["stroke", paintOf(stroke.paint, matrix, references)]]);
	const width = numberOf(stroke.width * scale);

	if (width !== "1") {
		look.set("stroke-width", width);
	}

	if (stroke.cap !== "butt") {
		look.set("stroke-linecap", stroke.cap);
	}

	if (stroke.join === "miter") {
		look.set("stroke-miterlimit", String(MITER_LIMIT));
	} else {
		look.set("stroke-linejoin", stroke.join);
	}

	if (stroke.dash) {
		// Finer than the rest: a dash is a hair off again at every one after it.
		look.set("stroke-dasharray", stroke.dash.map((one) => numberOf(one * scale, 4)).join(" "));
		const offset = numberOf(stroke.dashOffset * scale, 3);

		if (offset !== "0") {
			look.set("stroke-dashoffset", offset);
		}
	}

	return look;
};

export const attributesOf = (look: Iterable<[string, string]>) =>
	[...look].map(([name, value]) => ` ${name}='${value}'`).join("");

export const sharedLook = (looks: Map<string, string>[]) => {
	const [first] = looks;

	return new Map(
		[...first].filter(([name, value]) => looks.every((one) => one.get(name) === value)),
	);
};

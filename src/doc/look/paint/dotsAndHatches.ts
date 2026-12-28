import { type TPath } from "#/doc/geometry/path";
import { type TPaint } from "#/doc/schema/paint";
import { centerOf, degToRad, type IBounds, lerp, type TVec } from "#/lib/math";

import { tint } from "./stops";

/** A pattern, as paths to draw clipped to what it fills. */
export interface IPattern {
	backgroundColor: string | null;
	color: string;
	path: TPath;
	/** Set when the path is lines to stroke; otherwise it's shapes to fill. */
	lineWidth: number | null;
}

const MAX_PER_AXIS = 260;

/** The dots or lines of a pattern paint, laid across `box`; null for paints that aren't patterns. */
export const patternOf = (paint: TPaint, box: IBounds, hueShift: number): IPattern | null => {
	if (paint.kind !== "dots" && paint.kind !== "hatch") {
		return null;
	}

	const center = centerOf(box);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const reach = Math.hypot(width, height) / 2;
	const path: TPath = [];
	const common = {
		backgroundColor: paint.backgroundColor ? tint(paint.backgroundColor, hueShift) : null,
		color: tint(paint.color, hueShift),
	};

	if (paint.kind === "dots") {
		const spacing = Math.max(paint.dotSpacing, (reach * 2) / MAX_PER_AXIS);
		const grid = degToRad(paint.gridAngle);
		const cos = Math.cos(grid);
		const sin = Math.sin(grid);
		const fade = degToRad(paint.fadeAngle);
		const fadeX = Math.cos(fade);
		const fadeY = Math.sin(fade);
		const fadeReach = (Math.abs(fadeX) * width + Math.abs(fadeY) * height) / 2 || 1;
		const count = Math.ceil(reach / spacing) + 1;

		for (let i = -count; i <= count; i++) {
			for (let j = -count; j <= count; j++) {
				const x = center[0] + (i * cos - j * sin) * spacing;
				const y = center[1] + (i * sin + j * cos) * spacing;

				if (
					x < box.minX - spacing ||
					x > box.maxX + spacing ||
					y < box.minY - spacing ||
					y > box.maxY + spacing
				) {
					continue;
				}

				const along = ((x - center[0]) * fadeX + (y - center[1]) * fadeY) / fadeReach;
				const share = lerp(
					paint.dotSizeShare,
					paint.dotSizeShareAtEnd,
					Math.min(Math.max((along + 1) / 2, 0), 1),
				);
				const radius = (share * spacing) / 2;

				if (radius > 0.04) {
					path.push(["O", x, y, radius]);
				}
			}
		}

		return { ...common, path, lineWidth: null };
	}

	const spacing = Math.max(paint.lineSpacing, (reach * 2) / (MAX_PER_AXIS * 2));
	const count = Math.ceil(reach / spacing) + 1;
	const families = paint.isCrossed ? [paint.hatchAngle, paint.hatchAngle + 90] : [paint.hatchAngle];

	for (const degrees of families) {
		const angle = degToRad(degrees);
		const along: TVec = [Math.cos(angle), Math.sin(angle)];
		const across: TVec = [-along[1], along[0]];

		for (let i = -count; i <= count; i++) {
			const x = center[0] + across[0] * i * spacing;
			const y = center[1] + across[1] * i * spacing;
			path.push(["M", x - along[0] * reach, y - along[1] * reach]);
			path.push(["L", x + along[0] * reach, y + along[1] * reach]);
		}
	}

	return { ...common, path, lineWidth: paint.lineWidth };
};

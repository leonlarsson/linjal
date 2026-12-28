import { surfaceKeyOf } from "#/doc/geometry/topology/findSurfaces";
import { newShapeOf } from "#/doc/makers";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { mixColors } from "#/lib/color";
import { clamp, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { contourLines, isInsideOutline } from "../shared/contours";
import { regularOutline } from "../shared/markShapes";
import { middleOf, withinBox } from "../shared/outlines";
import { NO_STROKE, numberedIds, outlinesParts, withGapsEmpty } from "../shared/outlinesShape";

import { type IHeat } from "./heatField";

export const groundOf = (
	options: TPattern,
	ground: TPattern["heat"]["grounds"][number],
	heat: IHeat,
	colorAt: (share: number) => string,
	groupId: string,
): TShape[] => {
	const { box, colors } = options;

	if (ground.style === "none" || ground.strength === 0) {
		return [];
	}

	const steps = Math.round(ground.steps);
	const [width, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const colorOf = (step: number) =>
		mixColors(
			colors[0],
			colorAt((step - 0.5) / steps),
			ground.strength * Math.min((step / steps) ** 0.95 * 1.25, 1),
		);
	const shapeOf = (
		step: number,
		parts: { points: TPoint[]; edges: TEdge[] },
		surfaces: Record<string, null> = {},
	) =>
		newShapeOf({
			name: `Ground ${step}`,
			groupId,
			points: parts.points,
			edges: parts.edges,
			surfaces,
			origin: middleOf(box),
			fill: { kind: "solid", color: colorOf(step) },
			stroke: NO_STROKE,
		} as Partial<TShape>);

	if (ground.style === "bands") {
		const step = Math.max(width, tall) / 110;
		const columns = Math.ceil(width / step) + 2;
		const rows = Math.ceil(tall / step) + 2;
		const values = new Float64Array((columns + 1) * (rows + 1));
		const at = (column: number, row: number): TVec => [
			clamp(box.minX + ((column - 1) * width) / (columns - 2), box.minX, box.maxX),
			clamp(box.minY + ((row - 1) * tall) / (rows - 2), box.minY, box.maxY),
		];

		for (let row = 0; row <= rows; row++) {
			for (let column = 0; column <= columns; column++) {
				// Nothing past the box, so every band is a closed area.
				const isPast = row === 0 || column === 0 || row === rows || column === columns;
				values[row * (columns + 1) + column] = isPast ? -1 : heat.at(...at(column, row));
			}
		}

		return Array.from({ length: steps }, (_, i) => i + 1).flatMap((level) => {
			const lines = contourLines({ columns, rows, values, at }, (level - 0.7) / steps);
			const outlines = lines.filter((line) => line.isClosed).map((line) => line.spots);

			if (outlines.length === 0) {
				return [];
			}

			const parts = outlinesParts(outlines, numberedIds("g"));
			// Inside an even number of rings it's cooler again: a hollow, kept empty.
			const hollows = outlines.flatMap((outline, i) => {
				const around = outlines.filter(
					(other, j) => j !== i && isInsideOutline(other, outline[0]),
				).length;

				return around % 2 === 1 ? [[surfaceKeyOf(parts.edgesOfCells[i]), null] as const] : [];
			});

			return [shapeOf(level, parts, Object.fromEntries(hollows))];
		});
	}

	const across = Math.max(ground.cellSize, Math.sqrt((width * tall) / 3000), 4);
	const byStep = Array.from({ length: steps + 1 }, () => [] as TVec[][]);
	const add = (outline: TVec[], x: number, y: number) => {
		const step = Math.min(Math.ceil(heat.at(x, y) * steps - 0.3), steps);

		if (step > 0) {
			byStep[step].push(outline);
		}
	};
	const room = across * (1 - ground.cellGap);

	if (ground.style === "squares") {
		const [columns, rows] = [
			Math.max(Math.round(width / across), 1),
			Math.max(Math.round(tall / across), 1),
		];
		const [w, h] = [width / columns, tall / rows];
		const [gx, gy] = [(w * (1 - room / across)) / 2, (h * (1 - room / across)) / 2];

		for (let row = 0; row < rows; row++) {
			for (let column = 0; column < columns; column++) {
				const [x, y] = [box.minX + column * w, box.minY + row * h];
				add(
					[
						[x + gx, y + gy],
						[x + w - gx, y + gy],
						[x + w - gx, y + h - gy],
						[x + gx, y + h - gy],
					],
					x + w / 2,
					y + h / 2,
				);
			}
		}
	} else {
		const radius = across / Math.sqrt(3);

		for (let row = 0; row * radius * 1.5 - radius < tall; row++) {
			for (let column = 0; column * across - across / 2 < width; column++) {
				const x = box.minX + column * across + (row % 2 === 0 ? 0 : across / 2);
				const y = box.minY + row * radius * 1.5;
				const outline = withinBox(
					regularOutline([x, y], (radius * room) / across, 6, Math.PI / 6),
					box,
				);

				if (outline.length >= 3) {
					add(outline, clamp(x, box.minX, box.maxX), clamp(y, box.minY, box.maxY));
				}
			}
		}
	}

	return byStep.flatMap((outlines, step) => {
		if (outlines.length === 0) {
			return [];
		}

		const parts = outlinesParts(outlines, numberedIds("g"));

		return [withGapsEmpty(shapeOf(step, parts), parts.edgesOfCells)];
	});
};

export const gatherer = (prefix: string) => {
	const idOf = numberedIds(prefix);
	const points: TPoint[] = [];
	const lines: { step: number; edge: TEdge }[] = [];
	const pointAt = ([x, y]: TVec) => {
		const id = idOf();
		points.push({ id, x, y, isDot: false, cornerRadius: null });

		return id;
	};

	return {
		pointAt,
		join: (a: string, b: string, step: number, color: string, width: number) => {
			lines.push({
				step,
				edge: { id: idOf(), a, b, handleA: null, handleB: null, color, width, isHidden: false },
			});
		},
		/** The parts, the coolest first, so the hottest is drawn over the rest. */
		parts: () => ({
			points,
			edges: lines.sort((one, other) => one.step - other.step).map(({ edge }) => edge),
		}),
	};
};

import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { type TPaint } from "#/doc/schema/paint";
import { centerOf, degToRad, type IBounds } from "#/lib/math";

import { colorAtOffset } from "../gradientStops";

import { conicOf } from "./conic";
import { farFrom, lastStopColor, tint, tintStops } from "./stops";

/** A colour, or a gradient laid across `box`. Patterns give their main colour (see `patternOf`). */
export const resolvePaint = (paint: TPaint, box: IBounds, hueShift: number): TResolvedPaint => {
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const [cx, cy] = centerOf(box);

	switch (paint.kind) {
		case "linear": {
			if (paint.gradientLine) {
				const [[x1, y1], [x2, y2]] = paint.gradientLine;

				return {
					kind: "linear",
					x1: box.minX + width * x1,
					y1: box.minY + height * y1,
					x2: box.minX + width * x2,
					y2: box.minY + height * y2,
					stops: tintStops(paint.stops, hueShift),
				};
			}

			const angle = degToRad(paint.gradientAngle);
			const dx = Math.cos(angle);
			const dy = Math.sin(angle);
			const reach = (Math.abs(dx) * width + Math.abs(dy) * height) / 2;

			return {
				kind: "linear",
				x1: cx - dx * reach,
				y1: cy - dy * reach,
				x2: cx + dx * reach,
				y2: cy + dy * reach,
				stops: tintStops(paint.stops, hueShift),
			};
		}
		case "radial":
			return {
				kind: "radial",
				cx: box.minX + width * paint.gradientCenter[0],
				cy: box.minY + height * paint.gradientCenter[1],
				r: Math.max(Math.max(width, height) * paint.gradientRadius, 0.01),
				stops: tintStops(paint.stops, hueShift),
			};
		case "conic": {
			if (paint.gradientTurns !== 0) {
				// A spiral is drawn in pieces (`spiralPieces`), not as one paint: where one colour is wanted, its middle one.
				return { kind: "solid", color: tint(colorAtOffset(paint.stops, 0.5), hueShift) };
			}

			const conic = conicOf(paint, box);

			return {
				kind: "conic",
				cx: conic.cx,
				cy: conic.cy,
				angle: conic.angle,
				far: farFrom(conic.cx, conic.cy, box),
				stops: tintStops(paint.stops, hueShift),
			};
		}
		case "edge":
			// Drawn in pieces (`edgePieces`): where one colour is wanted, the one across its inside.
			return { kind: "solid", color: tint(lastStopColor(paint.stops), hueShift) };
		case "grain":
			return {
				kind: "grain",
				color: tint(paint.color, hueShift),
				backgroundColor: paint.backgroundColor ? tint(paint.backgroundColor, hueShift) : null,
				size: paint.grainSize,
				strength: paint.grainStrength,
				seed: paint.grainSeed,
			};
		case "marbled":
			// As it is while its hue stays, so what's drawn of it once is known again.
			return hueShift === 0
				? paint
				: {
						...paint,
						waterColor: tint(paint.waterColor, hueShift),
						colors: paint.colors.map((color) => tint(color, hueShift)),
					};
		default:
			return { kind: "solid", color: tint(paint.color, hueShift) };
	}
};

import { type TGradientStop } from "#/doc/schema/paint";
import { rotateHue } from "#/lib/color";
import { type IBounds } from "#/lib/math";

export const tint = (color: string, hueShift: number) =>
	hueShift === 0 ? color : rotateHue(color, hueShift);

export const tintStops = (stops: TGradientStop[], hueShift: number) =>
	hueShift === 0 ? stops : stops.map((stop) => ({ ...stop, color: tint(stop.color, hueShift) }));

export const lastStopColor = (stops: TGradientStop[]) =>
	[...stops].sort((a, b) => a.offset - b.offset).at(-1)?.color ?? "#000000";

export const farFrom = (cx: number, cy: number, box: IBounds) =>
	Math.max(
		Math.hypot(box.minX - cx, box.minY - cy),
		Math.hypot(box.maxX - cx, box.minY - cy),
		Math.hypot(box.maxX - cx, box.maxY - cy),
		Math.hypot(box.minX - cx, box.maxY - cy),
		0.01,
	) * 1.02;

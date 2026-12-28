import { gapOfStamp } from "../ownBrush";

import type { IBrushTip, ICanvas } from "./canvas";
import { alongLine, type TSpot } from "./places";
import type { IPixelTool } from "./tool";

/** What a pen makes of a tip where it is: how hard it's pressed changes it along the stroke. */
export type TPenTip = Pick<IBrushTip, "size" | "hardness">;

type TGoTo = (x: number, y: number, pen?: TPenTip) => void;

/** Dabs along a stroke, evenly apart however fast it goes. */
const strokeOf = (tool: IPixelTool, canvas: ICanvas): TGoTo => {
	const { options } = canvas;
	let last: TSpot | null = null;
	let gone = 0;

	return (x, y, pen) => {
		const { size, hardness } = options;
		const to = pen ?? { size, hardness };
		/** The tip partway from how it was to how it is here. */
		const tipAt = (share: number) => {
			options.size = Math.max(1, Math.round(size + (to.size - size) * share));
			options.hardness = hardness + (to.hardness - hardness) * share;
		};

		if (!last) {
			tipAt(1);
			tool.dab?.(canvas, x, y, 0, 1);
			last = [x, y];

			return;
		}

		const [fx, fy] = last;
		const steps = Math.max(Math.abs(x - fx), Math.abs(y - fy));

		if (steps === 0 && to.size > size && !tool.gap) {
			// Pressed harder where it is.
			tipAt(1);
			tool.dab?.(canvas, x, y, 0, 1);

			return;
		}

		for (let i = 1; i <= steps; i++) {
			gone += 1;
			tipAt(i / steps);
			const gap = tool.takes.includes("stamp")
				? gapOfStamp(options.stamp)
				: Math.max(1, options.size * (tool.gap ?? 0));

			if (gone >= gap) {
				gone = 0;
				tool.dab?.(
					canvas,
					Math.round(fx + ((x - fx) * i) / steps),
					Math.round(fy + ((y - fy) * i) / steps),
					x - fx,
					y - fy,
				);
			}
		}

		last = [x, y];
	};
};

/**
 * A stroke one pixel wide: where the way turns by a pixel across and a pixel down, the corner between
 * the two is taken out again, so a line drawn by hand is never two thick.
 */
const cleanStrokeOf = (canvas: ICanvas): TGoTo => {
	const trail: { x: number; y: number; putBack: () => void }[] = [];
	const dot = (x: number, y: number) => {
		const last = trail.at(-1);

		if (last?.x === x && last.y === y) {
			return;
		}

		const before = trail.at(-2);

		if (
			last &&
			before &&
			canvas.options.mirror === "none" &&
			Math.abs(before.x - x) === 1 &&
			Math.abs(before.y - y) === 1 &&
			(last.x === before.x || last.y === before.y) &&
			(last.x === x || last.y === y)
		) {
			trail.pop();
			last.putBack();
		}

		trail.push({ x, y, putBack: canvas.hold(x, y) });
		canvas.ink(x, y);
	};

	return (x, y) => {
		const last = trail.at(-1);

		if (last) {
			alongLine([last.x, last.y], [x, y], dot);
		} else {
			dot(x, y);
		}
	};
};

/** What draws along a stroke: told each place it comes to. */
export const strokeWith = (tool: IPixelTool, canvas: ICanvas) =>
	tool.isCleanLine && canvas.options.size === 1 ? cleanStrokeOf(canvas) : strokeOf(tool, canvas);

/** A whole stroke at once, from one place to another: for a tool's picture, and for tests. */
export const drawOnce = (tool: IPixelTool, canvas: ICanvas, from: TSpot, to: TSpot) => {
	if (tool.dab) {
		const stroke = strokeWith(tool, canvas);
		stroke(...from);
		stroke(...to);
	}

	tool.drag?.(canvas, from, to);
	tool.press?.(canvas, ...from);
};

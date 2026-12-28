import { parseColor, toHex } from "#/lib/color";

import { type IDrawItem } from "../display/drawList";
import type { TResolvedPaint } from "../look/paint";

/**
 * Gradients in as few stops as say the same. A light that runs along a thread comes with a stop
 * at every crossing it has passed, so each of them moves and their number changes all the time.
 * With only the stops that turn, and its line drawn in to the first and last of them, it's a few
 * stops that stay as they are on a line that slides.
 */

/** Gradients of no more stops than this are left as someone made them. */
const FEW_STOPS = 8;

/** How far off a channel may be where a stop is left out, of 255: rounding alone is off by one. */
const COLOR_GIVE = 2;

/**
 * The same between even steps. A light fades smoothly and is drawn in straight steps, finer
 * where it happens to have a stop more: this is how far that's off the same light without it.
 */
const EVEN_GIVE = 6;

interface IStop {
	offset: number;
	color: string;
	/** Its channels, how much shows as one more of them. */
	channels: number[];
}

/** How far a stop's color is from what there'd be at its place without it, between two others. */
const offLine = (one: IStop, stop: IStop, other: IStop) => {
	const span = other.offset - one.offset;
	const share = span > 0 ? (stop.offset - one.offset) / span : 0;

	return Math.max(
		...stop.channels.map((value, i) =>
			Math.abs(one.channels[i] + (other.channels[i] - one.channels[i]) * share - value),
		),
	);
};

const isSameColor = (one: IStop, other: IStop) => one.color === other.color;

/** Only the stops where the colors turn. */
const turningStops = (stops: IStop[]) => {
	// Before its first stop and after its last a gradient goes on as it is there.
	let first = 0;

	while (first < stops.length - 1 && isSameColor(stops[first], stops[first + 1])) {
		first++;
	}

	let last = stops.length - 1;

	while (last > first && isSameColor(stops[last], stops[last - 1])) {
		last--;
	}

	const isKept = new Set([first, last]);
	// The one that's farthest off is where the colors turn, so it's the one to keep.
	const between: [number, number][] = [[first, last]];

	for (let next = between.pop(); next; next = between.pop()) {
		const [from, to] = next;
		let [most, at] = [COLOR_GIVE, -1];

		for (let i = from + 1; i < to; i++) {
			const off = offLine(stops[from], stops[i], stops[to]);

			if (off > most) {
				[most, at] = [off, i];
			}
		}

		if (at > 0) {
			isKept.add(at);
			between.push([from, at], [at, to]);
		}
	}

	return stops.filter((_, i) => isKept.has(i));
};

/** Into how many even steps a run of colors is tried to be taken. */
const EVEN_STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16];

/**
 * The colors at even steps from the first stop to the last, where that says the same as they do:
 * those stay where they are along a light that moves, wherever it has stops of its own.
 */
const evenStops = (stops: IStop[]): IStop[] | null => {
	const [start, end] = [stops[0].offset, stops[stops.length - 1].offset];

	for (const count of EVEN_STEPS) {
		if (count >= stops.length) {
			return null;
		}

		let next = 1;
		const even = Array.from({ length: count + 1 }, (_, i): IStop => {
			const offset = start + ((end - start) * i) / count;

			while (next < stops.length - 1 && stops[next].offset < offset) {
				next++;
			}

			const [one, other] = [stops[next - 1], stops[next]];
			const span = other.offset - one.offset;
			const share = span > 0 ? (offset - one.offset) / span : 1;
			const channels = one.channels.map((value, j) => value + (other.channels[j] - value) * share);
			const [r, g, b, a] = channels;

			return { offset, channels, color: toHex({ r, g, b, a: a / 255 }) };
		});
		let at = 1;
		const isSame = stops.every((stop) => {
			while (at < count && even[at].offset < stop.offset) {
				at++;
			}

			return offLine(even[at - 1], stop, even[at]) <= EVEN_GIVE;
		});

		if (isSame) {
			return even;
		}
	}

	return null;
};

const withFewerStops = (paint: TResolvedPaint): TResolvedPaint => {
	if ((paint.kind !== "linear" && paint.kind !== "radial") || paint.stops.length <= FEW_STOPS) {
		return paint;
	}

	const all = [...paint.stops]
		.sort((a, b) => a.offset - b.offset)
		.map(({ offset, color }): IStop => {
			const { r, g, b, a } = parseColor(color);

			return { offset, color, channels: [r, g, b, a * 255] };
		});
	const turning = turningStops(all);

	if (turning.length === 1) {
		return { kind: "solid", color: turning[0].color };
	}

	const inside = all.slice(all.indexOf(turning[0]), all.indexOf(turning[turning.length - 1]) + 1);
	const stops = evenStops(inside) ?? turning;
	const [start, end] = [
		paint.kind === "linear" ? stops[0].offset : 0,
		stops[stops.length - 1].offset,
	];

	if (end - start < 1e-6) {
		return paint;
	}

	const moved = stops.map(({ offset, color }) => ({
		offset: (offset - start) / (end - start),
		color,
	}));

	if (paint.kind === "radial") {
		return { ...paint, r: paint.r * end, stops: moved };
	}

	const { x1, y1, x2, y2 } = paint;

	return {
		...paint,
		x1: x1 + (x2 - x1) * start,
		y1: y1 + (y2 - y1) * start,
		x2: x1 + (x2 - x1) * end,
		y2: y1 + (y2 - y1) * end,
		stops: moved,
	};
};

/** An item whose gradients have no more stops than they need: the same item when they hadn't. */
export const withPlainGradients = (item: IDrawItem): IDrawItem => {
	const { fill, stroke } = item;
	const [filled, lined] = [
		fill ? withFewerStops(fill.paint) : undefined,
		stroke ? withFewerStops(stroke.paint) : undefined,
	];

	return filled === fill?.paint && lined === stroke?.paint
		? item
		: {
				...item,
				fill: fill && filled && { ...fill, paint: filled },
				stroke: stroke && lined && { ...stroke, paint: lined },
			};
};

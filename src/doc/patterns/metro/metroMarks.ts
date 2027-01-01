import { clamp, lerp, type TVec } from "#/lib/math";

import { arcOf, type TPen } from "../shared/pen";

import type { metroInks } from "./metroColors";
import { tickSideOf } from "./metroNames";
import { headingOn, type IMetroParts, movedBy } from "./metroParts";
import type { IMetroOptions } from "./metroSchema";
import type { IStation, ITrackHere } from "./metroStations";
import type { IStop } from "./metroStops";

/** What's drawn at the stations of a Metro. */

/** The widest a shape's own line may be, in px. */
const MOST_BORDER = 200;

/** The outline round a straight line with round corners, so far off it on each side. */
const pillOf = ([ax, ay]: TVec, [bx, by]: TVec, reach: number, wide = reach): TVec[] => {
	const angle = Math.atan2(by - ay, bx - ax);
	const quarter = Math.PI / 2;
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
	const off = wide - reach;
	const corner = ([x, y]: TVec, side: number, from: number) =>
		arcOf(
			[x - sin * off * side, y + cos * off * side],
			[reach, reach],
			angle + from * quarter,
			angle + (from + 1) * quarter,
			20,
		);

	return [
		...corner([bx, by], -1, -1),
		...corner([bx, by], 1, 0),
		...corner([ax, ay], 1, 1),
		...corner([ax, ay], -1, 2),
	];
};

/** Draws marks with a pen, each as much of it as there is while the map's being drawn. */
export const metroMarks = (
	pen: TPen,
	{ metro, seed }: IMetroOptions,
	{ pitch, width, layout, pitchAt, sizeAt }: IMetroParts,
	inks: ReturnType<typeof metroInks>,
	inkOf: string[],
) => {
	const { grid } = layout;
	const markSize = width * metro.stationSize;
	const border = clamp(width * 0.45, 0.5, MOST_BORDER);
	const isGrowing = metro.drawn < 1;
	const ringAt = (at: TVec, reach: number, color: string, name: string) =>
		pen.area(
			reach > 0 ? [arcOf(at, [reach, reach], undefined, undefined, 120)] : [],
			inks.fill,
			name,
			null,
			{ line: { color, width: border } },
		);
	/** A line that grows from its first end, or from its middle. */
	const strokeOf = ([ax, ay]: TVec, [bx, by]: TVec, share: number, from = 0): TVec[] =>
		share > 0
			? [lerp(from, 0, share), lerp(from, 1, share)].map(
					(t): TVec => [lerp(ax, bx, t), lerp(ay, by, t)],
				)
			: [];
	const spanOf = (place: TVec, { way, slots }: ITrackHere) => {
		const at = grid.placeAt(...place);
		const { right } = headingOn(grid, place, way);
		const spot = (slot: number) => movedBy(at, right, slot * pitch);

		return { right, spot, first: slots[0], last: slots[slots.length - 1] };
	};

	const stop = ({ at, way, slots }: IStop, share: number) => {
		const { right } = headingOn(grid, [0, 0], way);
		const apart = pitchAt(at);
		const spot = (slot: number) => movedBy(at, right, slot * apart);
		const [first, last] = [slots[0], slots[slots.length - 1]];

		if (metro.stationMark === "dot") {
			pen.dots(
				slots.map(({ slot }) => ({ at: spot(slot), share })),
				{ color: inks.fill, most: markSize * 0.62, ...(isGrowing && { steps: 5 }) },
			);
		} else if (metro.stationMark === "ring") {
			for (const { slot } of slots) {
				ringAt(spot(slot), markSize * 0.5 * share, inks.rim, "Station");
			}
		} else if (slots.length > 1 || metro.stationMark === "bar") {
			// One mark over them all says that every line stops.
			const by = (width * 0.2) / apart;
			pen.line(strokeOf(spot(first.slot - by), spot(last.slot + by), share, 0.5), {
				name: "Stations",
				color: inks.fill,
				width: markSize * 0.46,
				isRound: true,
			});
		} else {
			const from = spot(first.slot);
			const far = width * 0.5 + markSize * 0.85;
			const out = tickSideOf(seed, first.line, way);
			pen.line(strokeOf(from, movedBy(from, right, out * far), share), {
				name: "Stations",
				color: inkOf[first.line],
				width: markSize * 0.66,
			});
		}
	};

	const end = ({ place, tracks: [track] }: IStation, share: number) => {
		const { right, spot } = spanOf(place, track);

		for (const { line, slot } of track.slots) {
			if (metro.stationMark === "tick" || metro.stationMark === "bar") {
				const reach = width * 0.5 + markSize * 0.75;
				const [from, to] = [-reach, reach].map((by) => movedBy(spot(slot), right, by));
				pen.line(strokeOf(from, to, share, 0.5), {
					name: "Stations",
					color: inkOf[line],
					width: markSize * 0.66,
				});
			} else {
				ringAt(spot(slot), markSize * 0.8 * share, inkOf[line], "End");
			}
		}
	};

	const interchange = ({ place, tracks }: IStation, share: number) => {
		const size = sizeAt(place);
		const by = metro.interchangeSize * size * share;

		if (metro.interchangeSize * size === 0) {
			return;
		}

		const { right, spot } = spanOf(place, tracks[0]);
		// Where lines come by along the marker, and how far those that run along it lie off it.
		const met: number[] = [];
		let off = 0;

		for (const { way, slots } of tracks) {
			const { on } = headingOn(grid, place, way);
			const across = on[0] * right[1] - on[1] * right[0];

			for (const { slot } of slots) {
				if (Math.abs(across) < 0.1) {
					off = Math.max(off, Math.abs(slot));
				} else {
					met.push(slot / across);
				}
			}
		}

		const [first, last] = [Math.min(...met), Math.max(...met)];
		const reach = width * 1.2 * by;

		if (metro.interchangeMark === "ring") {
			const furthest = Math.max(-first, last, off);
			ringAt(grid.placeAt(...place), furthest * pitch * by + reach, inks.rim, "Interchange");

			return;
		}

		if (metro.interchangeMark === "joined" && last - first > 0.5) {
			const link = [spot(first), spot(last)];
			pen.line(by > 0 ? link : [], {
				name: "Interchange link",
				color: inks.rim,
				width: width * 1.4 * metro.interchangeSize * size,
			});

			for (const end of [first, last]) {
				ringAt(spot(end), width * 0.95 * by, inks.rim, "Interchange");
			}

			pen.line(by > 0 ? link : [], {
				name: "Interchange link",
				color: inks.fill,
				width: width * 0.5 * metro.interchangeSize * size,
			});

			return;
		}

		pen.area(
			by > 0 ? [pillOf(spot(first), spot(last), reach, off * pitch * by + reach)] : [],
			inks.fill,
			"Interchange",
			null,
			{ line: { color: inks.rim, width: border } },
		);
	};

	return { stop, end, interchange, markSize };
};

import { makeGroup } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { lightnessOf, mixColors } from "#/lib/color";
import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { codeOf } from "../nuIndustrial/codes";
import { type TPattern } from "../patternSchema";
import { noiseField } from "../shared/noise";
import { turnedAbout } from "../shared/outlines";
import { backdropOf } from "../shared/outlinesShape";
import { arcOf, type IRect, makePen } from "../shared/pen";
import { markColorsOf, rampOf } from "../shared/shares";

import { boardFor } from "./boardLaid";
import {
	cornersOfRoute,
	type IRoute,
	lengthOfLine,
	partOfLine,
	roundedLine,
} from "./circuitRoutes";

/** What each color of a set is for; a set of few does more with each. */
export const circuitInks = (colors: string[]) => {
	const [ground, trace = "#ffffff", accent = trace, chip, light] = colors;
	const isLight = lightnessOf(ground) > 0.5;
	const body = chip ?? mixColors(ground, "#000000", isLight ? 0.82 : 0.6);
	const onChip =
		[accent, trace, ground, "#ffffff"].find(
			(ink) => Math.abs(lightnessOf(ink) - lightnessOf(body)) > 0.3,
		) ?? accent;

	return {
		ground,
		trace,
		accent,
		chip: body,
		onChip,
		// On a pale board with no color for it, light is a gap that runs along.
		light: light ?? (isLight ? ground : mixColors(accent, "#ffffff", 0.6)),
		shadow: mixColors(ground, "#000000", isLight ? 0.18 : 0.5),
	};
};

export const circuitDrawn = (options: TPattern): IPatternMade => {
	const { box, colors, circuitBoard: own, seed } = options;
	const group = makeGroup("Circuit board");
	const board = boardFor(options);
	const { parts, legs, routes, isTaken, columns, rows, placeAt, pitch, unit, middle, turn } = board;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const inks = circuitInks(colors);
	const time = options.flowShift - Math.floor(options.flowShift);
	const pen = makePen({
		groupId: group.id,
		origin: middle,
		glow: { strength: Math.min(own.glow, 1), radius: Math.max(pitch * 0.9 * own.glow, 0.5) },
	});
	const whole: IRect = { x: box.minX, y: box.minY, width, height };

	const [meltX, meltY] = [31, 32].map((by) => noiseField(seed + by, unit * 0.55, 0.15));
	const reach = Math.hypot(width, height) / 2;
	const isBent = own.melt > 0 || own.bulge !== 0;
	const bentAt = (at: TVec): TVec => {
		let [x, y] = at;

		if (own.melt > 0) {
			const drift = Math.sin(time * TAU) * unit * 0.02;
			const far = own.melt * unit * 0.55;
			[x, y] = [
				x + (meltX(at[0] + drift, at[1]) - 0.5) * far,
				y + (meltY(at[0], at[1] + drift) - 0.5) * far,
			];
		}

		if (own.bulge !== 0) {
			const [dx, dy] = [x - middle[0], y - middle[1]];
			const far = Math.min(Math.hypot(dx, dy) / reach, 1);
			const by = 1 + own.bulge * 0.75 * (1 - far * far);
			[x, y] = [middle[0] + dx * by, middle[1] + dy * by];
		}

		return [x, y];
	};
	const onPage = (at: TVec) => turnedAbout(at, middle, turn);

	const [isSides, isEnds] = [
		own.mirror === "sides" || own.mirror === "four",
		own.mirror === "ends" || own.mirror === "four",
	];
	const panes = (isSides ? [false, true] : [false]).flatMap((flipX) =>
		(isEnds ? [false, true] : [false]).map((flipY) => {
			const [w, h] = [isSides ? width / 2 : width, isEnds ? height / 2 : height];
			const pane: IRect = {
				x: whole.x + (flipX ? w : 0),
				y: whole.y + (flipY ? h : 0),
				width: w,
				height: h,
			};
			const flipped = ([x, y]: TVec): TVec => [
				flipX ? 2 * middle[0] - x : x,
				flipY ? 2 * middle[1] - y : y,
			];

			return { pane, flipped, isFirst: !flipX && !flipY };
		}),
	);
	const inPanes = (draw: (shown: (at: TVec) => TVec, isFirst: boolean) => void) => {
		for (const { pane, flipped, isFirst } of panes) {
			// Straight lines stay straight unless the board is bent, so they need no more points.
			pen.through(pane, isBent ? (at) => flipped(bentAt(at)) : null);
			draw(isBent ? onPage : (at) => flipped(onPage(at)), isFirst);
		}
	};

	const marks = markColorsOf(colors);
	const colorOfTrace = (route: IRoute, spots: TVec[]) => {
		const inkSet = marks.length > 2 ? [marks[0], marks[1], ...marks.slice(3)] : marks;

		switch (own.traceColoring) {
			case "bundles":
				return inkSet[mod(route.owner * 7 + seed, inkSet.length)];
			case "lengths":
				return rampOf(
					inkSet,
					Math.round(clamp(route.places.length / (own.traceLength * 1.6), 0, 1) * 5) / 5,
				);
			case "across": {
				const at = spots[Math.floor(spots.length / 2)] ?? [0, 0];

				return rampOf(inkSet, Math.round(clamp((at[0] - box.minX) / width, 0, 1) * 9) / 9);
			}
			default:
				return inks.trace;
		}
	};

	const traces = routes.map((route, i) => {
		const deal = seededRandom(seed * 41 + i * 7 + 1);
		const [isWide, isAccent, isLit, litFrom, isPart, partAt, partKind] = Array.from(
			{ length: 7 },
			deal,
		);
		const spots = roundedLine(
			cornersOfRoute(route.places).map(([c, r]) => placeAt(c, r)),
			own.cornerRounding * pitch * 1.6,
		);
		const length = lengthOfLine(spots);
		const late = route.isFromChip ? route.share * 0.35 : 0.2 + route.share * 0.4;
		const done = own.drawn >= 1 ? 1 : clamp((own.drawn - late) / (1 - late - 0.1), 0, 1);
		const color = colorOfTrace(route, spots);

		return {
			spots,
			length,
			done,
			shown: done >= 1 ? spots : partOfLine(spots, 0, length * done),
			color: isAccent < own.accentShare ? inks.accent : color,
			width: Math.min(
				pitch *
					own.traceWidth *
					(isWide < own.widthVariation * 0.4 ? 1 + own.widthVariation * 1.4 : 1),
				pitch,
			),
			light: isLit < own.lightShare ? litFrom : null,
			part: isPart < own.partShare && length > pitch * 5 ? { partAt, partKind } : null,
		};
	});

	/** How far lights have gone along a trace: from all before its start to all past its end. */
	const lightEnd = (length: number, from: number) => {
		const long = own.lightLength * pitch;

		return mod(time * own.lightRounds + from, 1) * (length + long);
	};
	const dashes = {
		solid: {},
		hollow: {},
		dashed: { dash: 2.4, gap: 2.4 },
		dotted: { dash: 0.01, gap: 2 },
	}[own.traceStyle];

	inPanes((shown, isFirst) => {
		const line = (spots: TVec[], color: string, width: number, more: object = {}) =>
			pen.line(spots.map(shown), { color, width, isRound: true, ...more });
		pen.lift();

		if (own.relief > 0) {
			const by = own.relief * pitch * 0.45;

			for (const { shown: spots, width: thick } of traces) {
				line(
					spots.map(([x, y]): TVec => [x + by * 0.7, y + by]),
					inks.shadow,
					thick * 1.05,
				);
			}

			pen.lift();
		}

		if (own.viaShare > 0) {
			const vias: { at: TVec; share: number }[] = [];

			for (let i = 0; i < columns * rows; i++) {
				const pick = mod(Math.sin(i * 12.9898 + seed) * 43758.5453, 1);

				if (isTaken[i] === 0 && pick < own.viaShare) {
					vias.push({ at: shown(placeAt(i % columns, Math.floor(i / columns))), share: 1 });
				}
			}

			pen.dots(vias, { color: mixColors(inks.trace, inks.ground, 0.45), most: pitch * 0.24 });
		}

		for (const { from, to } of legs) {
			line([from, to], inks.accent, pitch * Math.max(own.traceWidth, 0.2), { isRound: false });
		}

		for (const { shown: spots, color, width: thick } of traces) {
			line(spots.length > 1 ? spots : [], color, thick, dashes);
		}

		if (own.traceStyle === "hollow") {
			pen.lift();

			for (const { shown: spots, width: thick } of traces) {
				line(spots.length > 1 ? spots : [], inks.ground, thick * 0.5);
			}
		}

		pen.lift();
		const long = own.lightLength * pitch;
		const tail = 4;

		for (let k = 0; k < tail; k++) {
			for (const { spots, length, light, width: thick, color, done } of traces) {
				if (light === null) {
					continue;
				}

				const end = lightEnd(length, light);
				const from = end - long * (1 - k / tail);
				const part = done < 1 ? [] : partOfLine(spots, Math.max(from, 0), Math.min(end, length));
				// Asked for even while it's out of sight, so its shape is there all through a loop.
				line(
					part.length > 1 ? part : [],
					mixColors(color, inks.light, ((k + 1) / tail) ** 0.8),
					thick * 1.02,
					{ glows: k === tail - 1 },
				);
			}
		}

		for (const { spots, length, part, done } of traces) {
			if (!part || done < 1) {
				continue;
			}

			const at = length * lerp(0.3, 0.7, part.partAt);
			const [a, b] = partOfLine(spots, at - 0.01, at + 0.01);

			if (!a || !b) {
				continue;
			}

			const way = Math.atan2(b[1] - a[1], b[0] - a[0]);
			const [cos, sin] = [Math.cos(way), Math.sin(way)];
			const block = (from: number, to: number, half: number): TVec[] =>
				[
					[from, -half],
					[to, -half],
					[to, half],
					[from, half],
				].map(([u, v]) =>
					shown([a[0] + (u * cos - v * sin) * pitch, a[1] + (u * sin + v * cos) * pitch]),
				);

			if (part.partKind < 0.55) {
				pen.area([block(-0.95, 0.95, 0.36)], inks.accent, "Part");
				pen.area([block(-0.55, 0.55, 0.36)], inks.chip, "Part");
			} else {
				pen.area([arcOf(a, [pitch * 0.56, pitch * 0.56]).map(shown)], inks.accent, "Part");
				pen.area([arcOf(a, [pitch * 0.4, pitch * 0.4]).map(shown)], inks.chip, "Part");
			}
		}

		pen.lift();
		const pads: TVec[] = [];

		for (const { spots, done } of traces) {
			pads.push(shown(spots[0]));

			if (done >= 1) {
				pads.push(shown(spots[spots.length - 1]));
			}
		}

		if (own.padSize > 0) {
			const across = pitch * own.padSize;
			const spots = pads.map((at) => ({ at, share: 1 }));
			const shape = own.pads === "squares" ? ("square" as const) : ("circle" as const);
			pen.dots(spots, { color: inks.accent, most: across, shape });
			pen.lift();

			if (own.pads !== "dots") {
				pen.dots(spots, { color: inks.ground, most: across * 0.46 });
			}
		}

		for (const { kind, at, half, share } of parts) {
			if (kind === "bare") {
				continue;
			}

			const [x, y] = at;
			const isRound = kind === "round" || kind === "hole";
			const [hx, hy] = [half[0] - pitch * 0.12, half[1] - pitch * 0.12];
			const outline = (by: number): TVec[] =>
				(isRound
					? arcOf(at, [Math.max(hx - by, 0.1), Math.max(hy - by, 0.1)])
					: ([
							[x - hx + by, y - hy + by],
							[x + hx - by, y - hy + by],
							[x + hx - by, y + hy - by],
							[x - hx + by, y + hy - by],
						] as TVec[])
				).map(shown);

			if (own.relief > 0) {
				const by = own.relief * pitch * 0.9;
				pen.area(
					[outline(0).map(([px, py]): TVec => [px + by * 0.7, py + by])],
					inks.shadow,
					"Shadow",
				);
			}

			if (kind === "hole") {
				pen.area([outline(0)], inks.accent, "Hole");
				pen.area([outline(Math.min(hx * 0.3, pitch * 0.8))], inks.ground, "Hole");
				continue;
			}

			pen.area([outline(0)], inks.chip, "Chip");
			const thin = Math.max(pitch * 0.09, 0.4);
			const least = Math.min(hx, hy);

			if (own.chipDetail > 0 && least > pitch * 0.8) {
				pen.line(outline(Math.min(pitch * 0.55, least * 0.3)), {
					color: inks.onChip,
					width: thin * Math.min(own.chipDetail / 0.3, 1),
					isClosed: true,
				});
			}

			if (own.chipDetail >= 0.35 && least > pitch * 2) {
				const mark: TVec = isRound
					? [x, y - hy + pitch * 1.5]
					: [x - hx + pitch * 1.5, y - hy + pitch * 1.5];
				pen.dots([{ at: shown(mark), share: 1 }], { color: inks.onChip, most: pitch * 0.5 });
			}

			if (own.chipDetail > 0.6 && least > pitch * 2.6) {
				const core = Math.min(least * 0.5, least - pitch * 2);
				const cells = Math.max(Math.round(core / (pitch * 0.55)), 2);
				const spots = Array.from({ length: cells * cells }, (_, i) => {
					const [u, v] = [
						(i % cells) / (cells - 1) - 0.5,
						Math.floor(i / cells) / (cells - 1) - 0.5,
					];
					const beat = Math.sin((time + share + Math.hypot(u, v) * 0.7) * TAU);

					return {
						at: shown([x + u * core * 1.7, y + v * core * 1.7]),
						share: clamp(0.55 + 0.45 * beat, 0.15, 1),
					};
				});
				pen.dots(spots, {
					color: inks.onChip,
					// They grow in, so a chip doesn't change all at once as this is turned up.
					most:
						Math.min((core * 1.7) / (cells - 1) / 1.5, pitch * 0.6) *
						Math.min((own.chipDetail - 0.6) / 0.2, 1),
					steps: 4,
				});
			} else if (
				own.chipDetail >= 0.35 &&
				isFirst &&
				!isBent &&
				turn === 0 &&
				least > pitch * 1.6
			) {
				const words = codeOf(seededRandom(Math.floor(share * 1e6) + 3));
				const type = Math.min(least * 0.42, (hx * 2 - pitch * 2) / (words.length * 0.62));

				if (type > 4) {
					pen.text(words, [x, y], { color: inks.onChip, size: type, align: "center" });
				}
			}
		}
	});

	return { shapes: [backdropOf(options, group.id), ...pen.shapes()], groups: [group] };
};

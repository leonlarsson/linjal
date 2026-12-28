import { makeGroup } from "#/doc/makers";
import {
	CIRCUIT_STYLES,
	CircuitPartSchema,
	type TCircuitBoard,
	type TCircuitPart,
	type TCircuitStyle,
} from "#/doc/patterns/circuitBoard/circuitSchema";
import { lightnessOf, mixColors } from "#/lib/color";
import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { codeOf } from "../nuIndustrial/nuIndustrial";
import {
	backdropOf,
	coverOfTurned,
	type IPatternMade,
	madeFromCorner,
	markColorsOf,
	middleOf,
	noiseField,
	rampOf,
	type TPatternOptions,
	turnedAbout,
} from "../shared/parts";
import { arcOf, type IRect, makePen } from "../shared/pen";

import {
	cornersOfRoute,
	type ILattice,
	type IRoute,
	type IStart,
	LATTICES,
	lengthOfLine,
	partOfLine,
	roundedLine,
	routesOf,
	stepTowards,
	type TLatticeName,
} from "./circuitRoutes";

/** What a style is made of. Settings of the same name go on from there. */
interface ICircuitLook {
	label: string;
	corners?: TLatticeName;
	/** How its chips are laid out: anywhere, one large in the middle, or side by side. */
	chips: "scattered" | "middle" | "rows" | "none";
	isRound?: boolean;
	/** Where its traces are drawn. */
	pull?: "out" | "along" | "round";
	/** Traces that set off side by side from one end of the board. */
	setsOff?: "side" | "middle";
	fullness?: number;
	length?: number;
	straightness?: number;
	togetherness?: number;
	windings?: number;
}

export const CIRCUITS: Record<TCircuitStyle, ICircuitLook> = {
	board: { label: "Board", chips: "scattered" },
	processor: { label: "Processor", chips: "middle", pull: "out", length: 1.6 },
	round: { label: "Round chip", chips: "middle", isRound: true, pull: "out", length: 1.6 },
	modules: { label: "Modules", chips: "rows", length: 0.7 },
	traces: { label: "Traces alone", chips: "none", length: 1.2 },
	bus: {
		label: "Bus",
		chips: "none",
		pull: "along",
		setsOff: "side",
		length: 6,
		straightness: 0.2,
		togetherness: 0.3,
	},
	ribbon: {
		label: "Ribbon",
		chips: "none",
		pull: "out",
		setsOff: "middle",
		length: 5,
		togetherness: 0.4,
	},
	vortex: { label: "Vortex", chips: "middle", isRound: true, pull: "round", length: 3 },
	windings: { label: "Windings", chips: "none", windings: 1, length: 3 },
	streets: { label: "Square corners", chips: "scattered", corners: "square", length: 1.2 },
	honey: { label: "Six ways", chips: "none", corners: "hex", length: 1.3 },
	calm: {
		label: "A few traces",
		chips: "none",
		pull: "along",
		setsOff: "side",
		length: 4,
		fullness: -0.6,
		straightness: 0.3,
		togetherness: 0.4,
	},
};

export const styleOfCircuit = (variant: string) =>
	CIRCUITS[CIRCUIT_STYLES.find((one) => one === variant) ?? "board"];

export const CIRCUIT_NAMES = CIRCUIT_STYLES.map((value) => ({
	value,
	label: CIRCUITS[value].label,
	...(CIRCUITS[value].chips === "none" && {
		leavesOut: { count: "This style has no chips of its own. Add some under Parts." },
	}),
}));

/** The most places a board has: past that its traces are laid out wider. */
const MOST_PLACES = 26_000;

/** A part on the board, in places. */
interface IPlaced {
	kind: TCircuitPart["kind"];
	/** Its middle and half its size, in px of the board as it lies unturned. */
	at: TVec;
	half: TVec;
	/** The first and last place it covers, each way. */
	from: TVec;
	to: TVec;
	share: number;
}

/** The least from one trace to the next, which is also the finest its size gets. */
export const finestCircuit = ({ box, angle }: Pick<TPatternOptions, "box" | "angle">) => {
	const cover = coverOfTurned(box, (angle / 360) * TAU);

	return Math.sqrt(((cover.maxX - cover.minX) * (cover.maxY - cover.minY)) / MOST_PLACES);
};

/** Everything on a board as it lies before it's turned, melted and lit. */
const boardOf = (options: TPatternOptions) => {
	const { box, circuitBoard: own, seed } = options;
	const style = styleOfCircuit(options.variant);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = Math.min(width, height);
	const middle = middleOf(box);
	const turn = (options.angle / 360) * TAU;
	const cover = coverOfTurned(box, turn);
	const [wide, tall] = [cover.maxX - cover.minX, cover.maxY - cover.minY];
	const lattice: ILattice =
		LATTICES[own.corners === "auto" ? (style.corners ?? "eighths") : own.corners];
	const pitch = Math.max(options.size, finestCircuit(options));
	const isHex = lattice.steps.length === 6;
	// Two places past each side, so what runs off the picture does so out of sight.
	const rows = Math.ceil(tall / (pitch * lattice.down[1])) + 4;
	const lean = isHex ? Math.ceil(rows / 2) : 0;
	const columns = Math.ceil(wide / pitch) + 4 + lean;
	const [middleColumn, middleRow] = [(columns - 1) / 2, (rows - 1) / 2];
	const placeAt = (c: number, r: number): TVec => {
		const [u, v] = [c - middleColumn, r - middleRow];

		return [
			middle[0] + (u * lattice.across[0] + v * lattice.down[0]) * pitch,
			middle[1] + (u * lattice.across[1] + v * lattice.down[1]) * pitch,
		];
	};
	/** The place nearest a spot, unrounded. */
	const placeOf = ([x, y]: TVec): TVec => {
		const v = (y - middle[1]) / (pitch * lattice.down[1]);

		return [(x - middle[0]) / pitch - v * lattice.down[0] + middleColumn, v + middleRow];
	};

	const random = seededRandom(seed * 53 + 11);
	const parts: IPlaced[] = [];
	const put = (kind: TCircuitPart["kind"], at: TVec, half: TVec, isKept: boolean) => {
		// Its sides lie halfway between places, so its legs are all as long.
		const [c, r] = placeOf(at);
		const [hc, hr] = [half[0] / pitch, half[1] / (pitch * lattice.down[1])];
		const from: TVec = isHex ? [c - hc, r - hr] : [Math.round(c - hc), Math.round(r - hr)];
		const to: TVec = isHex
			? [c + hc, r + hr]
			: [Math.max(Math.round(c + hc), from[0] + 1), Math.max(Math.round(r + hr), from[1] + 1)];
		const placed: IPlaced = {
			kind,
			at: isHex ? at : placeAt((from[0] + to[0]) / 2, (from[1] + to[1]) / 2),
			half: isHex
				? half
				: [((to[0] - from[0]) / 2 + 0.5) * pitch, ((to[1] - from[1]) / 2 + 0.5) * pitch],
			from,
			to,
			share: random(),
		};
		const isClear = parts.every(
			(other) =>
				Math.abs(other.at[0] - placed.at[0]) > other.half[0] + placed.half[0] + pitch * 4 ||
				Math.abs(other.at[1] - placed.at[1]) > other.half[1] + placed.half[1] + pitch * 4,
		);

		if (isClear || isKept) {
			parts.push(placed);
		}

		return isClear;
	};

	for (const { kind, x, y, size, stretch } of own.parts) {
		// Where it was put is on the picture, and the board may be turned.
		const at = turnedAbout([box.minX + x * width, box.minY + y * height], middle, -turn);
		const half = (size * unit) / 2;
		put(kind, at, [half * (kind === "round" || kind === "hole" ? 1 : stretch), half], true);
	}

	const chips = Math.round(options.count);
	const large = unit * 0.13 * own.chipSize;
	const round = (isRound: boolean): TCircuitPart["kind"] => (isRound ? "round" : "chip");

	if (style.chips === "middle" && chips > 0) {
		const half = large * 1.55;
		put(round(!!style.isRound), middle, [half * (style.isRound ? 1 : 1.12), half], false);
	}

	if (style.chips === "rows" && chips > 0) {
		const across = Math.max(Math.round(Math.sqrt((chips * wide) / tall)), 1);
		const down = Math.max(Math.round(chips / across), 1);

		for (let i = 0; i < across * down; i++) {
			const at: TVec = [
				cover.minX + (((i % across) + 0.5) / across) * wide,
				cover.minY + ((Math.floor(i / across) + 0.5) / down) * tall,
			];
			const half = Math.min(large * 0.8, (wide / across) * 0.27, (tall / down) * 0.27);
			put(round(!!style.isRound), at, [half, half], false);
		}
	}

	if (style.chips === "scattered" || style.chips === "middle") {
		const wanted = style.chips === "middle" ? chips - 1 : chips;

		for (let i = 0; i < wanted; i++) {
			const [size, long, side, kind] = [random(), random(), random(), random()];
			const half = large * (i === 0 ? 1.15 : lerp(0.42, 0.9, size));
			const stretch = lerp(0.75, 1.5, long);
			const shape: TVec =
				kind < 0.18
					? [half * 0.5, half * 0.5]
					: kind < 0.34
						? side < 0.5
							? [half * 1.7, half * 0.28]
							: [half * 0.28, half * 1.7]
						: [half * Math.sqrt(stretch), half / Math.sqrt(stretch)];

			// Tried in a few places; where the board is full it's left out.
			for (let k = 0; k < 14; k++) {
				const at: TVec = [
					lerp(cover.minX + shape[0] * 0.4, cover.maxX - shape[0] * 0.4, random()),
					lerp(cover.minY + shape[1] * 0.4, cover.maxY - shape[1] * 0.4, random()),
				];

				if (put(kind < 0.18 ? "round" : kind < 0.34 ? "strip" : "chip", at, shape, false)) {
					break;
				}
			}
		}
	}

	const isRoundKind = (kind: TCircuitPart["kind"]) => kind === "round" || kind === "hole";
	/** How far outside a part a spot is, in px: below 0 inside it. */
	const farFrom = ({ kind, at, half }: IPlaced, [x, y]: TVec) =>
		isRoundKind(kind)
			? Math.hypot(x - at[0], y - at[1]) - half[0]
			: Math.max(Math.abs(x - at[0]) - half[0], Math.abs(y - at[1]) - half[1]);
	const isFree = (c: number, r: number) => {
		const spot = placeAt(c, r);

		if (isHex && (spot[0] < cover.minX - pitch * 2 || spot[0] > cover.maxX + pitch * 2)) {
			return false;
		}

		return parts.every((part) => farFrom(part, spot) > pitch * 0.45);
	};

	// Every chip's legs, going round it: each a place just outside, heading straight away from it.
	const starts: IStart[] = [];
	const legs: { from: TVec; to: TVec; owner: number }[] = [];
	const pinned = new Set<number>();
	parts.forEach((part, owner) => {
		if (part.kind === "hole" || part.kind === "bare") {
			return;
		}

		const [hx, hy] = part.half;
		const around: { spot: TVec; out: TVec; column: number; row: number; round: number }[] = [];
		const low = placeOf([part.at[0] - hx - pitch * 2, part.at[1] - hy - pitch * 2]);
		const high = placeOf([part.at[0] + hx + pitch * 2, part.at[1] + hy + pitch * 2]);
		const slack = isHex ? rows / 2 : 0;

		for (let r = Math.floor(low[1]); r <= Math.ceil(high[1]); r++) {
			for (let c = Math.floor(low[0] - slack); c <= Math.ceil(high[0] + slack); c++) {
				if (c < 0 || r < 0 || c >= columns || r >= rows || pinned.has(r * columns + c)) {
					continue;
				}

				const spot = placeAt(c, r);
				const far = farFrom(part, spot);
				const [dx, dy] = [spot[0] - part.at[0], spot[1] - part.at[1]];
				const [overX, overY] = [Math.abs(dx) - hx, Math.abs(dy) - hy];

				if (far < pitch * 0.45 || far > pitch * 1.4) {
					continue;
				}

				if (isRoundKind(part.kind)) {
					const from = Math.hypot(dx, dy);
					around.push({
						spot,
						out: [dx / from, dy / from],
						column: c,
						row: r,
						round: Math.atan2(dy, dx),
					});
				} else if (overX < 0 !== overY < 0 && far < pitch * (isHex ? 1.3 : 0.6)) {
					// Not at its corners, and along one side alone on a strip.
					const out: TVec = overX > overY ? [Math.sign(dx), 0] : [0, Math.sign(dy)];

					if (part.kind !== "strip" || hx > hy === (out[0] === 0)) {
						around.push({ spot, out, column: c, row: r, round: Math.atan2(dy, dx) });
					}
				}
			}
		}

		around.sort((a, b) => a.round - b.round || a.row - b.row || a.column - b.column);

		for (const { spot, out, column, row } of around) {
			pinned.add(row * columns + column);
			starts.push({ column, row, heading: stepTowards(lattice, out), owner });
			const far = farFrom(part, spot);
			legs.push({ from: [spot[0] - out[0] * far, spot[1] - out[1] * far], to: spot, owner });
		}
	});

	if (style.setsOff) {
		const fullness = clamp(own.fullness + (style.fullness ?? 0) + 0.4, 0.05, 1);
		const deal = seededRandom(seed * 19 + 1);

		if (style.setsOff === "side") {
			let r = 0;

			while (r < rows) {
				const bundle = 1 + Math.floor(deal() * 9);
				// However few there are, one lies near the middle.
				const isMiddle = r <= middleRow && r + bundle > middleRow;
				const isOn = deal() < fullness || isMiddle;

				for (let k = 0; k < bundle && r < rows; k++, r++) {
					if (isOn) {
						const column = isHex
							? Math.max(Math.ceil(placeOf([cover.minX - pitch, 0])[0] - 0), 0)
							: 0;
						starts.push({ column, row: r, heading: 0, owner: 500 + r - k });
					}
				}

				r += deal() < 0.5 ? 1 : 0;
			}
		} else {
			const wide = Math.round(columns * 0.32 * fullness);

			for (let k = -wide; k <= wide; k++) {
				starts.push({
					column: Math.round(middleColumn + k + (isHex ? -rows / 4 : 0)),
					row: rows - 1,
					heading: stepTowards(lattice, [0, -1]),
					owner: 500 + Math.floor((k + wide) / 5),
				});
			}
		}
	}

	const pullAt =
		style.pull === undefined
			? null
			: (c: number, r: number): TVec => {
					if (style.pull === "along") {
						return [0.55, 0];
					}

					const spot = placeAt(c, r);
					const about: TVec =
						style.setsOff === "middle" ? [middle[0], cover.maxY + unit * 0.35] : middle;
					const [x, y] = [spot[0] - about[0], spot[1] - about[1]];
					const far = Math.hypot(x, y) || 1;

					return style.pull === "out"
						? [(x / far) * 0.8, (y / far) * 0.8]
						: [(-y / far) * 0.95 + (x / far) * 0.25, (x / far) * 0.95 + (y / far) * 0.25];
				};
	const { routes, isTaken } = routesOf({
		lattice,
		columns,
		rows,
		isFree,
		starts,
		fullness: clamp(own.fullness + (style.fullness ?? 0), 0, 1),
		longest: own.traceLength * (style.length ?? 1),
		straightness: clamp(own.straightness + (style.straightness ?? 0), 0, 1),
		togetherness: clamp(own.togetherness + (style.togetherness ?? 0), 0, 1),
		windings: Math.max(own.windings, style.windings ?? 0),
		pullAt,
		seed,
	});

	return { parts, legs, routes, isTaken, columns, rows, placeAt, pitch, unit, middle, turn, cover };
};

type TBoard = ReturnType<typeof boardOf>;

/** The last few boards laid out: what moves is drawn on one, so a loop lays it out once. */
const laidOut: { key: string; board: TBoard }[] = [];
const MOST_KEPT = 4;

const boardFor = (options: TPatternOptions): TBoard => {
	const { box, size, count, angle, seed, variant, circuitBoard: own } = options;
	const key = JSON.stringify([
		...[box, size, count, angle, seed, variant],
		...[own.fullness, own.traceLength, own.straightness, own.togetherness, own.windings],
		...[own.corners, own.chipSize, own.parts],
	]);
	const known = laidOut.find((one) => one.key === key);

	if (known) {
		return known.board;
	}

	const board = boardOf(options);
	laidOut.unshift({ key, board });
	laidOut.length = Math.min(laidOut.length, MOST_KEPT);

	return board;
};

/** What each color of a set is for; a set of few does more with each. */
export const circuitInks = (colors: string[]) => {
	const [ground, trace = "#ffffff", accent = trace, chip, light] = colors;
	const isLight = lightnessOf(ground) > 0.5;
	const body = chip ?? mixColors(ground, "#000000", isLight ? 0.82 : 0.6);
	/** The first of these that shows on the chips. */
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

const circuitDrawn = (options: TPatternOptions): IPatternMade => {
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

	// Turned, melted and swollen, in that order.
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

	// Folded over, each part of the picture is drawn through a window of its own.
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
		// Those drawn first are done first, and the last just as everything is drawn.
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
	// Round ends take a width off each gap.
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

		// Free places as holes in the board, in a copper of its own.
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

		// Light runs along, its tail fading behind it.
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

		// Small parts sit on their traces.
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

		// Pads at both ends of every trace.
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

		// Chips lie over everything that runs under them.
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
				// The dot that says which way round it goes.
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

/** Chips, traces between them and light that runs along. */
export const circuitBoard = (options: TPatternOptions): IPatternMade =>
	madeFromCorner(options, circuitDrawn);

export const CIRCUIT_PART_NAMES: Record<TCircuitPart["kind"], string> = {
	chip: "Chip",
	round: "Round chip",
	strip: "Connector",
	hole: "Hole",
	bare: "Bare board",
};

/** A new part of a kind, in the middle of the picture. */
export const newCircuitPart = (id: string, kind: TCircuitPart["kind"]): TCircuitPart =>
	CircuitPartSchema.parse({
		id,
		kind,
		...(kind === "strip" && { size: 0.08, stretch: 5 }),
		...(kind === "hole" && { size: 0.1 }),
	});

const rounded = (value: number) => Math.round(value * 1000) / 1000;

/** A random look of Circuit board: a style as it is most of the time, often with one odd thing. */
export const circuitLook = <T extends Omit<TPatternOptions, "box">>(
	thrown: T,
	sets: { name: string; colors: string[] }[],
	random: () => number,
): T => {
	const [kind, dealt, isOwn, large, odd, much, turned, chips, wide, how, round, glows] = Array.from(
		{ length: 12 },
		random,
	);
	const variant = CIRCUIT_STYLES[Math.floor(kind * CIRCUIT_STYLES.length)];
	const colors = isOwn < 0.9 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors;
	const bare = { padSize: 0, partShare: 0, lightShare: 0 };
	const oddities: Partial<TCircuitBoard>[] = [
		{ mirror: much < 0.5 ? "sides" : "four" },
		{ mirror: "four" },
		{ bulge: rounded(much < 0.5 ? 0.3 + much : -0.1 - much * 0.5) },
		{ melt: rounded(0.15 + much * 0.5), cornerRounding: 0.6 },
		{ relief: rounded(0.4 + much * 0.5) },
		{ traceStyle: "hollow", traceWidth: 0.6 },
		{ traceColoring: "bundles", cornerRounding: 1, traceWidth: 0.55 },
		{ ...bare, traceColoring: "across", cornerRounding: 1, traceWidth: 0.8 },
		{ ...bare, traceColoring: "lengths", cornerRounding: 1, traceWidth: 0.7 },
		{ viaShare: 1, fullness: 0.25, togetherness: 1 },
		{ corners: "square" },
		{ corners: "hex" },
		{ windings: rounded(0.2 + much * 0.4) },
		{ chipDetail: 1 },
	];

	return {
		...thrown,
		variant,
		size: Math.round(15 + large ** 1.7 * 27),
		count: 1 + Math.floor(chips * (variant === "modules" ? 14 : variant === "board" ? 6 : 4)),
		angle: turned < 0.7 ? 0 : [45, 90, -45, 30, 180][Math.floor(turned * 997) % 5],
		hasLines: false,
		colors,
		circuitBoard: {
			...thrown.circuitBoard,
			traceWidth: rounded(0.2 + wide * 0.2),
			cornerRounding: round < 0.3 ? rounded(round / 0.3) : 0,
			lightShare: rounded(how * 0.5),
			glow: rounded(0.5 + glows * 0.7),
			...(odd < 0.55 ? oddities[Math.floor((odd / 0.55) * oddities.length)] : {}),
		},
	};
};

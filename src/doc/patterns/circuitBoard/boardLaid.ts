import { type TCircuitPart } from "#/doc/patterns/circuitBoard/circuitSchema";
import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { type ILattice, LATTICES, stepTowards } from "../shared/lattice";
import { coverOfTurned, middleOf, turnedAbout } from "../shared/outlines";

import { type IStart, routesOf } from "./circuitRoutes";
import { styleOfCircuit } from "./circuitStyles";

const MOST_PLACES = 26_000;

interface IPlaced {
	kind: TCircuitPart["kind"];
	/** Its middle and half its size, in px of the board as it lies unturned. */
	at: TVec;
	half: TVec;
	from: TVec;
	to: TVec;
	share: number;
}

/** The least from one trace to the next, which is also the finest its size gets. */
export const finestCircuit = ({ box, angle }: Pick<TPattern, "box" | "angle">) => {
	const cover = coverOfTurned(box, (angle / 360) * TAU);

	return Math.sqrt(((cover.maxX - cover.minX) * (cover.maxY - cover.minY)) / MOST_PLACES);
};

/** Everything on a board as it lies before it's turned, melted and lit. */
const boardOf = (options: TPattern) => {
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

export const boardFor = (options: TPattern): TBoard => {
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

import type { READOUT_INSTRUMENTS } from "#/doc/patterns/readouts/readoutSchema";
import { clamp, degToRad, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { contourLines } from "../shared/marks";
import { arcOf, type IRect, type TPen } from "../shared/pen";

/**
 * The instruments of Readouts: each draws itself in a box from a throw of its own and a moment of
 * its loop, and says what it reads there. What they say is counted or measured off the drawing.
 */

export type TInstrument = (typeof READOUT_INSTRUMENTS)[number];

export interface IInks {
	ground: string;
	ink: string;
	mid: string;
	faint: string;
	accent: string;
	/** The accent as a tint of the ground, for areas. */
	tint: string;
}

export interface IFact {
	label: string;
	value: string;
	/** Whether it changes as the instrument moves. */
	isLive?: boolean;
}

export interface ISheet {
	pen: TPen;
	box: IRect;
	/** How far round the loop it is: 0 and 1 are one. */
	time: number;
	seed: number;
	inks: IInks;
	detail: number;
	accentShare: number;
	/** The width of a thin line, and how tall small type is. */
	thin: number;
	type: number;
	/** Whether words may be written in it. */
	hasWords: boolean;
}

interface IInstrument {
	/** What it's called, in capitals. */
	title: string;
	code: string;
	/** Whether it's as tall as wide, and sits in the middle of a wide box. */
	isRound: boolean;
	draw: (sheet: ISheet) => IFact[];
}

const count = (from: number, to: number, detail: number) => Math.round(lerp(from, to, detail));

const fixed = (value: number, digits = 2) =>
	(Math.abs(value) < 0.5 / 10 ** digits ? 0 : value).toFixed(digits);

const padded = (value: number, length = 3) => String(Math.round(value)).padStart(length, "0");

const middleIn = ({ x, y, width, height }: IRect): TVec => [x + width / 2, y + height / 2];

/** How far a round instrument reaches in its box. */
const reachIn = ({ width, height }: IRect) => Math.min(width, height) / 2;

const spanOf = (from: number, to: number, pieces: number, at: (share: number) => TVec) =>
	Array.from({ length: pieces + 1 }, (_, i) => at(lerp(from, to, i / pieces)));

/** A smooth line of chance that comes back after a loop, about -1 to 1. */
const swaying = (random: () => number, waves = 5, most = 4) => {
	const parts = Array.from({ length: waves }, (_, i) => ({
		often: (i + 1) * (0.7 + random() * 0.6),
		size: 1 / (1 + i * 0.8),
		from: random() * TAU,
		laps: (random() < 0.5 ? -1 : 1) * (1 + Math.floor(random() * Math.min(i + 1, most))),
	}));
	const whole = parts.reduce((sum, { size }) => sum + size, 0) * 0.62;

	return (at: number, time: number) =>
		parts.reduce(
			(sum, { often, size, from, laps }) =>
				sum + size * Math.sin(often * at * TAU + from + laps * time * TAU),
			0,
		) / whole;
};

/** Short lines round a circle, every so many of them longer. */
const ticksRound = (
	{ pen, inks, thin }: ISheet,
	[cx, cy]: TVec,
	radius: number,
	amount: number,
	every: number,
	long: number,
	turn = 0,
) => {
	for (let i = 0; i < amount; i++) {
		const angle = (i / amount) * TAU + turn;
		const isLong = i % every === 0;
		const inner = radius - (isLong ? long : long * 0.45);
		pen.line(
			[
				[cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner],
				[cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius],
			],
			{ color: isLong ? inks.ink : inks.mid, width: thin },
		);
	}
};

const turned = ([x, y, z]: number[], across: number, over: number) => {
	const [cosA, sinA, cosO, sinO] = [
		Math.cos(across),
		Math.sin(across),
		Math.cos(over),
		Math.sin(over),
	];
	const [x1, z1] = [x * cosA + z * sinA, z * cosA - x * sinA];

	return [x1, y * cosO - z1 * sinO, z1 * cosO + y * sinO];
};

export const INSTRUMENTS: Record<TInstrument, IInstrument> = {
	field: {
		title: "NEEDLE FIELD",
		code: "NF",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
			const random = seededRandom(seed);
			const step = Math.min(box.width, box.height) / count(8, 26, detail);
			const [columns, rows] = [Math.floor(box.width / step), Math.floor(box.height / step)];
			const poles = Array.from({ length: 2 + Math.floor(random() * 2) }, (_, i) => {
				const [x, y, far, from] = [
					0.18 + random() * 0.64,
					0.18 + random() * 0.64,
					0.04 + random() * 0.08,
					random() * TAU,
				];
				const angle = from + time * TAU * (i % 2 === 0 ? 1 : -1);

				return {
					x: box.x + box.width * (x + Math.cos(angle) * far),
					y: box.y + box.height * (y + Math.sin(angle) * far),
					pull: i % 2 === 0 ? 1 : -1,
				};
			});
			const [left, top] = [
				box.x + (box.width - columns * step) / 2,
				box.y + (box.height - rows * step) / 2,
			];
			const near = Math.min(box.width, box.height) * 0.6 * accentShare;
			let strongest = 0;

			for (let row = 0; row < rows; row++) {
				for (let column = 0; column < columns; column++) {
					const [x, y] = [left + (column + 0.5) * step, top + (row + 0.5) * step];
					let [fx, fy] = [0, 0];
					let isNear = false;

					for (const [i, pole] of poles.entries()) {
						const [dx, dy] = [x - pole.x, y - pole.y];
						const far = Math.hypot(dx, dy) + step * 0.4;
						fx += (pole.pull * dx) / far ** 2;
						fy += (pole.pull * dy) / far ** 2;
						isNear ||= i === 0 && far < near;
					}

					const strength = Math.hypot(fx, fy);
					strongest = Math.max(strongest, strength);
					const long = step * lerp(0.2, 0.42, clamp(strength * step * 3, 0, 1));
					const [ux, uy] = [(fx / strength) * long, (fy / strength) * long];
					pen.line(
						[
							[x - ux, y - uy],
							[x + ux, y + uy],
						],
						{ color: isNear ? inks.accent : inks.ink, width: thin * 1.2, isRound: true },
					);
				}
			}

			for (const { x, y, pull } of poles) {
				pen.line(arcOf([x, y], [step * 0.3, step * 0.3]), {
					color: pull > 0 ? inks.accent : inks.ink,
					width: thin * 1.4,
					isClosed: true,
				});
			}

			return [
				{ label: "NEEDLES", value: String(columns * rows) },
				{ label: "POLES", value: String(poles.length) },
				{ label: "PEAK", value: fixed(strongest * step), isLive: true },
			];
		},
	},
	trace: {
		title: "WAVE TRACE",
		code: "WT",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, thin, type, hasWords }) => {
			const random = seededRandom(seed);
			const channels = count(2, 8, detail);
			const waves = Array.from({ length: channels }, () => swaying(random, 4, 3));
			const middle = box.y + box.height / 2;

			for (let i = 0; i <= 8; i++) {
				const x = box.x + (box.width * i) / 8;
				pen.line(
					[
						[x, box.y],
						[x, box.y + box.height],
					],
					{ color: inks.faint, width: thin, dash: 3 },
				);
			}

			pen.line(
				[
					[box.x, middle],
					[box.x + box.width, middle],
				],
				{ color: inks.mid, width: thin },
			);
			const window = (share: number) => Math.sin(share * Math.PI) ** 0.7;
			const pieces = 170;

			for (const wave of waves) {
				pen.line(
					spanOf(0, 1, pieces, (share) => [
						box.x + box.width * share,
						middle - wave(share * 1.6, time) * window(share) * box.height * 0.17,
					]),
					{ color: inks.mid, width: thin },
				);
			}

			const sum = (share: number) =>
				(waves.reduce((all, wave) => all + wave(share * 1.6, time), 0) / Math.sqrt(channels)) *
				window(share) *
				0.42;
			let peak = 0;
			const main = spanOf(0, 1, pieces, (share) => {
				if (sum(share) > sum(peak)) {
					peak = share;
				}

				return [
					box.x + box.width * share,
					middle - clamp(sum(share), -0.92, 0.92) * box.height * 0.5,
				];
			});
			pen.line(main, { color: inks.accent, width: thin * 2, glows: true });
			const at: TVec = [
				box.x + box.width * peak,
				middle - clamp(sum(peak), -0.92, 0.92) * box.height * 0.5,
			];
			pen.line([at, [at[0], box.y + box.height]], { color: inks.accent, width: thin, dash: 4 });
			pen.area([arcOf(at, [thin * 4, thin * 4])], inks.accent, "Peak");
			pen.area([arcOf(at, [thin * 2, thin * 2])], inks.ground, "Peak's middle");

			if (hasWords) {
				const isLate = peak > 0.75;
				pen.text(
					`PEAK ${fixed(sum(peak))}`,
					[at[0] + type * (isLate ? -1 : 1), at[1] - type * 0.3],
					{
						color: inks.accent,
						size: type,
						align: isLate ? "right" : "left",
						isLive: true,
					},
				);
			}

			return [
				{ label: "CHANNELS", value: String(channels) },
				{ label: "PEAK AT", value: fixed(peak), isLive: true },
				{ label: "PEAK", value: fixed(sum(peak)), isLive: true },
			];
		},
	},
	sweep: {
		title: "SWEEP",
		code: "SW",
		isRound: true,
		draw: (sheet) => {
			const { pen, box, time, seed, inks, detail, accentShare, thin, type, hasWords } = sheet;
			const random = seededRandom(seed);
			const at = middleIn(box);
			const radius = reachIn(box) - (hasWords ? type * 1.5 : 0);
			const from = random() * TAU;
			const angle = from + time * TAU;
			const wide = lerp(0.12, 2.6, accentShare);
			pen.area(
				[[at, ...arcOf(at, [radius, radius], angle - wide, angle, 40)]],
				inks.tint,
				"Sector",
			);
			const rings = count(2, 7, detail);

			for (let i = 1; i <= rings; i++) {
				const far = (radius * i) / rings;
				pen.line(arcOf(at, [far, far]), {
					color: i === rings ? inks.ink : inks.mid,
					width: thin,
					isClosed: true,
				});
			}

			ticksRound(sheet, at, radius, 72, 18, radius * 0.07);

			for (const [dx, dy] of [
				[1, 0],
				[0, 1],
			]) {
				pen.line(
					[
						[at[0] - dx * radius, at[1] - dy * radius],
						[at[0] + dx * radius, at[1] + dy * radius],
					],
					{ color: inks.faint, width: thin },
				);
			}

			const echoes = Array.from({ length: count(5, 22, detail) }, () => ({
				angle: random() * TAU,
				far: Math.sqrt(0.03 + random() * 0.85),
				size: random(),
			}));
			// Lit and not, large and small: each is there from the start, whether or not one is.
			const echoLook = (isSeen: boolean, isLarge: boolean) => ({
				color: isSeen ? inks.accent : inks.ink,
				most: radius * (isLarge ? 0.07 : 0.035),
				steps: 5,
			});

			for (const [isSeen, isLarge] of [
				[false, false],
				[false, true],
				[true, false],
				[true, true],
			]) {
				pen.dots([], echoLook(isSeen, isLarge));
			}

			let seen = 0;

			for (const echo of echoes) {
				const since = mod(angle - echo.angle, TAU) / TAU;
				seen += since < wide / TAU ? 1 : 0;
				const spot: TVec = [
					at[0] + Math.cos(echo.angle) * echo.far * radius,
					at[1] + Math.sin(echo.angle) * echo.far * radius,
				];
				pen.dots(
					[{ at: spot, share: lerp(1, 0.25, clamp(since * 1.6, 0, 1)) }],
					echoLook(since < wide / TAU, echo.size > 0.6),
				);
			}

			pen.line([at, [at[0] + Math.cos(angle) * radius, at[1] + Math.sin(angle) * radius]], {
				color: inks.accent,
				width: thin * 2,
				glows: true,
			});

			if (hasWords) {
				for (const [words, x, y] of [
					["000", 0, -1],
					["090", 1, 0],
					["180", 0, 1],
					["270", -1, 0],
				] as const) {
					pen.text(words, [at[0] + x * (radius + type * 0.5), at[1] + y * (radius + type * 0.95)], {
						color: inks.mid,
						size: type * 0.85,
						align: x === 0 ? "center" : x > 0 ? "left" : "right",
					});
				}
			}

			return [
				{ label: "ECHOES", value: String(echoes.length) },
				{ label: "IN SECTOR", value: padded(seen, 2), isLive: true },
				{
					label: "BEARING",
					value: `${padded(Math.floor(mod((angle / TAU) * 360 + 90, 360)))}°`,
					isLive: true,
				},
			];
		},
	},
	merge: {
		title: "MERGE LINES",
		code: "ML",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
			const random = seededRandom(seed);
			const shorter = Math.min(box.width, box.height);
			const amount = 4 + Math.floor(random() * 4 * Math.min(box.width / box.height, 2));
			const drops = Array.from({ length: amount }, () => {
				const [x, y, size, far, from, laps] = [
					0.14 + random() * 0.72,
					0.16 + random() * 0.68,
					0.09 + random() * 0.12,
					0.05 + random() * 0.1,
					random() * TAU,
					random() < 0.5 ? 1 : -1,
				];

				return {
					x: box.x + box.width * x + Math.cos(from + laps * time * TAU) * far * shorter,
					y: box.y + box.height * y + Math.sin(from + laps * time * TAU) * far * shorter,
					size: size * shorter,
				};
			});
			const step = shorter / 64;
			const [columns, rows] = [Math.ceil(box.width / step), Math.ceil(box.height / step)];
			const values = new Float64Array((columns + 1) * (rows + 1));

			for (let row = 0; row <= rows; row++) {
				for (let column = 0; column <= columns; column++) {
					const [x, y] = [box.x + column * step, box.y + row * step];
					values[row * (columns + 1) + column] = drops.reduce(
						(sum, drop) => sum + drop.size ** 2 / ((x - drop.x) ** 2 + (y - drop.y) ** 2 + 1),
						0,
					);
				}
			}

			const grid = {
				columns,
				rows,
				values,
				at: (column: number, row: number): TVec => [box.x + column * step, box.y + row * step],
			};
			const levels = count(3, 14, detail);
			let bodies = 0;

			for (let i = 0; i < levels; i++) {
				const level = lerp(0.62, 5, (i / Math.max(levels - 1, 1)) ** 1.7);
				const isMain = i === 0;
				const isAccent = !isMain && i / levels > 1 - accentShare;

				for (const { spots, isClosed } of contourLines(grid, level)) {
					bodies += isMain ? 1 : 0;
					pen.line(spots, {
						color: isMain ? inks.ink : isAccent ? inks.accent : inks.mid,
						width: thin * (isMain ? 2.2 : 1),
						isClosed,
					});
				}

				// Its shape is there also while nothing's that high.
				pen.line([], { color: isAccent ? inks.accent : inks.mid, width: thin });
			}

			for (const { x, y } of drops) {
				pen.dots([{ at: [x, y], share: 1 }], { color: inks.accent, most: thin * 5 });
			}

			return [
				{ label: "SOURCES", value: String(amount) },
				{ label: "LEVELS", value: String(levels) },
				{ label: "BODIES", value: padded(bodies, 2), isLive: true },
			];
		},
	},
	lattice: {
		title: "DOT LATTICE",
		code: "DL",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, accentShare }) => {
			const random = seededRandom(seed);
			const step = Math.min(box.width, box.height) / count(9, 34, detail);
			const [columns, rows] = [Math.floor(box.width / step), Math.floor(box.height / step)];
			const [left, top] = [
				box.x + (box.width - columns * step) / 2,
				box.y + (box.height - rows * step) / 2,
			];
			const lamps = Array.from({ length: 3 }, (_, i) => ({
				x: random() * 1.2 - 0.6,
				y: random() - 0.5,
				often: 2 + random() * 5,
				laps: i === 1 ? -1 : 1,
			}));
			let [least, most] = [1, 0];

			for (let row = 0; row < rows; row++) {
				for (let column = 0; column < columns; column++) {
					const [u, v] = [(column + 0.5 - columns / 2) / rows, (row + 0.5) / rows - 0.5];
					const wave =
						lamps.reduce(
							(sum, { x, y, often, laps }) =>
								sum + Math.cos(Math.hypot(u - x, v - y) * often * TAU - laps * time * TAU),
							0,
						) / lamps.length;
					const share = clamp(0.5 + wave * 0.62, 0.04, 1) ** 1.5;
					least = Math.min(least, share);
					most = Math.max(most, share);
					pen.dots(
						[
							{
								at: [left + (column + 0.5) * step, top + (row + 0.5) * step],
								share: Math.max(share, 0.12),
							},
						],
						{
							color: share > 1 - accentShare * 0.8 ? inks.accent : inks.ink,
							most: step * 0.86,
							steps: 9,
						},
					);
				}
			}

			return [
				{ label: "DOTS", value: `${columns}×${rows}` },
				{ label: "LEAST", value: fixed(least), isLive: true },
				{ label: "MOST", value: fixed(most), isLive: true },
			];
		},
	},
	punch: {
		title: "PUNCHED TAPE",
		code: "PT",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
			const random = seededRandom(seed);
			const rows = count(5, 14, detail);
			const tall = box.height / rows;
			const wide = tall * 0.46;
			const columns = Math.floor(box.width / wide);
			const tapes = Array.from({ length: rows }, (_, row) => {
				const [often, laps] = [0.28 + random() * 0.4, 1 + Math.floor(random() * 3)];

				return {
					holes: Array.from({ length: columns }, () => random() < often),
					by: Math.floor(time * columns * (row % 2 === 0 ? laps : -laps) + 1e-6),
				};
			});
			const [readFrom, readWide] = [
				Math.floor(columns * (0.2 + random() * 0.4)),
				Math.max(Math.round(columns * accentShare * 0.6), accentShare > 0 ? 1 : 0),
			];
			let punched = 0;
			let sum = 0;
			tapes.forEach(({ holes, by }, row) => {
				const y = box.y + (row + 0.5) * tall;

				for (let column = 0; column < columns; column++) {
					const x = box.x + (column + 0.5) * wide + (box.width - columns * wide) / 2;
					const isHole = holes[mod(column + by, columns)];
					const isRead = column >= readFrom && column < readFrom + readWide;
					punched += isHole ? 1 : 0;
					sum = isRead ? (sum * 2 + (isHole ? 1 : 0)) % 65521 : sum;
					const high = tall * (isHole ? 0.34 : 0.05);
					pen.line(
						[
							[x, y - high],
							[x, y + high],
						],
						{
							color: isRead ? inks.accent : isHole ? inks.ink : inks.mid,
							width: isHole ? wide * 0.55 : thin * 1.2,
						},
					);
				}
			});
			const edge = box.x + (box.width - columns * wide) / 2;

			if (readWide > 0) {
				for (const column of [readFrom, readFrom + readWide]) {
					pen.line(
						[
							[edge + column * wide, box.y],
							[edge + column * wide, box.y + box.height],
						],
						{ color: inks.accent, width: thin },
					);
				}
			}

			return [
				{ label: "PLACES", value: String(rows * columns) },
				{ label: "PUNCHED", value: String(punched) },
				{ label: "SUM", value: padded(sum, 5), isLive: true },
			];
		},
	},
	strata: {
		title: "STRATA",
		code: "ST",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
			const random = seededRandom(seed);
			const layers = count(6, 26, detail);
			const land = swaying(random, 4, 1);
			const fine = swaying(random, 5, 2);
			const fault = 0.3 + random() * 0.4;
			const lean = 0.12 + random() * 0.16;
			const drop = (0.08 + random() * 0.1) * (1 + 0.5 * Math.sin(time * TAU));
			const seam = Math.floor(layers * (0.35 + random() * 0.35));
			const heightAt = (across: number, layer: number, isPast: boolean) => {
				const depth = layer / layers;

				return (
					box.y +
					box.height *
						(0.2 +
							depth * 0.8 +
							(land(across * 0.9 + depth * 0.25, time) * 0.11 +
								fine(across * 1.8 + depth, time) * 0.02) *
								(1 - depth * 0.7) +
							(isPast ? drop * (1 - depth * 0.3) : 0))
				);
			};
			// The fault leans, so a layer is cut where it comes to the line itself, on either side.
			const cutOf = (layer: number, isPast: boolean) => {
				let [low, high] = [fault - lean, fault + lean];

				for (let i = 0; i < 16; i++) {
					const across = (low + high) / 2;
					const down = (heightAt(across, layer, isPast) - box.y) / box.height;
					const isBeyond = across > fault + ((down - 0.1) / 0.9 - 0.5) * lean;
					[low, high] = isBeyond ? [low, across] : [across, high];
				}

				return low;
			};
			const sideOf = (layer: number, isPast: boolean) => {
				const cut = cutOf(layer, isPast);

				return spanOf(isPast ? cut : 0, isPast ? 1 : cut, 80, (across) => [
					box.x + box.width * across,
					heightAt(across, layer, isPast),
				]);
			};

			if (accentShare > 0) {
				const thick = Math.max(Math.round(layers * accentShare * 0.45), 1);
				pen.area(
					[false, true].map((isPast) => [
						...sideOf(seam, isPast),
						...sideOf(Math.min(seam + thick, layers), isPast).reverse(),
					]),
					inks.accent,
					"Seam",
				);
			}

			for (let layer = 0; layer <= layers; layer++) {
				for (const isPast of [false, true]) {
					pen.line(sideOf(layer, isPast), {
						color: layer % 4 === 0 ? inks.ink : inks.mid,
						width: thin * (layer === 0 ? 2.4 : 1),
					});
				}
			}

			pen.line(
				[
					[box.x + box.width * (fault - 0.5 * lean), box.y + box.height * 0.1],
					[box.x + box.width * (fault + 0.5 * lean), box.y + box.height],
				],
				{ color: inks.ink, width: thin, dash: 5 },
			);

			return [
				{ label: "LAYERS", value: String(layers) },
				{ label: "SEAM", value: `${padded((seam / layers) * 100, 2)}%` },
				{ label: "THROW", value: fixed(drop * 100, 1), isLive: true },
			];
		},
	},
	aperture: {
		title: "APERTURE",
		code: "AP",
		isRound: true,
		draw: (sheet) => {
			const { pen, box, time, seed, inks, detail, thin } = sheet;
			const random = seededRandom(seed);
			const at = middleIn(box);
			const radius = reachIn(box);
			const blades = count(5, 24, detail);
			const base = 0.3 + random() * 0.2;
			const open = base + 0.2 * Math.sin(time * TAU);
			const turn = random() * TAU + 0.3 * Math.sin(time * TAU);
			const inner = radius * 0.84;
			ticksRound(sheet, at, radius, 120, 10, radius * 0.06);
			pen.line(arcOf(at, [inner, inner]), { color: inks.ink, width: thin * 1.6, isClosed: true });
			const hole: TVec[] = [];
			const corner = (i: number): TVec => {
				const angle = (i / blades) * TAU + turn;

				return [at[0] + Math.cos(angle) * inner * open, at[1] + Math.sin(angle) * inner * open];
			};

			for (let i = 0; i < blades; i++) {
				hole.push(corner(i));
			}

			pen.area([hole], inks.accent, "Opening");

			for (let i = 0; i < blades; i++) {
				const [a, b] = [corner(i), corner(i + 1)];
				// On from the opening's side to where it meets the ring.
				const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
				const long = Math.hypot(dx, dy);
				const [ux, uy] = [dx / long, dy / long];
				const [ox, oy] = [a[0] - at[0], a[1] - at[1]];
				const along = -(ox * ux + oy * uy);
				const off = ox * ox + oy * oy - along * along;
				const far = along + Math.sqrt(Math.max(inner * inner - off, 0));
				pen.line([a, [a[0] + ux * far, a[1] + uy * far]], { color: inks.ink, width: thin * 1.2 });
			}

			return [
				{ label: "BLADES", value: String(blades) },
				{ label: "OPEN", value: `${padded(open * open * 100, 2)}%`, isLive: true },
				{ label: "F/", value: fixed(1.2 / open, 1), isLive: true },
			];
		},
	},
	orbits: {
		title: "ORBITS",
		code: "OR",
		isRound: true,
		draw: (sheet) => {
			const { pen, box, time, seed, inks, detail, accentShare, thin } = sheet;
			const random = seededRandom(seed);
			const at = middleIn(box);
			const radius = reachIn(box);
			const amount = count(3, 11, detail);
			const tilt = degToRad(-30 + random() * 60);
			const squash = 0.4 + random() * 0.5;
			const chosen = Math.floor(amount * (0.4 + random() * 0.55));
			const place = (far: number, angle: number): TVec => {
				const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far * squash];

				return [
					at[0] + x * Math.cos(tilt) - y * Math.sin(tilt),
					at[1] + x * Math.sin(tilt) + y * Math.cos(tilt),
				];
			};
			let reading = 0;

			for (let i = 0; i < amount; i++) {
				const far = radius * lerp(0.17, 0.98, ((i + 1) / amount) ** 1.15);
				const [from, size, laps] = [
					random() * TAU,
					0.02 + random() * 0.035,
					Math.max(Math.round(amount - i - random()), 1),
				];
				const angle = from + time * TAU * laps;
				const isChosen = i === Math.min(chosen, amount - 1);

				if (isChosen) {
					const wide = lerp(0.2, 3, accentShare);
					pen.area(
						[[at, ...spanOf(angle - wide, angle, 60, (one) => place(far, one))]],
						inks.tint,
						"Swept area",
					);
					reading = mod((angle / TAU) * 360, 360);
				}

				pen.line(spanOf(0, TAU, 110, (one) => place(far, one)).slice(0, -1), {
					color: isChosen ? inks.accent : inks.mid,
					width: thin * (isChosen ? 1.8 : 1),
					isClosed: true,
				});
				const spot = place(far, angle);
				pen.area(
					[arcOf(spot, [radius * size, radius * size])],
					isChosen ? inks.accent : inks.ink,
					"Body",
				);
			}

			pen.area([arcOf(at, [radius * 0.055, radius * 0.055])], inks.ink, "Middle");

			return [
				{ label: "BODIES", value: String(amount) },
				{ label: "TILT", value: `${padded(Math.acos(squash) * (180 / Math.PI), 2)}°` },
				{ label: "PHASE", value: `${padded(Math.floor(reading))}°`, isLive: true },
			];
		},
	},
	spectrum: {
		title: "SPECTRUM",
		code: "SP",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin, type, hasWords }) => {
			const random = seededRandom(seed);
			const bars = Math.max(
				Math.round(count(16, 90, detail) * Math.min(box.width / box.height, 1.6)),
				8,
			);
			// The scale stands beside the bars, not under them.
			const left = box.x + (hasWords ? type * 2.6 : 0);
			const wide = (box.x + box.width - left) / bars;
			const wave = swaying(random, 6, 4);
			const slow = swaying(random, 3, 1);
			const valueAt = (i: number, when: number) => {
				const across = i / bars;

				return clamp(
					(0.32 + 0.34 * slow(across, when) + 0.26 * wave(across * 4, when)) *
						(1.15 - across * 0.6),
					0.02,
					1,
				);
			};
			const base = box.y + box.height;
			let best = 0;
			const values = Array.from({ length: bars }, (_, i) => valueAt(i, time));
			values.forEach((value, i) => {
				best = value > values[best] ? i : best;
			});
			const near = Math.max(Math.round(bars * accentShare * 0.3), 1);
			values.forEach((value, i) => {
				const x = left + (i + 0.5) * wide;
				const isBest = accentShare > 0 && Math.abs(i - best) < near;
				pen.line(
					[
						[x, base],
						[x, base - value * box.height * 0.92],
					],
					{ color: isBest ? inks.accent : inks.ink, width: wide * 0.52 },
				);
				// The highest it's been this last while hangs over it.
				const held = Math.max(...Array.from({ length: 6 }, (_, j) => valueAt(i, time - j * 0.02)));
				const y = base - held * box.height * 0.92 - thin * 3;
				pen.line(
					[
						[x - wide * 0.26, y],
						[x + wide * 0.26, y],
					],
					{ color: isBest ? inks.accent : inks.mid, width: thin },
				);
			});

			for (let i = 0; i <= 4; i++) {
				const y = base - box.height * 0.92 * (i / 4);
				pen.line(
					[
						[left, y],
						[box.x + box.width, y],
					],
					{ color: i === 0 ? inks.ink : inks.faint, width: thin, ...(i > 0 && { dash: 3 }) },
				);

				if (hasWords && i > 0) {
					pen.text(String(i * 25), [left - type * 0.8, y], {
						color: inks.mid,
						size: type * 0.8,
						align: "right",
					});
				}
			}

			return [
				{ label: "BANDS", value: String(bars) },
				{ label: "HIGHEST", value: padded(best + 1), isLive: true },
				{ label: "LEVEL", value: fixed(values[best]), isLive: true },
			];
		},
	},
	globe: {
		title: "GLOBE",
		code: "GL",
		isRound: true,
		draw: ({ pen, box, time, seed, inks, detail, thin }) => {
			const random = seededRandom(seed);
			const at = middleIn(box);
			const radius = reachIn(box);
			const over = degToRad(-34 + random() * 68);
			const spin = random() * TAU + time * TAU;
			const place = (north: number, east: number) => {
				const [x, y, z] = turned(
					[Math.cos(north) * Math.sin(east), -Math.sin(north), Math.cos(north) * Math.cos(east)],
					spin,
					over,
				);

				return { at: [at[0] + x * radius, at[1] + y * radius] as TVec, z };
			};
			/** The part of a line on the near side is drawn full, the far side faint. */
			const round = (
				where: (share: number) => { at: TVec; z: number },
				color: string,
				width: number,
				far: string,
			) => {
				const spots = Array.from({ length: 73 }, (_, i) => where(i / 72));
				let run: TVec[] = [];
				let isNear = spots[0].z >= 0;
				const put = () => {
					if (run.length > 1) {
						pen.line(run, { color: isNear ? color : far, width: isNear ? width : thin });
					}
				};
				spots.forEach(({ at: spot, z }) => {
					run.push(spot);

					if (z >= 0 !== isNear) {
						put();
						isNear = z >= 0;
						run = [spot];
					}
				});
				put();
				pen.line([], { color, width });
				pen.line([], { color: far, width: thin });
			};
			const lines = count(6, 18, detail);

			for (let i = 0; i < lines; i++) {
				const east = (i / lines) * Math.PI;
				round((share) => place(share * TAU, east), inks.mid, thin, inks.faint);
			}

			for (let i = 1; i < lines / 2 + 1; i++) {
				const north = (i / (Math.floor(lines / 2) + 1) - 0.5) * Math.PI;
				round((share) => place(north, share * TAU), inks.mid, thin, inks.faint);
			}

			// A way from one place to another, the shortest there is.
			const [a, b] = Array.from({ length: 2 }, (_, i) => ({
				north: (random() - 0.5) * 1.6,
				east: random() * 1.4 + i * 1.5,
			}));
			const spotOf = ({ north, east }: { north: number; east: number }) => [
				Math.cos(north) * Math.sin(east),
				-Math.sin(north),
				Math.cos(north) * Math.cos(east),
			];
			const [p, q] = [spotOf(a), spotOf(b)];
			const apart = Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1));
			const along = (share: number) => {
				const [k, l] = [Math.sin((1 - share) * apart), Math.sin(share * apart)];
				const lift = 1 + Math.sin(share * Math.PI) * 0.16;
				const [x, y, z] = turned(
					p.map((value, i) => ((value * k + q[i] * l) / Math.sin(apart)) * lift),
					spin,
					over,
				);

				return { at: [at[0] + x * radius, at[1] + y * radius] as TVec, z };
			};
			round(along, inks.accent, thin * 2.2, inks.tint);

			for (const share of [0, 1]) {
				const { at: spot, z } = along(share);
				pen.dots([{ at: spot, share: 1 }], {
					color: z >= 0 ? inks.accent : inks.tint,
					most: radius * 0.06,
				});
				pen.dots([], { color: z >= 0 ? inks.tint : inks.accent, most: radius * 0.06 });
			}

			pen.line(arcOf(at, [radius, radius]), { color: inks.ink, width: thin * 1.8, isClosed: true });

			return [
				{ label: "LINES", value: String(lines) },
				{ label: "WAY", value: `${padded(apart * (180 / Math.PI))}°` },
				{
					label: "TURNED",
					value: `${padded(Math.floor(mod((spin / TAU) * 360, 360)))}°`,
					isLive: true,
				},
			];
		},
	},
	figure: {
		title: "PHASE FIGURE",
		code: "PF",
		isRound: true,
		draw: ({ pen, box, time, seed, inks, detail, thin }) => {
			const random = seededRandom(seed);
			const at = middleIn(box);
			const radius = reachIn(box) * 0.94;
			const pairs = [
				[1, 2],
				[2, 3],
				[3, 4],
				[3, 5],
				[4, 5],
				[5, 6],
			];
			const [a, b] = pairs[Math.floor(random() * pairs.length)];
			const lines = count(1, 12, detail);
			const from = random() * TAU;
			const place = (share: number, phase: number): TVec => [
				at[0] + Math.sin(a * share * TAU + phase) * radius,
				at[1] + Math.sin(b * share * TAU) * radius,
			];
			pen.line(
				[
					[at[0] - radius, at[1] - radius],
					[at[0] + radius, at[1] - radius],
					[at[0] + radius, at[1] + radius],
					[at[0] - radius, at[1] + radius],
				],
				{ color: inks.faint, width: thin, isClosed: true },
			);

			for (let i = lines - 1; i >= 0; i--) {
				const phase = from + time * TAU - i * 0.055;
				pen.line(spanOf(0, 1, 240, (share) => place(share, phase)).slice(0, -1), {
					color: i === 0 ? inks.accent : i < lines / 2 ? inks.mid : inks.faint,
					width: thin * (i === 0 ? 2 : 1),
					isClosed: true,
					...(i === 0 && { glows: true }),
				});
			}

			const spot = place(time, from + time * TAU);

			for (const end of [
				[spot[0], at[1] + radius],
				[at[0] - radius, spot[1]],
			] as TVec[]) {
				pen.line([spot, end], { color: inks.ink, width: thin, dash: 3 });
				pen.dots([{ at: end, share: 1 }], { color: inks.ink, most: thin * 5 });
			}

			pen.dots([{ at: spot, share: 1 }], { color: inks.ink, most: thin * 9 });

			return [
				{ label: "RATIO", value: `${a}:${b}` },
				{ label: "TRACES", value: String(lines) },
				{
					label: "PHASE",
					value: `${padded(Math.floor(mod(((from + time * TAU) / TAU) * 360, 360)))}°`,
					isLive: true,
				},
			];
		},
	},
	drum: {
		title: "TREMOR DRUM",
		code: "TD",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
			const random = seededRandom(seed);
			const rows = count(6, 22, detail);
			const tall = box.height / rows;
			const quakes = Array.from({ length: 2 + Math.floor(random() * 3) }, () => ({
				at: random() * rows,
				size: 0.4 + random(),
			}));
			let strongest = 0;

			for (let row = 0; row < rows; row++) {
				const y = box.y + (row + 0.5) * tall;
				const fine = swaying(random, 6, 6);
				const [often, from] = [38 + random() * 22, random() * TAU];
				const sizeAt = (across: number) => {
					// The paper runs on under the pen, so each tremor goes along its row and down to the next.
					const now = mod(row + across - time * rows, rows);

					return quakes.reduce((sum, { at, size }) => {
						const since = mod(now - at, rows);

						return (
							sum + (since < 1.4 ? size * (1 - Math.exp(-since * 60)) * Math.exp(-since * 4.5) : 0)
						);
					}, 0.035);
				};
				const isLoud = sizeAt(0.5) > 0.4 || sizeAt(0.2) > 0.4;
				pen.line(
					spanOf(0, 1, 260, (across) => {
						const size = sizeAt(across);
						strongest = Math.max(strongest, size);

						return [
							box.x + box.width * across,
							y +
								Math.sin(across * often * TAU + from + fine(across, time) * 2) * size * tall * 1.5,
						];
					}),
					{ color: accentShare > 0 && isLoud ? inks.accent : inks.ink, width: thin },
				);
				pen.line([], { color: inks.accent, width: thin });
			}

			return [
				{ label: "HOURS", value: String(rows) },
				{ label: "EVENTS", value: padded(quakes.length, 2) },
				{ label: "STRONGEST", value: fixed(strongest * 4, 1), isLive: true },
			];
		},
	},
	phases: {
		title: "PHASES",
		code: "PH",
		isRound: false,
		draw: ({ pen, box, time, inks, detail, thin }) => {
			const amount = count(8, 40, detail);
			const share = box.width / box.height;
			const columns = clamp(Math.round(Math.sqrt(amount * share)), 1, amount);
			const rows = Math.ceil(amount / columns);
			const step = Math.min(box.width / columns, box.height / rows);
			const radius = step * 0.36;
			const all = columns * rows;
			const now = Math.floor(mod(time, 1) * all + 1e-6) % all;
			const spots = Array.from(
				{ length: all },
				(_, i): TVec => [
					box.x + box.width / 2 + ((i % columns) - (columns - 1) / 2) * step,
					box.y + box.height / 2 + (Math.floor(i / columns) - (rows - 1) / 2) * step,
				],
			);
			const moons = spots.map((at, i) => {
				const phase = (i + 0.5) / all;
				// The lit side: half the rim, and the edge between light and dark back.
				const side = phase < 0.5 ? 1 : -1;
				const edge = Math.cos(phase * TAU) * side;
				const rim = arcOf(
					at,
					[radius, radius],
					-Math.PI / 2,
					side > 0 ? Math.PI / 2 : -Math.PI * 1.5,
					24,
				);
				const back = arcOf(at, [radius * edge, radius], Math.PI / 2, -Math.PI / 2, 24);

				return [...rim, ...back.slice(1, -1)];
			});
			pen.area(
				moons.filter((_, i) => i !== now),
				inks.ink,
				"Moons",
			);
			pen.area([moons[now]], inks.accent, "Tonight's");

			for (const at of spots) {
				pen.line(arcOf(at, [radius, radius]), { color: inks.mid, width: thin, isClosed: true });
			}

			pen.line(arcOf(spots[now], [radius * 1.24, radius * 1.24]), {
				color: inks.accent,
				width: thin * 1.5,
				isClosed: true,
			});

			return [
				{ label: "NIGHTS", value: String(all) },
				{ label: "NIGHT", value: padded(now + 1, 2), isLive: true },
				{
					label: "LIT",
					value: `${padded((0.5 - 0.5 * Math.cos(((now + 0.5) / all) * TAU)) * 100)}%`,
					isLive: true,
				},
			];
		},
	},
	sky: {
		title: "STAR CHART",
		code: "SC",
		isRound: true,
		draw: (sheet) => {
			const { pen, box, time, seed, inks, detail, accentShare, thin } = sheet;
			const random = seededRandom(seed);
			const at = middleIn(box);
			const radius = reachIn(box);
			const turn = time * TAU;
			const place = (angle: number, far: number): TVec => [
				at[0] + Math.cos(angle + turn) * far * radius,
				at[1] + Math.sin(angle + turn) * far * radius,
			];

			for (const far of [0.31, 0.62]) {
				pen.line(arcOf(at, [radius * far, radius * far]), {
					color: inks.faint,
					width: thin,
					isClosed: true,
				});
			}

			for (let i = 0; i < 12; i++) {
				pen.line([place((i / 12) * TAU, 0.08), place((i / 12) * TAU, 0.93)], {
					color: inks.faint,
					width: thin,
				});
			}

			pen.line(arcOf(at, [radius * 0.93, radius * 0.93]), {
				color: inks.ink,
				width: thin * 1.4,
				isClosed: true,
			});
			ticksRound(sheet, at, radius, 144, 12, radius * 0.05, turn);
			const stars = Array.from({ length: count(40, 260, detail) }, () => ({
				angle: random() * TAU,
				far: Math.sqrt(random()) * 0.9,
				size: 0.12 + random() ** 6,
			}));

			for (const { angle, far, size } of stars) {
				pen.dots([{ at: place(angle, far), share: size }], {
					color: inks.ink,
					most: radius * 0.045,
					steps: 6,
				});
			}

			const signs = count(1, 5, accentShare * 1.4);
			let joined = 0;

			for (let i = 0; i < signs; i++) {
				let [angle, far] = [(i / signs) * TAU + random(), 0.35 + random() * 0.35];
				const spots: TVec[] = [];
				const steps = 5 + Math.floor(random() * 3);

				for (let j = 0; j < steps; j++) {
					spots.push(place(angle, far));
					angle += 0.12 + random() * 0.24;
					far = clamp(far + (random() - 0.5) * 0.34, 0.15, 0.85);
				}

				joined += steps;
				pen.line(spots, { color: inks.accent, width: thin * 1.3 });

				for (const spot of spots) {
					pen.dots([{ at: spot, share: 1 }], { color: inks.accent, most: radius * 0.034 });
				}
			}

			return [
				{ label: "STARS", value: String(stars.length + joined) },
				{ label: "SIGNS", value: padded(signs, 2) },
				{ label: "HOUR", value: `${padded(Math.floor(time * 24) % 24, 2)}`, isLive: true },
			];
		},
	},
	seedhead: {
		title: "SEED HEAD",
		code: "SH",
		isRound: true,
		draw: ({ pen, box, time, inks, detail, accentShare, seed }) => {
			const random = seededRandom(seed);
			const at = middleIn(box);
			const radius = reachIn(box);
			const seeds = count(120, 720, detail);
			const every = [8, 13, 21, 34][Math.floor(random() * 4)];
			const lit = Math.max(Math.round(every * accentShare), accentShare > 0 ? 1 : 0);
			const most = (radius / Math.sqrt(seeds)) * 1.75;

			for (let i = 0; i < seeds; i++) {
				const far = Math.sqrt((i + 0.5) / seeds);
				const angle = i * 2.399963229728653 + time * TAU;
				const breath = 0.72 + 0.28 * Math.sin(far * 9 - time * TAU * 2);
				pen.dots(
					[
						{
							at: [
								at[0] + Math.cos(angle) * far * (radius - most / 2),
								at[1] + Math.sin(angle) * far * (radius - most / 2),
							],
							share: breath * lerp(0.42, 1, far),
						},
					],
					{ color: i % every < lit ? inks.accent : inks.ink, most, steps: 8 },
				);
			}

			return [
				{ label: "SEEDS", value: String(seeds) },
				{ label: "SPIRALS", value: String(every) },
				{ label: "STEP", value: "137.5°" },
			];
		},
	},
	lens: {
		title: "LENS",
		code: "LN",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
			const random = seededRandom(seed);
			const [, cy] = middleIn(box);
			const x = box.x + box.width * (0.3 + 0.05 * Math.sin(time * TAU));
			const high = Math.min(box.height * 0.42, box.width * 0.34);
			const focal =
				Math.min(box.width * 0.36, high * 1.9) * (1 + 0.22 * Math.sin(time * TAU + random() * 3));
			const thick = (high * high) / (focal * 1.7) / 2;
			const bow = (high * high + thick * thick) / (2 * thick);
			const reach = Math.asin(clamp(high / bow, 0, 1));
			const side = (way: number) =>
				spanOf(-reach, reach, 24, (angle) => [
					x + way * (thick - bow + Math.cos(angle) * bow),
					cy + way * Math.sin(angle) * bow,
				]);
			pen.area([[...side(1), ...side(-1)]], inks.tint, "Glass");
			pen.line([...side(1), ...side(-1)], { color: inks.ink, width: thin * 1.6, isClosed: true });
			pen.line(
				[
					[box.x, cy],
					[box.x + box.width, cy],
				],
				{ color: inks.mid, width: thin, dash: 5 },
			);
			const rays = count(5, 31, detail);

			for (let i = 0; i < rays; i++) {
				const y = (i / Math.max(rays - 1, 1) - 0.5) * 2 * high * 0.9;
				// Rays by the rim meet a little sooner, as they do in a real one.
				const meets = focal * (1 - 0.16 * (y / high) ** 2);
				const isLit = Math.abs(y / high) <= accentShare * 0.95;
				const right = box.x + box.width;
				pen.line(
					[
						[box.x, cy + y],
						[x, cy + y],
						[right, cy + y * (1 - (right - x) / meets)],
					],
					{ color: isLit ? inks.accent : inks.ink, width: thin * (isLit ? 1.4 : 1) },
				);
			}

			for (const way of [-1, 1]) {
				pen.dots([{ at: [x + way * focal, cy], share: 1 }], { color: inks.ink, most: thin * 7 });
			}

			return [
				{ label: "RAYS", value: String(rays) },
				{ label: "FOCAL", value: fixed(focal / high), isLive: true },
				{ label: "POWER", value: fixed(high / focal), isLive: true },
			];
		},
	},
	pendulum: {
		title: "PENDULUM",
		code: "PD",
		isRound: true,
		draw: ({ pen, box, time, seed, inks, detail, thin }) => {
			const random = seededRandom(seed);
			const radius = reachIn(box);
			const [cx, cy] = middleIn(box);
			const from: TVec = [cx, cy - radius * 0.92];
			const long = radius * 1.7;
			const wide = degToRad(24 + random() * 9);
			const laps = 2;
			const angleAt = (when: number) => Math.sin(when * TAU * laps) * wide;
			const bobAt = (angle: number): TVec => [
				from[0] + Math.sin(angle) * long,
				from[1] + Math.cos(angle) * long,
			];
			const shots = count(9, 41, detail);

			// Half a swing, flashed at even times: close together where it turns.
			for (let i = 0; i < shots; i++) {
				const angle = Math.sin((i / (shots - 1) - 0.5) * Math.PI) * wide;
				const bob = bobAt(angle);
				pen.line([from, bob], { color: inks.faint, width: thin });
				pen.line(arcOf(bob, [radius * 0.07, radius * 0.07]), {
					color: inks.mid,
					width: thin,
					isClosed: true,
				});
			}

			pen.line(spanOf(-wide * 1.12, wide * 1.12, 40, bobAt), {
				color: inks.ink,
				width: thin,
				dash: 3,
			});
			pen.line(
				[
					[cx - radius * 0.3, from[1]],
					[cx + radius * 0.3, from[1]],
				],
				{ color: inks.ink, width: thin * 2.4 },
			);
			const bob = bobAt(angleAt(time));
			pen.line([from, bob], { color: inks.accent, width: thin * 1.8 });
			pen.area([arcOf(bob, [radius * 0.09, radius * 0.09])], inks.accent, "Bob");

			return [
				{ label: "FLASHES", value: String(shots) },
				{ label: "SWING", value: `${padded((wide * 360) / Math.PI, 2)}°` },
				{ label: "ANGLE", value: `${fixed((angleAt(time) * 180) / Math.PI, 1)}°`, isLive: true },
			];
		},
	},
	dial: {
		title: "YEAR DIAL",
		code: "YD",
		isRound: true,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
			const random = seededRandom(seed);
			const at = middleIn(box);
			const radius = reachIn(box);
			const days = count(60, 300, detail);
			const [inner, outer] = [radius * 0.4, radius * 0.97];
			const season = swaying(random, 2, 1);
			const day = swaying(random, 6, 3);
			// Round and back to where it began: what's read is a circle in a field of chance.
			const valueAt = (i: number) => {
				const angle = (i / days) * TAU;

				return clamp(
					0.45 +
						0.3 * season(Math.cos(angle) * 0.4 + 0.5, time) +
						0.32 * day(Math.sin(angle) * 1.6 + Math.cos(angle * 2) * 0.7, time),
					0.05,
					1,
				);
			};
			const values = Array.from({ length: days }, (_, i) => valueAt(i));
			const best = values.indexOf(Math.max(...values));
			const near = (days * accentShare) / 2;
			values.forEach((value, i) => {
				const angle = (i / days) * TAU - Math.PI / 2;
				const far = lerp(inner, outer, value);
				const isNear = Math.min(mod(i - best, days), mod(best - i, days)) < near;
				pen.line(
					[
						[at[0] + Math.cos(angle) * inner, at[1] + Math.sin(angle) * inner],
						[at[0] + Math.cos(angle) * far, at[1] + Math.sin(angle) * far],
					],
					{
						color: isNear ? inks.accent : inks.ink,
						width: Math.min((inner * TAU) / days, thin * 6) * 0.5,
					},
				);
			});

			for (let i = 0; i < 12; i++) {
				const angle = (i / 12) * TAU - Math.PI / 2;
				pen.dots(
					[
						{
							at: [at[0] + Math.cos(angle) * inner * 0.86, at[1] + Math.sin(angle) * inner * 0.86],
							share: 1,
						},
					],
					{ color: inks.mid, most: radius * 0.025 },
				);
			}

			pen.line(arcOf(at, [outer, outer]), { color: inks.faint, width: thin, isClosed: true });

			return [
				{ label: "DAYS", value: String(days) },
				{ label: "BEST DAY", value: padded(best + 1), isLive: true },
				{ label: "HIGH", value: fixed(values[best]), isLive: true },
			];
		},
	},
	wake: {
		title: "WAKE",
		code: "WK",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
			const random = seededRandom(seed);
			const lines = count(11, 47, detail);
			const [cx, cy] = [box.x + box.width * 0.3, box.y + box.height / 2];
			const radius = Math.min(box.height * 0.17, box.width * 0.14);
			const spin = 0.5 + random() * 0.9;
			const swing = Math.sin(time * TAU);

			for (let i = 0; i < lines; i++) {
				const y0 = ((i + 0.5) / lines - 0.5) * box.height;
				const isNear = Math.abs(y0) / box.height < accentShare * 0.4;
				const spots = spanOf(0, 1, 130, (across) => {
					const x = box.x + box.width * across;
					const dx = x - cx;
					// Round it: a line keeps as much flow between it and the middle, so it swells out.
					let far = Math.sqrt(y0 * y0 + radius * radius * 1.02);
					far = lerp(Math.abs(y0), far, Math.exp(-((dx / (radius * 1.35)) ** 2)));
					const behind = Math.max(dx - radius * 0.7, 0) / radius;
					const near = Math.exp(-((y0 / (radius * 1.7)) ** 2));
					const wag =
						Math.sin(behind * 1.25 - time * TAU * 2) *
						radius *
						0.75 *
						spin *
						near *
						(1 - Math.exp(-behind * 0.35));

					return [x, cy + (y0 >= 0 ? far : -far) + wag + swing * radius * 0.05 * near];
				});
				pen.line(spots, {
					color: isNear ? inks.accent : inks.ink,
					width: thin * (isNear ? 1.4 : 1),
				});
			}

			pen.area([arcOf([cx, cy], [radius * 0.92, radius * 0.92])], inks.ink, "Body");

			return [
				{ label: "LINES", value: String(lines) },
				{ label: "BODY", value: fixed((radius * 2) / box.height) },
				{ label: "SHED", value: fixed(spin * 0.2) },
			];
		},
	},
	coil: {
		title: "COIL",
		code: "CO",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
			const random = seededRandom(seed);
			const isWide = box.width >= box.height;
			const [long, across] = isWide ? [box.width, box.height] : [box.height, box.width];
			const turns = (1.2 + random() * 1.3) * clamp(long / across, 1, 2.2);
			const reach = across * 0.32;
			const place = (share: number, off: number): TVec =>
				isWide
					? [box.x + long * share, box.y + across / 2 + off]
					: [box.x + across / 2 + off, box.y + long * share];
			const angleAt = (share: number, strand: number) =>
				share * turns * TAU + strand * 2.4 + time * TAU;
			const rungs = Math.round(count(9, 30, detail) * turns * 0.6);
			let lit = 0;

			for (let i = 0; i < rungs; i++) {
				const share = (i + 0.5) / rungs;
				const [a, b] = [angleAt(share, 0), angleAt(share, 1)];
				const [from, to] = [place(share, Math.sin(a) * reach), place(share, Math.sin(b) * reach)];
				const isLit = random() < accentShare;
				lit += isLit ? 1 : 0;
				const color = isLit ? inks.accent : inks.mid;
				pen.line([from, to], { color, width: thin * 1.4 });
				pen.dots([{ at: from, share: lerp(0.5, 1, 0.5 + 0.5 * Math.cos(a)) }], {
					color: isLit ? inks.accent : inks.ink,
					most: across * 0.05,
					steps: 5,
				});
				pen.dots([{ at: to, share: lerp(0.5, 1, 0.5 + 0.5 * Math.cos(b)) }], {
					color: isLit ? inks.accent : inks.ink,
					most: across * 0.05,
					steps: 5,
				});
			}

			for (const strand of [0, 1]) {
				pen.line(
					spanOf(0, 1, 160, (share) => place(share, Math.sin(angleAt(share, strand)) * reach)),
					{ color: inks.ink, width: thin * 1.8 },
				);
			}

			return [
				{ label: "PAIRS", value: String(rungs) },
				{ label: "MARKED", value: padded(lit, 2) },
				{ label: "TURNS", value: fixed(turns, 1) },
			];
		},
	},
	cube: {
		title: "CRYSTAL",
		code: "CR",
		isRound: true,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
			const random = seededRandom(seed);
			const at = middleIn(box);
			const radius = reachIn(box);
			const side = count(2, 6, detail);
			const [across, over] = [random() * 0.8 + 0.3, -0.5 - random() * 0.25];
			const turn = across + time * TAU;
			const place = (corner: number[]): { at: TVec; z: number } => {
				const [x, y, z] = turned(
					corner.map((value) => value / (side - 1) - 0.5),
					turn,
					over,
				);
				const near = 1 / (1 - z * 0.22);

				return { at: [at[0] + x * radius * 1.14 * near, at[1] + y * radius * 1.14 * near], z };
			};
			const corners: number[][] = [];

			for (let i = 0; i < side ** 3; i++) {
				corners.push([i % side, Math.floor(i / side) % side, Math.floor(i / side / side)]);
			}

			for (const corner of corners) {
				for (let way = 0; way < 3; way++) {
					if (corner[way] < side - 1) {
						const next = corner.map((value, i) => value + (i === way ? 1 : 0));
						pen.line([place(corner).at, place(next).at], { color: inks.mid, width: thin });
					}
				}
			}

			// What's marked is a cap: what lies nearest the middle of one side, and under it.
			const middle = (side - 1) / 2;
			const isMarked = ([x, y, z]: number[]) =>
				Math.max(Math.abs(x - middle), Math.abs(z - middle)) + (side - 1 - y) * 0.5 <=
				accentShare * (side + 0.6) * 0.8 + 0.01;
			let marked = 0;

			for (const corner of corners) {
				const { at: spot, z } = place(corner);
				const isLit = accentShare > 0 && isMarked(corner);
				marked += isLit ? 1 : 0;
				pen.dots([{ at: spot, share: clamp(0.72 + z * 0.45, 0.3, 1) }], {
					color: isLit ? inks.accent : inks.ink,
					most: (radius / side) * 0.26,
					steps: 6,
				});
			}

			return [
				{ label: "NODES", value: String(side ** 3) },
				{ label: "BONDS", value: String(3 * side * side * (side - 1)) },
				{ label: "MARKED", value: padded(marked, 2) },
			];
		},
	},
	gauges: {
		title: "GAUGES",
		code: "GA",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, thin, type, hasWords }) => {
			const random = seededRandom(seed);
			const amount = Math.max(
				Math.round(count(3, 9, detail) * clamp(box.width / box.height, 0.6, 1.6)),
				2,
			);
			const step = box.width / amount;
			const chosen = Math.floor(random() * amount);
			let reading = 0;

			for (let i = 0; i < amount; i++) {
				const wave = swaying(random, 3, 2);
				const value = clamp(0.5 + wave(0, time) * 0.42, 0.02, 0.98);
				const x = box.x + (i + 0.5) * step;
				const isChosen = i === chosen;
				const color = isChosen ? inks.accent : inks.ink;
				const bottom = box.y + box.height - (hasWords ? type * 2 : 0);
				const tall = bottom - box.y;
				const y = bottom - value * tall;
				const marks = 40;

				for (let j = 0; j <= marks; j++) {
					const at = bottom - (j / marks) * tall;
					const long = j % 10 === 0 ? 0.34 : j % 5 === 0 ? 0.24 : 0.15;
					const isUnder = j / marks <= value;
					pen.line(
						[
							[x - step * long, at],
							[x, at],
						],
						{ color: isUnder ? color : inks.mid, width: thin * (isUnder ? 1.5 : 1) },
					);
					pen.line([], { color: isUnder ? inks.mid : color, width: thin * (isUnder ? 1 : 1.5) });
				}

				const size = clamp(step * 0.16, thin * 4, tall * 0.05);
				pen.area(
					[
						[
							[x + size * 0.4, y],
							[x + size * 1.9, y - size * 0.8],
							[x + size * 1.9, y + size * 0.8],
						],
					],
					color,
					"Pointer",
				);

				if (hasWords) {
					pen.text(padded(value * 100, 2), [x, bottom + type * 1.5], {
						color,
						size: type,
						align: "center",
						isLive: true,
					});
				}

				reading = isChosen ? value : reading;
			}

			return [
				{ label: "GAUGES", value: String(amount) },
				{ label: "WATCHED", value: padded(chosen + 1, 2) },
				{ label: "READS", value: fixed(reading), isLive: true },
			];
		},
	},
	relief: {
		title: "RELIEF",
		code: "RL",
		isRound: false,
		draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
			const random = seededRandom(seed);
			const hills = Array.from({ length: 5 }, () => {
				const [x, y, size, high, from] = [
					0.1 + random() * 0.8,
					0.1 + random() * 0.8,
					0.1 + random() * 0.18,
					0.4 + random() * 0.6,
					random() * TAU,
				];

				return {
					x: x + 0.07 * Math.cos(from + time * TAU),
					y: y + 0.07 * Math.sin(from + time * TAU),
					size,
					high,
				};
			});
			const share = box.width / box.height;
			const step = Math.min(box.width, box.height) / 56;
			const [columns, rows] = [Math.ceil(box.width / step), Math.ceil(box.height / step)];
			const values = new Float64Array((columns + 1) * (rows + 1));
			let top = { value: 0, at: [box.x, box.y] as TVec };

			for (let row = 0; row <= rows; row++) {
				for (let column = 0; column <= columns; column++) {
					const at: TVec = [
						Math.min(box.x + column * step, box.x + box.width),
						Math.min(box.y + row * step, box.y + box.height),
					];
					const [u, v] = [(at[0] - box.x) / box.width, (at[1] - box.y) / box.height];
					const value = hills.reduce(
						(sum, { x, y, size, high }) =>
							sum +
							high *
								Math.exp(
									-(((u - x) * Math.max(share, 1)) ** 2 + ((v - y) / Math.min(share, 1)) ** 2) /
										size ** 2 /
										2,
								),
						0.06 * Math.sin(u * 9 + 1) * Math.cos(v * 7),
					);
					values[row * (columns + 1) + column] = value;
					top = value > top.value ? { value, at } : top;
				}
			}

			const grid = {
				columns,
				rows,
				values,
				at: (column: number, row: number): TVec => [
					Math.min(box.x + column * step, box.x + box.width),
					Math.min(box.y + row * step, box.y + box.height),
				],
			};
			const lines = count(7, 30, detail);

			for (let i = 1; i <= lines; i++) {
				const level = (i / (lines + 1)) * 1.5;
				const isHeavy = i % 5 === 0;
				const isHigh = level > 1.5 * (1 - accentShare);
				const color = isHigh ? inks.accent : isHeavy ? inks.ink : inks.mid;
				const width = thin * (isHeavy ? 1.8 : 1);
				pen.line([], { color, width });

				for (const { spots, isClosed } of contourLines(grid, level)) {
					pen.line(spots, { color, width, isClosed });
				}
			}

			const size = thin * 5;

			for (const [dx, dy] of [
				[1, 0],
				[0, 1],
			]) {
				pen.line(
					[
						[top.at[0] - dx * size, top.at[1] - dy * size],
						[top.at[0] + dx * size, top.at[1] + dy * size],
					],
					{ color: inks.ink, width: thin * 2 },
				);
			}

			return [
				{ label: "HILLS", value: String(hills.length) },
				{ label: "LINES", value: String(lines) },
				{ label: "TOP", value: String(padded(top.value * 1000, 4)), isLive: true },
			];
		},
	},
};
